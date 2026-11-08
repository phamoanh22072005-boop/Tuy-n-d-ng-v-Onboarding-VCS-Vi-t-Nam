import type { Request, Response } from "express";
import { toRecord } from "../../database/mysql.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import {
  candidateReplySchema,
  responseTokenSchema,
} from "../responses/response-token.js";
import { findOfferInvitation, publicOffer } from "./offer.service.js";
import { setCandidateStatus, candidateStatuses } from "../records/candidate-status.js";

export async function previewOfferInvitation(req: Request, res: Response) {
  const token = responseTokenSchema.parse(req.body.token);
  res.setHeader("Cache-Control", "no-store");
  res.json(publicOffer(await findOfferInvitation(token)));
}
export async function replyToOffer(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const body = candidateReplySchema.parse(req.body);
  // Find the candidate first, then use the shared lock order: candidate → offer.
  const initial = await findOfferInvitation(body.token);
  await transaction(async (conn) => {
    const [candidates] = await conn.execute<any[]>(
      "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
      [initial.data.candidateId],
    );
    if (!candidates.length) throw fail("Không tìm thấy hồ sơ ứng viên.", 410);
    const [rows] = await conn.execute<any[]>(
      "SELECT * FROM offers WHERE id=? FOR UPDATE",
      [initial.id],
    );
    if (!rows.length) throw fail("Thư mời không còn hiệu lực.", 410);
    const record = await findOfferInvitation(body.token, conn);
    if (record.id !== initial.id) throw fail("Thư mời đã thay đổi.", 410);
    if (body.answer === "accepted") {
      const [others] = await conn.execute<any[]>(
        "SELECT * FROM records WHERE module='offers' AND id<>? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
        [record.id, record.data.candidateId],
      );
      if (
        others
          .map(toRecord)
          .some(
            (other) =>
              other.status === "Được chấp nhận" &&
              other.data.offerResponse?.answer === "accepted",
          )
      )
        throw fail("Bạn đã đồng ý một thư mời nhận việc khác.", 409);
    }
    const { offerResponseTokenHash: removed, ...data } = record.data;
    void removed;
    data.offerResponse = {
      answer: body.answer,
      note: body.note || "",
      at: new Date().toISOString(),
    };
    await conn.execute("UPDATE offers SET data=?,version=version+1 WHERE id=?", [
      JSON.stringify(data),
      record.id,
    ]);
    if (body.answer === "accepted")
      await setCandidateStatus(conn, record.data.candidateId, candidateStatuses.onboardingReady);
    else
      await setCandidateStatus(conn, record.data.candidateId, candidateStatuses.ended);
    const [hr] = await conn.execute<any[]>(
      "SELECT id FROM users WHERE active=TRUE AND role='HR'",
    );
    const users = new Set<number>([
      ...hr.map((row) => row.id),
      ...(record.createdBy ? [record.createdBy] : []),
    ]);
    for (const id of users)
      await conn.execute(
        "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
        [
          id,
          `${record.data.name} ${body.answer === "accepted" ? "đồng ý" : "từ chối"} nhận việc (${record.code})`,
          record.id,
          "offers",
        ],
      );
  });
  res.json({
    message:
      body.answer === "accepted"
        ? "Đã ghi nhận đồng ý nhận việc. HR sẽ liên hệ để chuẩn bị hồ sơ hội nhập."
        : "Đã ghi nhận từ chối nhận việc. Cảm ơn bạn đã phản hồi.",
  });
}
