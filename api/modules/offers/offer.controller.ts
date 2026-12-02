import type { Request, Response } from "express";
import { z } from "zod";
import type { AuthRequest } from "../../middleware/auth.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { toRecord } from "../../database/mysql.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import {
  candidateReplySchema,
  responseTokenSchema,
} from "../responses/response-token.js";
import { findOfferInvitation, publicOffer } from "./offer.service.js";
import { setCandidateStatus, candidateStatuses } from "../records/candidate-status.js";
import { ensureOfferOnboarding } from "./offer-onboarding.service.js";

export async function recordOfferResponse(req: Request, res: Response) {
  const r = req as AuthRequest;
  if (r.user.role !== "HR") throw fail("Chỉ HR được cập nhật phản hồi nhận việc.", 403);
  const initial = await getRecord(String(req.params.id));
  if (initial.module !== "offers") throw fail("Không tìm thấy offer.", 404);
  check(r, "offers", "edit", initial);
  const body = z.object({
    version: z.number().int().positive(),
    answer: z.enum(["accepted", "declined"]),
    note: z.string().trim().max(2000).default(""),
  }).parse(req.body);
  await transaction(async conn => {
    const [candidates] = await conn.execute<any[]>("SELECT * FROM candidates WHERE id=? FOR UPDATE", [initial.data.candidateId]);
    if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
    const [rows] = await conn.execute<any[]>("SELECT * FROM offers WHERE id=? FOR UPDATE", [initial.id]);
    if (!rows.length) throw fail("Không tìm thấy offer.", 404);
    const record = toRecord(rows[0]);
    check(r, "offers", "edit", record);
    if (record.version !== body.version || record.data.candidateId !== initial.data.candidateId)
      throw fail("Offer đã thay đổi. Vui lòng tải lại.", 409);
    if (record.status !== "Được chấp nhận") throw fail("Chỉ cập nhật phản hồi khi offer đã được phê duyệt.", 409);
    const [linked] = await conn.execute<any[]>(
      "SELECT id FROM records WHERE module IN ('onboarding','employeeFiles') AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1", [record.data.candidateId],
    );
    if (linked.length) throw fail("Ứng viên đã có hồ sơ nhân viên hoặc kế hoạch hội nhập, không thể đổi phản hồi.", 409);
    const [others] = await conn.execute<any[]>(
      "SELECT id FROM offers WHERE id<>? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.offerResponse.answer'))='accepted' AND status='Được chấp nhận' LIMIT 1",
      [record.id, record.data.candidateId],
    );
    if (others.length) throw fail("Ứng viên đã đồng ý offer khác.", 409);
    const candidate = toRecord(candidates[0]);
    if ([candidateStatuses.official, candidateStatuses.terminated].some(status => status === candidate.status))
      throw fail("Hồ sơ ứng viên đã kết thúc, không thể đổi phản hồi.", 409);
    const { offerResponseTokenHash: removed, ...data } = record.data;
    void removed;
    data.offerResponse = { answer: body.answer, note: body.note, at: new Date().toISOString(), source: "hr", by: r.user.name, actorId: r.user.id };
    await conn.execute("UPDATE offers SET data=?,version=version+1 WHERE id=?", [JSON.stringify(data),record.id]);
    await setCandidateStatus(conn, record.data.candidateId, body.answer === "accepted" ? candidateStatuses.onboardingReady : candidateStatuses.ended);
    if (body.answer === "accepted") await ensureOfferOnboarding(conn, { ...record, data }, candidate, r.user.id);
    await conn.execute("INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)", [record.id,r.user.id,"hr_offer_response",JSON.stringify({ previous: record.data.offerResponse || null, response: data.offerResponse })]);
  });
  res.json({ message: "Đã cập nhật phản hồi nhận việc." });
}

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
    if (body.answer === "accepted") await ensureOfferOnboarding(conn, { ...record, data }, toRecord(candidates[0]));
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
