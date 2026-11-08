import path from "node:path";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  AiProviderError,
  AI_LEASE_MS,
  MAX_AI_ATTEMPTS,
  aiJobDue,
  retryTime,
  transientFailureReason,
} from "./provider-error.js";
import { uploadDir } from "../../config/env.js";
import { query, toRecord } from "../../database/mysql.js";
import type { RecordItem } from "../../shared/domain.js";
import {
  aiSourceFingerprint,
  canonicalCriteria,
  evidenceCoverage,
  screeningRecommendation,
} from "../../shared/policies/ai-screening.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import { jevConfigured, reviewEvidence } from "./jev.service.js";
import { extractCvText } from "./cv-text.js";

/** The entry point is the public application route, never the editable source label. */
export function isAutomaticApplication(record: RecordItem) {
  return (
    record.module === "candidates" &&
    record.createdBy === null &&
    record.data.applicationChannel === "public_web" &&
    !!record.data.jobId
  );
}

export async function reviewApplicationFile(evidence: string, jd: RecordItem) {
  const criteria = canonicalCriteria(jd.data);
  if (!criteria.length || criteria.some((c) => c.requirement.length > 1000))
    throw new Error("invalid_criteria");
  const result = await reviewEvidence(
    evidence,
    jd.data,
    criteria.map((c) => c.requirement),
  );
  return {
    model: result.model,
    mode: "structured",
    items: result.items.map((item, i) => ({
      ...item,
      criterionId: criteria[i].id,
      label: criteria[i].label,
      requirement: criteria[i].requirement,
    })),
    evidenceCoveragePercent: evidenceCoverage(result.items),
  };
}

/** Only the submitted application's professional evidence is returned to its submitter. */
export function publicScreeningResult(record: RecordItem) {
  const review = record.data.aiReview;
  if (record.data.automaticAiReview?.reason === "cv_no_professional_content")
    return {
      status: "needs_review",
      message:
        "Tệp đã được đọc nhưng không tìm thấy đủ thông tin học vấn, kinh nghiệm hoặc kỹ năng để đối chiếu JD. Vui lòng kiểm tra bạn đã chọn đúng CV. Hồ sơ vẫn được lưu để HR kiểm tra; đây không phải kết luận không đạt.",
    };
  if (record.data.automaticAiReview?.reason === "cv_text_unavailable")
    return {
      status: "needs_review",
      message:
        "Đã nhận tệp nhưng không trích xuất được nội dung nghề nghiệp rõ ràng. Chưa đủ dữ liệu để đối chiếu JD; HR cần kiểm tra bản CV gốc.",
    };
  if (
    ["pending", "processing", "retry_wait"].includes(
      record.data.automaticAiReview?.status,
    )
  )
    return {
      status: "pending",
      message:
        "Đã nhận CV. AI đang xử lý hoặc chờ tự thử lại khi dịch vụ tạm thời bận. Kết quả sẽ được lưu tự động; bạn không cần gửi lại hồ sơ.",
    };
  if (record.data.automaticAiReview?.reason === "cv_ocr_failed")
    return {
      status: "needs_review",
      message:
        "Đã nhận CV ảnh/PDF scan, nhưng dịch vụ đọc chữ đang không khả dụng. Chưa có kết quả Jev; HR sẽ kiểm tra hồ sơ, bạn không cần nộp lại.",
    };
  if (record.data.automaticAiReview?.status !== "completed" || !review)
    return {
      status: "needs_review",
      message:
        "Đã nhận CV. AI chưa thể hoàn tất đối chiếu; HR sẽ kiểm tra hồ sơ, bạn không cần nộp lại.",
    };
  const recommendation = screeningRecommendation(review.items || []);
  return {
    status: recommendation.status,
    message:
      recommendation.status === "propose_rejection"
        ? "CV có bằng chứng chưa đáp ứng một số tiêu chí JD. Kết quả đang chờ HR xác minh, chưa phải quyết định loại."
        : recommendation.status === "documented"
          ? "CV có bằng chứng cho các tiêu chí JD được đối chiếu. HR sẽ xác minh và liên hệ về bước tiếp theo."
          : "CV còn tiêu chí thiếu thông tin hoặc AI chưa chắc chắn. Hồ sơ được chuyển HR kiểm tra thêm.",
    evidenceCoveragePercent: review.evidenceCoveragePercent,
    items: (review.items || []).map((item: any) => ({
      label: item.label,
      requirement: item.requirement,
      choice: item.choice,
      fitPercent: item.fitRubric ? item.fitPercent : undefined,
      comment: item.comment,
    })),
  };
}

/** Atomic, leased attempt. Queue metadata survives process restarts in the candidate row. */
export async function automaticallyReviewApplication(id: string) {
  const record = await getRecord(id);
  if (!isAutomaticApplication(record) || !aiJobDue(record.data.automaticAiReview)) return;
  const previous = record.data.automaticAiReview;
  const logs: {
    at: string;
    attempt: number;
    stage: string;
    status: string;
    reason?: string;
    nextRetryAt?: string;
  }[] = Array.isArray(previous.logs) ? previous.logs.slice(-29) : [];
  const queuedAt = previous.queuedAt || record.createdAt;
  let stage = "queue";
  const appendLog = (status: string, reason?: string, nextRetryAt?: string) => {
    logs.push({
      at: new Date().toISOString(),
      attempt: attempts,
      stage,
      status,
      reason,
      nextRetryAt,
    });
    if (logs.length > 30) logs.shift();
  };
  const attempts = (Number.isInteger(previous.attempts) ? previous.attempts : 0) + 1;
  // Do not claim disabled jobs, so no provider calls can be made accidentally.
  if (!jevConfigured()) {
    appendLog("not_configured", "jev_not_configured");
    await query(
      "UPDATE candidates SET data=JSON_SET(data,'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
      [
        JSON.stringify({
          status: "not_configured",
          at: new Date().toISOString(),
          queuedAt,
          logs,
        }),
        id,
        record.version,
      ],
    );
    return;
  }
  const token = randomUUID();
  appendLog("processing");
  const claimed = await query<any>(
    "UPDATE candidates SET data=JSON_SET(data,'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
    [
      JSON.stringify({
        status: "processing",
        token,
        attempts,
        queuedAt,
        logs,
        leaseUntil: new Date(Date.now() + AI_LEASE_MS).toISOString(),
      }),
      id,
      record.version,
    ],
  );
  if (!claimed.affectedRows) return;
  record.version++;
  const finish = async (status: string, reason?: string, nextRetryAt?: string) => {
    appendLog(status, reason, nextRetryAt);
    await query(
      "UPDATE candidates SET data=JSON_SET(data,'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.automaticAiReview.token'))=?",
      [
        JSON.stringify({
          status,
          reason,
          attempts,
          nextRetryAt,
          at: new Date().toISOString(),
          queuedAt,
          logs,
        }),
        id,
        token,
      ],
    );
  };
  if (attempts > MAX_AI_ATTEMPTS) return finish("failed", "retry_exhausted");
  try {
    stage = "jd";
    const job = await getRecord(record.data.jobId);
    if (job.module !== "jobs") return finish("skipped", "missing_jd");
    let jd: RecordItem;
    if (job.data.jobDescriptionId) {
      jd = await getRecord(job.data.jobDescriptionId);
    } else {
      // Legacy postings may have no explicit link. Resolve only an unambiguous JD.
      const matches = await query<any[]>(
        "SELECT * FROM records WHERE module='jobDescriptions' AND status='Đang sử dụng' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.position'))=?",
        [record.data.position],
      );
      if (matches.length !== 1) return finish("skipped", "missing_jd");
      jd = toRecord(matches[0]);
    }
    if (
      jd.module !== "jobDescriptions" ||
      jd.status !== "Đang sử dụng" ||
      jd.data.position !== record.data.position ||
      !canonicalCriteria(jd.data).length
    )
      return finish("skipped", "missing_jd");
    const files = await query<any[]>("SELECT stored_name,mime FROM files WHERE id=?", [
      record.data.cvFile,
    ]);
    if (!files.length) return finish("failed", "missing_cv");
    const file = files[0];
    stage = "read_cv";
    const buffer = await readFile(path.join(uploadDir, path.basename(file.stored_name)));
    const evidence = await extractCvText({ mime: file.mime, buffer }, { allowOcr: true });
    appendLog("completed");
    stage = "jev";
    const result = await reviewApplicationFile(evidence, jd);
    appendLog("completed");
    stage = "save";
    const review = {
      ...result,
      sourceFingerprint: aiSourceFingerprint(record, jd),
      jdId: jd.id,
      jdVersion: jd.version,
      candidateVersion: record.version,
      at: new Date().toISOString(),
      by: "AI tự động — ứng tuyển Web",
    };
    // Do not overwrite evidence if either source changed while the provider ran.
    const saved = await transaction(async (conn) => {
      const [rows] = await conn.execute<any[]>(
        "SELECT version FROM job_descriptions WHERE id=? FOR UPDATE",
        [jd.id],
      );
      if (!rows.length || rows[0].version !== jd.version) return false;
      appendLog("completed");
      const [updated] = await conn.execute<any>(
        "UPDATE candidates SET data=JSON_SET(data,'$.aiReview',CAST(? AS JSON),'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
        [
          JSON.stringify(review),
          JSON.stringify({
            status: "completed",
            attempts,
            classification: screeningRecommendation(result.items).status,
            at: review.at,
            queuedAt,
            logs,
          }),
          id,
          record.version,
        ],
      );
      return !!updated.affectedRows;
    });
    if (!saved) await finish("skipped", "source_changed");
  } catch (error) {
    console.error(
      "Automatic CV review error",
      record.code,
      error instanceof Error ? error.message : "unknown",
    );
    const nextRetryAt = retryTime(error, attempts);
    const reason =
      error instanceof AiProviderError
        ? error.message
        : error instanceof Error &&
            [
              "unsupported_cv_format",
              "cv_text_unavailable",
              "cv_no_professional_content",
              "cv_text_too_long",
              "cv_ocr_not_configured",
              "cv_ocr_failed",
            ].includes(error.message)
          ? error.message
           : transientFailureReason(error) || "review_failed";
    await finish(
      nextRetryAt
        ? "retry_wait"
        : reason === "cv_no_professional_content"
          ? "needs_review"
          : "failed",
      reason,
      nextRetryAt,
    );
  }
}
