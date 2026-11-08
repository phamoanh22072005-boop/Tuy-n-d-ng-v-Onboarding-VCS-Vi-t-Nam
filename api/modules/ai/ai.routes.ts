import { projectRecord } from "../../shared/policies/record-data.js";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { auth, type AuthRequest } from "../../middleware/auth.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import { z } from "zod";
import {
  aiSourceFingerprint,
  aiSourceIsStale,
  bindCanonicalCriteria,
  evidenceCoverage,
  structuredScreeningInput,
  canonicalCriteria,
  type ScreeningCriterion,
} from "../../shared/policies/ai-screening.js";
import { aiReviewInput } from "../../shared/policies/ai-review.js";
import { jevConfigured as configured, reviewEvidence } from "./jev.service.js";
import { isAutomaticApplication } from "./automatic-application-review.js";
export const router = Router();
const retryReviewInput = z.object({ version: z.number().int().positive() }).strict();

router.post("/candidates/:id/ai-review/retry", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Chỉ HR hoặc Admin được yêu cầu đánh giá lại CV.", 403);
  const body = retryReviewInput.parse(req.body);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "candidates") throw fail("Candidate not found", 404);
  check(r, "candidates", "edit", record);
  if (record.version !== body.version)
    throw fail("Hồ sơ đã thay đổi; vui lòng tải lại.", 409);
  if (!isAutomaticApplication(record))
    throw fail("Chỉ đánh giá tự động hồ sơ ứng tuyển qua Web.");
  if (!record.data.cvFile) throw fail("Không tìm thấy tệp CV đã lưu.");
  const previous = record.data.automaticAiReview;
  if (["pending", "processing", "retry_wait"].includes(previous?.status))
    throw fail("CV đang trong hàng đợi hoặc đang được xử lý.", 409);
  if (!configured()) throw fail("Chưa bật hoặc cấu hình Jev.", 503);
  const at = new Date().toISOString();
  const queue = {
    status: "pending",
    attempts: 0,
    queuedAt: at,
    logs: [
      ...(Array.isArray(previous?.logs) ? previous.logs.slice(-29) : []),
      { at, attempt: 0, stage: "requeue", status: "pending", actorId: r.user.id },
    ],
  };
  await transaction(async (conn) => {
    const [files] = await conn.execute<any[]>("SELECT id FROM files WHERE id=?", [
      record.data.cvFile,
    ]);
    if (!files.length) throw fail("Không tìm thấy tệp CV đã lưu.");
    const [updated] = await conn.execute<any>(
      "UPDATE candidates SET data=JSON_SET(data,'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
      [JSON.stringify(queue), record.id, body.version],
    );
    if (!updated.affectedRows) throw fail("Hồ sơ đã thay đổi; vui lòng tải lại.", 409);
    await conn.execute(
      "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
      [
        record.id,
        r.user.id,
        "automatic_ai_review_requeued",
        JSON.stringify({ at, version: body.version }),
      ],
    );
  });
  res.json(projectRecord(await getRecord(record.id)));
});
const screeningDecisionInput = z
  .object({
    version: z.number().int().positive(),
    decision: z.enum(["reject", "continue", "needs_review"]),
    reason: z.string().trim().min(10).max(3000),
    reviewed: z.literal(true),
  })
  .strict();

router.post("/candidates/:id/screening-decision", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Chỉ HR hoặc Admin được xác nhận sàng lọc.", 403);
  const body = screeningDecisionInput.parse(req.body);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "candidates") throw fail("Candidate not found", 404);
  check(r, "candidates", "edit", record);
  if (record.version !== body.version)
    throw fail("Hồ sơ đã thay đổi; vui lòng tải lại.", 409);
  if (record.status !== "Chờ sàng lọc")
    throw fail("Chỉ xác nhận hồ sơ đang chờ sàng lọc.", 409);
  const review = record.data.aiReview;
  if (!review?.jdId || review.mode !== "structured")
    throw fail("Cần kết quả đối chiếu tiêu chí JD trước khi xác nhận.", 409);
  const jd = await getRecord(review.jdId);
  check(r, "jobDescriptions", "view", jd);
  const criteria = canonicalCriteria(jd.data);
  if (
    jd.module !== "jobDescriptions" ||
    jd.status !== "Đang sử dụng" ||
    jd.data.position !== record.data.position ||
    aiSourceIsStale(review, record, jd) ||
    !criteria.length ||
    !Array.isArray(review.items) ||
    criteria.length !== review.items.length ||
    criteria.some(
      (item, i) =>
        item.id !== review.items[i].criterionId ||
        item.requirement !== review.items[i].requirement,
    )
  )
    throw fail("Nguồn CV hoặc JD đã thay đổi; cần đối chiếu lại.", 409);
  const status =
    body.decision === "reject"
      ? "Không phù hợp - Vòng CV"
      : body.decision === "continue"
        ? "Lên lịch phỏng vấn"
        : "Chờ lên lịch phỏng vấn";
  const decision = {
    decision: body.decision,
    reason: body.reason,
    by: r.user.name,
    actorId: r.user.id,
    at: new Date().toISOString(),
    jdId: jd.id,
    jdVersion: jd.version,
    reviewAt: review.at,
    sourceFingerprint: review.sourceFingerprint,
  };
  await transaction(async (conn) => {
    const [rows] = await conn.execute<any[]>(
      "SELECT version FROM job_descriptions WHERE id=? FOR UPDATE",
      [jd.id],
    );
    if (!rows.length || rows[0].version !== jd.version)
      throw fail("JD đã thay đổi; vui lòng đối chiếu lại.", 409);
    const [updated] = await conn.execute<any>(
      "UPDATE candidates SET status=?,data=JSON_SET(data,'$.screeningDecision',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=? AND status=?",
      [status, JSON.stringify(decision), record.id, body.version, "Chờ sàng lọc"],
    );
    if (!updated.affectedRows) throw fail("Hồ sơ đã thay đổi; vui lòng tải lại.", 409);
    await conn.execute(
      "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
      [record.id, r.user.id, "hr_screening_decision", JSON.stringify(decision)],
    );
  });
  res.json(projectRecord(await getRecord(record.id)));
});
router.get("/ai/config", auth, (req, res) => {
  const r = req as AuthRequest;
  check(r, "candidates", "view");
  res.json({ configured: configured() });
});
router.post(
  "/candidates/:id/ai-review",
  auth,
  rateLimit({ windowMs: 60000, limit: 3 }),
  async (req, res) => {
    const r = req as AuthRequest;
    if (!["HR", "ADMIN"].includes(r.user.role))
      throw fail("Only HR can request AI evidence review.", 403);
    const structured =
      req.body?.mode === "structured"
        ? structuredScreeningInput.parse(req.body)
        : undefined;
    const body = structured || aiReviewInput.parse(req.body);
    const record = await getRecord(String(req.params.id));
    if (record.module !== "candidates") throw fail("Candidate not found", 404);
    check(r, "candidates", "edit", record);
    if (record.version !== body.version) throw fail("Reload changed candidate.", 409);
    const jd = await getRecord(body.jdId);
    check(r, "jobDescriptions", "view", jd);
    if (
      jd.module !== "jobDescriptions" ||
      jd.status !== "Đang sử dụng" ||
      jd.data.position !== record.data.position
    )
      throw fail("Select an active JD for the candidate position.");
    let criteria: ScreeningCriterion[] | undefined;
    if (structured) {
      if (structured.jdVersion !== jd.version)
        throw fail("JD changed; reload criteria.", 409);
      try {
        criteria = bindCanonicalCriteria(jd.data, body.requirements);
      } catch (error) {
        throw fail((error as Error).message);
      }
    }
    if (!configured())
      throw fail("TypeSafe is not enabled/configured. No data was sent.", 503);
    let result;
    try {
      result = await reviewEvidence(body.evidence, jd.data, body.requirements);
    } catch {
      throw fail(
        "AI service failed or returned invalid data. No result saved; do not automatically retry paid requests.",
        502,
      );
    }
    await transaction(async (conn) => {
      const [jdRows] = await conn.execute<any[]>(
        "SELECT version FROM job_descriptions WHERE id=? FOR UPDATE",
        [jd.id],
      );
      if (!jdRows.length || jdRows[0].version !== jd.version)
        throw fail("JD changed while reviewing; result not saved.", 409);
      const review = {
        ...result,
        ...(criteria
          ? {
              mode: "structured",
              items: result.items.map((item, i) => ({
                ...item,
                criterionId: criteria![i].id,
                label: criteria![i].label,
              })),
              evidenceCoveragePercent: evidenceCoverage(result.items),
            }
          : {}),
        sourceFingerprint: aiSourceFingerprint(record, jd),
        jdId: jd.id,
        jdVersion: jd.version,
        candidateVersion: record.version,
        at: new Date().toISOString(),
        by: r.user.name,
      };
      const [updated] = await conn.execute<any>(
        "UPDATE candidates SET data=JSON_SET(data,'$.aiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
        [JSON.stringify(review), record.id, body.version],
      );
      if (!updated.affectedRows)
        throw fail("Candidate changed while reviewing; result not saved.", 409);
      await conn.execute(
        "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
        [
          record.id,
          r.user.id,
          "ai_evidence_review",
          JSON.stringify({ jdId: jd.id, model: result.model }),
        ],
      );
    });
    res.json(projectRecord(await getRecord(record.id)));
  },
);
