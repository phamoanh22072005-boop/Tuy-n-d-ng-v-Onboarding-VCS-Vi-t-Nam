import { prepareOfferInvitation } from "../offers/offer.service.js";
import { assertOfferEligible } from "../interviews/evaluation.service.js";
import { prepareInvitation } from "../interviews/interview.workflow.js";
import { pool } from "../../database/mysql.js";
import { recordTable } from "../../database/record-tables.mjs";
import type { AuthRequest } from "../../middleware/auth.js";
import { mailTemplate, sendMail } from "./mail.service.js";
import type { Request, Response } from "express";
import { getRecord } from "../records/record.repository.js";
import { check } from "../records/record.policy.js";
import { fail } from "../../utils/http-error.js";
import { toRecord } from "../../database/mysql.js";

export async function previewMail(req: Request, res: Response) {
  const r = req as AuthRequest;
  const record = await getRecord(String(req.params.id));
  check(r, record.module, "view", record);
  if (record.module !== req.params.module) throw fail("Không tìm thấy.", 404);
  const kind = String(req.query.kind);
  if (!["interview", "offer", "rejection"].includes(kind))
    throw fail("Mẫu thư không hợp lệ.");
  res.json(
    mailTemplate(
      record,
      kind === "rejection" && record.data.interviewDecision
        ? "rejection-after-interview"
        : kind,
    ),
  );
}
export async function deliverMail(req: Request, res: Response) {
  const r = req as AuthRequest;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const initial = await getRecord(String(req.params.id));
    check(r, initial.module, "edit", initial);
    if (initial.module !== req.params.module) throw fail("Không tìm thấy.", 404);
    if (initial.module === "offers") {
      const [candidates] = await conn.execute<any[]>(
        "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
        [initial.data.candidateId],
      );
      if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
      await assertOfferEligible(toRecord(candidates[0]), conn);
    }
    const [rows] = await conn.execute<any[]>(
      `SELECT * FROM ${recordTable(initial.module)} WHERE id=? FOR UPDATE`,
      [String(req.params.id)],
    );
    if (!rows.length) throw fail("Không tìm thấy.", 404);
    const record = toRecord(rows[0]);
    check(r, record.module, "edit", record);
    if (record.module !== req.params.module) throw fail("Không tìm thấy.", 404);
    const kind = String(req.body.kind);
    const eligible =
      (kind === "offer" &&
        record.module === "offers" &&
        record.status === "Được chấp nhận") ||
      (kind === "interview" &&
        record.module === "interviews" &&
        record.status === "Chưa gửi thư mời") ||
      (kind === "rejection" &&
        record.module === "candidates" &&
        ["Không phù hợp", "Không phù hợp - Vòng CV", "Không phù hợp - Vòng PV"].includes(
          record.status,
        ));
    if (!eligible) throw fail("Chưa đủ điều kiện gửi thư.");
    const templateKind =
      kind === "rejection" &&
      (record.status === "Không phù hợp - Vòng PV" || record.data.interviewDecision)
        ? "rejection-after-interview"
        : kind;
    const subject = mailTemplate(record, templateKind).subject;
    const [sent] = await conn.execute<any[]>(
      "SELECT id FROM mail_outbox WHERE record_id=? AND subject=? AND status IN ('sent','pending') LIMIT 1",
      [record.id, subject],
    );
    if (sent.length)
      throw fail("Thư này đã được gửi hoặc đang gửi. Không gửi trùng.", 409);
    const invitation =
      kind === "interview"
        ? prepareInvitation(record)
        : kind === "offer"
          ? await prepareOfferInvitation(record, conn)
          : null;
    try {
      await sendMail(record, templateKind, conn, invitation?.url);
    } catch (error) {
      await conn.commit(); // Preserve any failed outbox row without acquiring another pool connection.
      throw fail((error as Error).message, 503);
    }
    if (kind === "interview")
      await conn.execute(
        "UPDATE interviews SET status='Đã gửi thư mời',data=?,version=version+1 WHERE id=?",
        [
          JSON.stringify({ ...record.data, responseTokenHash: invitation!.tokenHash }),
          record.id,
        ],
      );
    if (kind === "offer" && invitation && "expiresAt" in invitation) {
      await conn.execute("UPDATE offers SET data=?,version=version+1 WHERE id=?", [
        JSON.stringify({
          ...record.data,
          offerResponseTokenHash: invitation.tokenHash,
          offerResponseExpiresAt: invitation.expiresAt,
          offerSentAt: new Date().toISOString(),
        }),
        record.id,
      ]);
    }
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [record.id, r.user.id, "send_mail", JSON.stringify({ kind })],
    );
    await conn.commit();
    res.json({ message: "Đã gửi email thành công." });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
