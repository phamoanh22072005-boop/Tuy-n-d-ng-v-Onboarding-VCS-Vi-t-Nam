import type { PoolConnection } from "mysql2/promise";
import { publicLimit } from "../../middleware/rate-limits.js";
import {
  evaluations,
  evaluationFingerprint,
  interviewDecisionCurrent,
} from "./evaluation.service.js";
import { createResponseLink, hashResponseToken } from "../responses/response-token.js";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { auth, type AuthRequest } from "../../middleware/auth.js";
import { query, toRecord } from "../../database/mysql.js";
import { check } from "../records/record.policy.js";
import { transaction } from "../records/transaction.js";
import { getRecord } from "../records/record.repository.js";
import { fail } from "../../utils/http-error.js";
import { setCandidateStatus, candidateStatuses } from "../records/candidate-status.js";
import {
  interviewDecisions,
  replyDeadline,
  summarizeEvaluations,
  type RecordItem,
} from "../../shared/domain.js";
export const tokenHash = hashResponseToken;

export function prepareInvitation(record: RecordItem) {
  if (
    !Number.isFinite(replyDeadline(record.data)) ||
    replyDeadline(record.data) <= Date.now()
  )
    throw fail(
      "Lịch phỏng vấn hoặc hạn phản hồi đã qua. Cần cập nhật trước khi gửi thư.",
    );
  return createResponseLink("/interview-response");
}
export async function getSummary(req: Request, res: Response) {
  const r = req as AuthRequest;
  const candidate = await getRecord(String(req.params.id));
  if (candidate.module !== "candidates") throw fail("Không tìm thấy ứng viên.", 404);
  check(r, "candidates", "view", candidate);
  check(r, "evaluations", "view");
  const summary = summarizeEvaluations(
    (await evaluations(candidate.id)).filter(
      (item) => r.user.role !== "INTERVIEWER" || item.createdBy === r.user.id,
    ),
  );
  res.json({
    ...summary,
    decision: candidate.data.interviewDecision || null,
    decisionCurrent: interviewDecisionCurrent(candidate, summary),
  });
}
export async function concludeInterview(req: Request, res: Response) {
  const r = req as AuthRequest;
  check(r, "candidates", "edit");
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Chỉ HR được tổng hợp và kết luận phỏng vấn.", 403);
  const body = z
    .object({
      version: z.number().int().positive(),
      result: z.enum(interviewDecisions),
      notes: z.string().trim().min(1).max(3000),
    })
    .parse(req.body);
  const decision = await transaction(async (conn) => {
    const [rows] = await conn.execute<any[]>(
      "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
      [String(req.params.id)],
    );
    if (!rows.length) throw fail("Không tìm thấy ứng viên.", 404);
    const candidate = toRecord(rows[0]);
    check(r, "candidates", "edit", candidate);
    if (candidate.version !== body.version)
      throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
    if (
      [
        candidateStatuses.cvRejected,
        candidateStatuses.interviewFailed,
        candidateStatuses.ended,
        candidateStatuses.terminated,
        candidateStatuses.official,
      ].some((status) => status === candidate.status)
    )
      throw fail(
        "Hồ sơ đã kết thúc quy trình tuyển dụng, không thể đổi kết luận phỏng vấn.",
        409,
      );
    const summary = summarizeEvaluations(await evaluations(candidate.id, conn));
    if (!summary.count) throw fail("Cần ít nhất một phiếu đánh giá đã hoàn thành.");
    const [offers] = await conn.execute<any[]>(
      "SELECT id FROM records WHERE module='offers' AND status NOT IN ('Bản nháp','Yêu cầu chỉnh sửa','Từ chối') AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
      [candidate.id],
    );
    if (offers.length)
      throw fail(
        "Offer đang phê duyệt hoặc đã được chấp nhận. Không đổi kết luận phỏng vấn.",
      );
    const decision = {
      result: body.result,
      notes: body.notes,
      by: r.user.name,
      at: new Date().toISOString(),
      fingerprint: evaluationFingerprint(summary, candidate),
      position: candidate.data.position,
      positionId: candidate.data.positionId || null,
      evaluationCount: summary.count,
      average: summary.average,
    };
    const funnelStatus =
      body.result === interviewDecisions[2]
        ? candidateStatuses.interviewFailed
        : body.result === interviewDecisions[1]
          ? candidateStatuses.considering
          : candidateStatuses.interviewPassed;
    await conn.execute(
      "UPDATE candidates SET data=?,status=?,version=version+1 WHERE id=?",
      [
        JSON.stringify({ ...candidate.data, interviewDecision: decision }),
        funnelStatus,
        candidate.id,
      ],
    );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [candidate.id, r.user.id, "interview_decision", JSON.stringify(decision)],
    );
    return { result: decision.result, notes: decision.notes, by: decision.by, at: decision.at, current: true };
  });
  res.json({ message: "Đã lưu kết luận phỏng vấn.", decision });
}
const replySchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  answer: z.enum(["accepted", "declined"]),
  note: z.string().trim().max(2000).optional(),
});
async function invitation(token: string, conn?: PoolConnection) {
  const sql =
    "SELECT * FROM interviews WHERE module='interviews' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.responseTokenHash'))=?" +
    (conn ? " FOR UPDATE" : "");
  const rows = conn
    ? (await conn.execute<any[]>(sql, [tokenHash(token)]))[0]
    : await query<any[]>(sql, [tokenHash(token)]);
  if (!rows.length) throw fail("Liên kết không hợp lệ hoặc đã được sử dụng.", 410);
  const record = toRecord(rows[0]);
  if (record.status !== "Đã gửi thư mời" || record.data.candidateResponse)
    throw fail("Lời mời không còn hiệu lực.", 410);
  if (
    !Number.isFinite(replyDeadline(record.data)) ||
    replyDeadline(record.data) <= Date.now()
  )
    throw fail("Đã hết hạn phản hồi lời mời phỏng vấn.", 410);
  return record;
}
export async function previewInvitation(req: Request, res: Response) {
  const token = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .parse(req.body.token);
  const record = await invitation(token);
  res.json({
    name: record.data.name,
    position: record.data.position,
    scheduledAt: record.data.scheduledAt,
    format: record.data.format,
    round: record.data.round,
    responseDeadline: record.data.responseDeadline,
  });
}
export async function replyToInvitation(req: Request, res: Response) {
  const body = replySchema.parse(req.body);
  await transaction(async (conn) => {
    const record = await invitation(body.token, conn);
    const { responseTokenHash: unused, ...data } = record.data;
    void unused;
    data.candidateResponse = {
      answer: body.answer,
      note: body.note || "",
      at: new Date().toISOString(),
    };
    await conn.execute(
      "UPDATE interviews SET data=?,status=?,version=version+1 WHERE id=?",
      [
        JSON.stringify(data),
        body.answer === "declined" ? "Không tham gia" : record.status,
        record.id,
      ],
    );
    if (body.answer === "declined")
      await setCandidateStatus(conn, record.data.candidateId, candidateStatuses.ended);
    const [users] = await conn.execute<any[]>(
      "SELECT id FROM users WHERE active=TRUE AND (role='HR' OR email=?)",
      [record.data.interviewerEmail],
    );
    for (const user of users)
      await conn.execute(
        "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
        [
          user.id,
          `${record.data.name} ${body.answer === "accepted" ? "xác nhận tham gia" : "từ chối"} phỏng vấn`,
          record.id,
          "interviews",
        ],
      );
  });
  res.json({ message: "Đã ghi nhận phản hồi của bạn." });
}
export const router = Router();
router.get("/evaluations/:id/hr-review", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (r.user.role !== "HR") throw fail("Chỉ HR được xem nhận xét và kết luận.", 403);
  const evaluation = await getRecord(String(req.params.id));
  if (evaluation.module !== "evaluations") throw fail("Không tìm thấy phiếu đánh giá.", 404);
  check(r, "evaluations", "view", evaluation);
  const candidate = await getRecord(evaluation.data.candidateId);
  check(r, "candidates", "view", candidate);
  const summary = summarizeEvaluations(await evaluations(candidate.id));
  res.json({ candidate, ...summary, decision: candidate.data.interviewDecision || null });
});
router.post("/evaluations/:id/hr-review", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (r.user.role !== "HR") throw fail("Chỉ HR được sửa nhận xét và kết luận.", 403);
  const evaluation = await getRecord(String(req.params.id));
  if (evaluation.module !== "evaluations") throw fail("Không tìm thấy phiếu đánh giá.", 404);
  check(r, "evaluations", "view", evaluation);
  req.params.id = evaluation.data.candidateId;
  await concludeInterview(req, res);
});
router.get("/candidates/:id/interview-summary", auth, getSummary);
router.post("/candidates/:id/interview-decision", auth, concludeInterview);
router.post("/public/interview-invitation", publicLimit, previewInvitation);
router.post("/public/interview-response", publicLimit, replyToInvitation);
