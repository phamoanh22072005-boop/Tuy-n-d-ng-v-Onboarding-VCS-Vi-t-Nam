import { FieldHelp } from "../../components/ui/FieldHelp";
import { reviewComment } from "./review-comment";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { createJdRefresh } from "./jd-refresh";
import { getCandidateAiFitAverage } from "../candidates/lib/candidate-helpers";
import type { RecordItem } from "../../shared/domain";
import {
  aiSourceIsStale,
  canonicalCriteria,
  screeningRecommendation,
} from "../../shared/policies/ai-screening";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  XCircle,
  RotateCw,
  Clock,
  FileText,
  UserCheck,
  Check,
  Info,
  Scale,
} from "lucide-react";

const aiStatusLabels: Record<string, string> = {
  pending: "Trong hàng đợi",
  processing: "Đang xử lý",
  retry_wait: "Chờ tự thử lại",
  completed: "Hoàn tất",
  failed: "Lỗi",
  needs_review: "Cần kiểm tra",
  skipped: "Bỏ qua",
  not_configured: "Chưa cấu hình",
};

const aiStageLabels: Record<string, string> = {
  requeue: "HR yêu cầu đánh giá lại",
  queue: "Hàng đợi",
  jd: "Kiểm tra JD",
  read_cv: "Đọc CV / Gemini OCR",
  jev: "Jev đối chiếu JD",
  save: "Lưu kết quả",
};

function aiErrorLabel(reason?: string, retrying = false) {
  if (!reason) return "—";
  if (reason === "review_failed" && retrying)
    return "Lượt xử lý trước bị gián đoạn; hệ thống đã lên lịch tự thử lại";
  const provider = /^(gemini|jev)_http_(\d+)$/.exec(reason);
  if (provider)
    return `${provider[1] === "gemini" ? "Gemini" : "Jev"}: HTTP ${provider[2]} — ${provider[2] === "503" ? "dịch vụ tạm thời quá tải" : provider[2] === "429" ? "vượt giới hạn yêu cầu" : "yêu cầu tới nhà cung cấp thất bại"}`;
  return (
    (
      {
        cv_no_professional_content: "Không tìm thấy nội dung CV nghề nghiệp",
        cv_text_unavailable: "Không trích xuất được chữ trong CV",
        cv_ocr_failed: "Không đọc được CV ảnh/PDF scan",
        cv_ocr_not_configured: "Chưa cấu hình Gemini OCR",
        missing_jd: "Thiếu JD hợp lệ hoặc không xác định được JD duy nhất",
        missing_cv: "Không tìm thấy tệp CV",
        source_changed: "CV hoặc JD thay đổi trong lúc xử lý",
        unsupported_cv_format: "Định dạng tệp chưa được hỗ trợ",
        cv_text_too_long: "Nội dung CV vượt giới hạn",
        retry_exhausted: "Đã hết số lượt thử",
        jev_not_configured: "Chưa bật hoặc thiếu key Jev",
        ai_request_timeout: "Dịch vụ AI phản hồi quá thời gian chờ",
        ai_connection_failed: "Kết nối tới dịch vụ AI bị gián đoạn",
        review_failed: "Không xử lý được kết quả AI; cần kiểm tra kỹ thuật",
      } as Record<string, string>
    )[reason] || reason
  );
}

export function AiReviewPanel({
  record,
  canReview,
  onUpdated,
}: {
  record: RecordItem;
  canReview: boolean;
  onUpdated: (r: RecordItem) => void;
}) {
  const [configured, setConfigured] = useState(false);
  const [jds, setJds] = useState<RecordItem[]>([]);
  const [jdId, setJdId] = useState("");
  const [evidence, setEvidence] = useState("");
  const [consentRevision, setConsentRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [jdLoading, setJdLoading] = useState(true);
  const [jdReady, setJdReady] = useState(false);
  const [decision, setDecision] = useState("needs_review");
  const [decisionReason, setDecisionReason] = useState("");
  const [reviewed, setReviewed] = useState(false);

  const refreshJds = useRef<ReturnType<typeof createJdRefresh<RecordItem[]>> | null>(
    null,
  );
  const submission = useRef<AbortController | null>(null);

  useEffect(() => {
    const configController = new AbortController();
    setConfigured(false);
    setJds([]);
    setJdId("");
    setConsentRevision("");
    setBusy(false);
    setEvidence("");

    api("/ai/config", { signal: configController.signal })
      .then((r) => {
        if (!configController.signal.aborted) setConfigured(r.configured);
      })
      .catch((e) => {
        if (!configController.signal.aborted) setError(e.message);
      });

    const loader = createJdRefresh(
      (signal) => api<RecordItem[]>("/records/jobDescriptions", { signal }),
      () => {
        setJdLoading(true);
        setJdReady(false);
      },
      (rows, fill) => {
        const active = rows.filter(
          (r) => r.data.position === record.data.position && r.status === "Đang sử dụng",
        );
        setJds(active);
        setJdId((previous) =>
          active.some((jd) => jd.id === previous)
            ? previous
            : fill
              ? active[0]?.id || ""
              : "",
        );
        setJdLoading(false);
        setJdReady(true);
      },
      (error) => {
        setJdLoading(false);
        setJdReady(false);
        setError((error as Error).message);
      },
    );

    refreshJds.current = loader;
    void loader.refresh();

    const onFocus = () => {
      void loader.refresh();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") onFocus();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      configController.abort();
      loader.dispose();
      refreshJds.current = null;
      submission.current?.abort();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [record.id, record.data.position, canReview]);

  useEffect(() => {
    setReviewed(false);
    setDecisionReason("");
    setDecision("needs_review");
  }, [record.id, record.version]);

  const review = record.data.aiReview;
  const canRetryAutomatic =
    canReview &&
    configured &&
    record.module === "candidates" &&
    record.createdBy === null &&
    record.data.applicationChannel === "public_web" &&
    !!record.data.jobId &&
    !!record.data.cvFile &&
    ["completed", "failed", "needs_review", "skipped", "not_configured"].includes(
      record.data.automaticAiReview?.status,
    );

  const reviewJd = jds.find((jd) => jd.id === review?.jdId);
  const selectedJd = jds.find((jd) => jd.id === jdId);
  const revision = selectedJd ? `${selectedJd.id}:${selectedJd.version}` : "";
  const consent = !!revision && consentRevision === revision;

  useEffect(() => {
    setConsentRevision("");
  }, [revision]);

  const criteria = canonicalCriteria(selectedJd?.data || {});
  const criteriaValid =
    criteria.length > 0 && criteria.every((c) => c.requirement.length <= 1000);
  const recommendation = screeningRecommendation(review?.items || []);
  const currentReview =
    jdReady &&
    !!reviewJd &&
    review?.mode === "structured" &&
    !aiSourceIsStale(review, record, reviewJd);

  const fitAverage = getCandidateAiFitAverage(record);
  const coveragePercent = fitAverage ?? 0;

  return (
    <div className="jev-ai-review-workspace">
      {/* 1. HERO OVERVIEW & DECISION BANNER */}
      <div className="jev-hero-banner">
        {/* Top bar with Engine Tag and Meta */}
        <div className="jev-hero-top-row">
          <div className="jev-model-tag">
            <Sparkles size={14} className="sparkle-icon" />
            <span>
              {configured
                ? review?.model
                  ? `${review.model} • Gemini 2.5 Pro`
                  : "Jev AI • Gemini 2.5 Pro Engine"
                : "Chưa kết nối dịch vụ Jev AI"}
            </span>
          </div>

          <div className="jev-hero-meta">
            {review && (
              <span>
                Thực hiện: <strong>{review.by}</strong> •{" "}
                {new Date(review.at).toLocaleString("vi-VN")}
              </span>
            )}

            {record.data.automaticAiReview && (
              <span
                className={`jev-status-badge ${
                  record.data.automaticAiReview.status === "completed"
                    ? "completed"
                    : ["pending", "processing"].includes(
                          record.data.automaticAiReview.status,
                        )
                      ? "processing"
                      : record.data.automaticAiReview.status === "retry_wait"
                        ? "retry"
                        : "failed"
                }`}
              >
                {aiStatusLabels[record.data.automaticAiReview.status] ||
                  record.data.automaticAiReview.status}
              </span>
            )}
          </div>
        </div>

        {/* 2-Column Metrics Strip: Evidence Score & Recommendation */}
        <div className="jev-hero-metrics-strip">
          {/* Evidence Coverage Card */}
          <div className="jev-coverage-card">
            <span className="jev-cov-header">Mức phù hợp với công việc</span>
            <div className="jev-cov-main">
              <span
                className={`jev-cov-number ${
                  coveragePercent >= 70
                    ? "green"
                    : coveragePercent >= 40
                      ? "amber"
                      : "red"
                }`}
              >
                {fitAverage === null ? "—" : `${fitAverage}%`}
              </span>
              <span className="jev-cov-caption">độ phù hợp trung bình</span>
            </div>

            <div className="jev-progress-track">
              <div
                className="jev-progress-fill"
                style={{
                  width: `${coveragePercent}%`,
                  backgroundColor:
                    coveragePercent >= 70
                      ? "#10b981"
                      : coveragePercent >= 40
                        ? "#f59e0b"
                        : "#ef4444",
                }}
              />
            </div>

            <p className="jev-cov-desc">
              Tổng điểm phù hợp của các tiêu chí / Tổng số tiêu chí JD/JS.
            </p>

            {canRetryAutomatic && (
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                style={{ marginTop: 4, width: "100%", justifyContent: "center" }}
                disabled={busy}
                onClick={async () => {
                  if (busy) return;
                  const controller = new AbortController();
                  submission.current = controller;
                  setBusy(true);
                  setError("");
                  try {
                    const updated = await api<RecordItem>(
                      `/candidates/${record.id}/ai-review/retry`,
                      {
                        method: "POST",
                        signal: controller.signal,
                        body: JSON.stringify({ version: record.version }),
                      },
                    );
                    if (!controller.signal.aborted) onUpdated(updated);
                  } catch (err) {
                    if (!controller.signal.aborted) setError((err as Error).message);
                  } finally {
                    if (!controller.signal.aborted) setBusy(false);
                  }
                }}
              >
                <RotateCw size={12} className={busy ? "spin-slow" : ""} />
                <span>{busy ? "Đang gửi yêu cầu..." : "Đánh giá lại từ tệp CV"}</span>
              </button>
            )}
          </div>

          {/* Recommendation Box */}
          <div
            className={`jev-decision-box ${
              !currentReview
                ? "amber"
                : recommendation.status === "propose_rejection"
                  ? "red"
                  : recommendation.status === "needs_review"
                    ? "amber"
                    : "green"
            }`}
          >
            <div className="jev-dec-title-row">
              {!currentReview ? (
                <HelpCircle size={18} className="text-amber" />
              ) : recommendation.status === "propose_rejection" ? (
                <AlertTriangle size={18} className="text-rose" />
              ) : recommendation.status === "needs_review" ? (
                <HelpCircle size={18} className="text-amber" />
              ) : (
                <CheckCircle2 size={18} className="text-emerald" />
              )}
              <h4 className="jev-dec-title">
                {!currentReview
                  ? "Cần đối chiếu lại trước khi xác nhận"
                  : recommendation.status === "propose_rejection"
                    ? "Có điểm cần HR trao đổi thêm"
                    : recommendation.status === "needs_review"
                      ? "Cần HR kiểm tra thêm tiêu chí"
                      : "Hồ sơ phù hợp yêu cầu — Chờ HR xác nhận"}
              </h4>
            </div>

            <p className="jev-dec-body">
              {!currentReview
                ? "Nguồn CV/hồ sơ hoặc JD/JS đã có cập nhật mới. Vui lòng chạy đối chiếu lại để có kết quả chính xác nhất."
                : "Nhận xét dựa trên thông tin CV và yêu cầu công việc để HR tham khảo trước khi xác nhận."}
            </p>

            {recommendation.conflicts.length > 0 && (
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#be123c" }}>
                  Nội dung HR nên trao đổi thêm với ứng viên:
                </span>
                <ul className="jev-conflict-list">
                  {recommendation.conflicts.map((item, i) => (
                    <li key={i}>
                      <strong>{item.label}:</strong> {item.requirement}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {recommendation.uncertain.length > 0 && (
              <p style={{ fontSize: 11, color: "#b45309", margin: 0 }}>
                {recommendation.uncertain.length} tiêu chí cần hỏi thêm để hiểu rõ kinh
                nghiệm và kỹ năng của ứng viên.
              </p>
            )}
          </div>
        </div>

        {/* Disclaimer */}
        <div className="jev-disclaimer-row">
          <Info size={13} />
          <span>
            Nhận xét AI chỉ để tham khảo. HR xem xét và xác nhận kết luận cuối cùng.
          </span>
        </div>
      </div>

      {/* 2. EVIDENCE CRITERIA BREAKDOWN */}
      {review && review.items && review.items.length > 0 && (
        <section className="jev-criteria-section">
          {review.items.some((item: any) => !item.commentVersion) && (
            <p className="notice">
              Hồ sơ đang dùng nhận xét theo mẫu cũ. Chạy lại nhận xét AI để đọc nội dung
              CV và giải thích cụ thể từng yêu cầu công việc.
            </p>
          )}
          <div className="jev-sec-header">
            <h4>
              <Scale size={15} className="text-primary" />
              <span>
                Nhận xét theo yêu cầu công việc ({review.items.length} tiêu chí)
              </span>
            </h4>
            <div className="jev-legend-row">
              <span className="legend-chip green">
                <CheckCircle2 size={12} /> Có điểm phù hợp
              </span>
              <span className="legend-chip amber">
                <HelpCircle size={12} /> Chưa rõ thông tin
              </span>
              <span className="legend-chip red">
                <XCircle size={12} /> Cần trao đổi thêm
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {review.items.map((item: any, i: number) => {
              const fitPercent =
                typeof item.fitPercent === "number" ? item.fitPercent : null;

              return (
                <div key={i} className="jev-criterion-card">
                  {/* Header Row */}
                  <div className="crit-header-row">
                    <span className="crit-title">
                      {i + 1}. {item.label || "Tiêu chí nghề nghiệp"}
                    </span>

                    <div className="crit-badges-row">
                      <span
                        className={`crit-status-pill ${
                          item.choice === "documented"
                            ? "documented"
                            : item.choice === "conflicting"
                              ? "conflicting"
                              : "uncertain"
                        }`}
                      >
                        {item.choice === "documented" ? (
                          <>
                            <CheckCircle2 size={12} /> Có điểm phù hợp
                          </>
                        ) : item.choice === "conflicting" ? (
                          <>
                            <XCircle size={12} /> Cần trao đổi thêm
                          </>
                        ) : (
                          <>
                            <HelpCircle size={12} /> Chưa đủ thông tin
                          </>
                        )}
                      </span>

                      {fitPercent !== null && (
                        <span className="crit-fit-badge">{fitPercent}% phù hợp</span>
                      )}
                    </div>
                  </div>

                  {/* Meter Bar */}
                  {fitPercent !== null && (
                    <div className="crit-bar-track">
                      <div
                        className="crit-bar-fill"
                        style={{
                          width: `${fitPercent}%`,
                          backgroundColor:
                            fitPercent >= 75
                              ? "#10b981"
                              : fitPercent >= 50
                                ? "#f59e0b"
                                : "#ef4444",
                        }}
                      />
                    </div>
                  )}

                  {/* 2-column Grid: Requirement & Comment */}
                  <div className="crit-content-grid">
                    <div className="crit-content-box requirement">
                      <span className="crit-box-label">
                        <FileText size={11} />
                        Yêu cầu từ JD/JS:
                      </span>
                      <p className="crit-box-text">{item.requirement || "—"}</p>
                    </div>

                    <div className="crit-content-box comment">
                      <span className="crit-box-label">
                        <Sparkles size={11} />
                        Nhận xét AI:
                      </span>
                      <p className="crit-box-text" style={{ whiteSpace: "pre-line" }}>
                        {reviewComment(item).replace(
                          /([.!?])\s+(?=[\p{Lu}\d])/gu,
                          "$1\n",
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. HR VERIFICATION & SIGN-OFF WORKFLOW */}
      <section className="jev-hr-section">
        {/* Previously Recorded HR Screening Decision */}
        {record.data.screeningDecision && (
          <div
            className={`hr-verification-stamp ${
              record.data.screeningDecision.decision === "reject"
                ? "reject"
                : record.data.screeningDecision.decision === "continue"
                  ? "continue"
                  : "needs_review"
            }`}
          >
            <div className="stamp-header">
              <UserCheck
                size={18}
                className={
                  record.data.screeningDecision.decision === "reject"
                    ? "text-rose"
                    : record.data.screeningDecision.decision === "continue"
                      ? "text-emerald"
                      : "text-amber"
                }
              />
              <span className="stamp-title">
                Kết quả HR đã xác nhận:{" "}
                {record.data.screeningDecision.decision === "reject"
                  ? "Không phù hợp - Vòng CV (Đã xác nhận loại)"
                  : record.data.screeningDecision.decision === "continue"
                    ? "Tiếp tục — Chuyển sang phỏng vấn"
                    : "Chờ lên lịch phỏng vấn (HR đang cân nhắc)"}
              </span>
            </div>

            <p className="stamp-notes">"{record.data.screeningDecision.reason}"</p>

            <span className="stamp-meta">
              Xác nhận bởi: <strong>{record.data.screeningDecision.by}</strong> •{" "}
              {new Date(record.data.screeningDecision.at).toLocaleString("vi-VN")}
            </span>
          </div>
        )}

        {/* HR Verification Decision Form when status is 'Chờ sàng lọc' */}
        {canReview && record.status === "Chờ sàng lọc" && (
          <form
            className="hr-decision-form-card"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy || !currentReview || !reviewed) return;
              setBusy(true);
              setError("");
              try {
                const updated = await api<RecordItem>(
                  `/candidates/${record.id}/screening-decision`,
                  {
                    method: "POST",
                    body: JSON.stringify({
                      version: record.version,
                      decision,
                      reason: decisionReason,
                      reviewed,
                    }),
                  },
                );
                onUpdated(updated);
                setReviewed(false);
              } catch (err) {
                setError((err as Error).message);
                setReviewed(false);
                if (err instanceof ApiError && err.status === 409)
                  await refreshJds.current?.refresh();
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="hr-form-title-group">
              <h4>
                <UserCheck size={16} className="text-primary" />
                <span>HR xác nhận kết luận</span>
              </h4>
              <p>Tham khảo nhận xét AI, sau đó chọn và xác nhận kết luận của HR.</p>
            </div>

            {/* 3 Interactive Decision Option Cards */}
            <div className="decision-cards-grid">
              <button
                type="button"
                className={`decision-option-card ${
                  decision === "continue" ? "selected continue" : ""
                }`}
                onClick={() => {
                  setDecision("continue");
                  setReviewed(false);
                }}
              >
                <div className="opt-card-header">
                  <CheckCircle2 size={16} />
                  <span>Tiếp tục phỏng vấn</span>
                </div>
                <p className="opt-card-desc">
                  Hồ sơ đạt yêu cầu, chuyển trạng thái sang Vòng phỏng vấn.
                </p>
              </button>

              <button
                type="button"
                className={`decision-option-card ${
                  decision === "needs_review" ? "selected needs_review" : ""
                }`}
                onClick={() => {
                  setDecision("needs_review");
                  setReviewed(false);
                }}
              >
                <div className="opt-card-header">
                  <HelpCircle size={16} />
                  <span>Cần kiểm tra thêm</span>
                </div>
                <p className="opt-card-desc">
                  Giữ ở trạng thái Chờ sàng lọc để làm rõ thêm các tiêu chí.
                </p>
              </button>

              <button
                type="button"
                className={`decision-option-card ${
                  decision === "reject" ? "selected reject" : ""
                }`}
                onClick={() => {
                  setDecision("reject");
                  setReviewed(false);
                }}
              >
                <div className="opt-card-header">
                  <XCircle size={16} />
                  <span>Không phù hợp</span>
                </div>
                <p className="opt-card-desc">
                  HR đánh giá hồ sơ chưa phù hợp với yêu cầu vị trí.
                </p>
              </button>
            </div>

            {/* Decision Reason Textarea */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#334155",
                  marginBottom: 6,
                }}
              >
                Nhận xét của HR:{" "}
                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 400 }}>
                  (tối thiểu 10 ký tự)
                </span>
              </label>
              <textarea
                required
                minLength={10}
                maxLength={3000}
                rows={3}
                className="decision-textarea"
                placeholder="Ghi nhận điểm phù hợp, điểm cần trao đổi thêm và lý do HR chọn kết luận này..."
                value={decisionReason}
                disabled={busy || !currentReview}
                onChange={(event) => {
                  setDecisionReason(event.target.value);
                  setReviewed(false);
                }}
              />
            </div>

            {/* Confirmation Checkbox */}
            <label className="hr-checkbox-label">
              <input
                type="checkbox"
                required
                checked={reviewed}
                disabled={busy || !currentReview}
                onChange={(event) => setReviewed(event.target.checked)}
              />
              <span>Tôi đã xem CV và nhận xét AI, đồng ý với kết luận HR đã chọn.</span>
            </label>

            <button
              type="submit"
              className="btn-submit-decision"
              disabled={
                busy || !currentReview || !reviewed || decisionReason.trim().length < 10
              }
            >
              <Check size={14} />
              <span>
                {busy ? "Đang lưu quyết định..." : "Xác nhận quyết định của HR"}
              </span>
            </button>
          </form>
        )}
      </section>

      {/* 4. AI PIPELINE QUEUE & RETRY LOGS ACCORDION */}
      {record.data.automaticAiReview && canReview && (
        <details
          className="jev-accordion"
          open={record.data.automaticAiReview.status !== "completed"}
        >
          <summary>
            <Clock size={14} />
            <span>
              Nhật ký hàng đợi xử lý AI (Lượt:{" "}
              {record.data.automaticAiReview.attempts || 0}/5 • Trạng thái:{" "}
              {aiStatusLabels[record.data.automaticAiReview.status] ||
                record.data.automaticAiReview.status}
              )
            </span>
          </summary>

          <div className="jev-accordion-body">
            {record.data.automaticAiReview.reason && (
              <p style={{ fontSize: 12, color: "#be123c", margin: 0 }}>
                Lý do gần nhất:{" "}
                <strong>{aiErrorLabel(record.data.automaticAiReview.reason)}</strong>{" "}
                <code>({record.data.automaticAiReview.reason})</code>
              </p>
            )}

            {record.data.automaticAiReview.logs?.length ? (
              <div style={{ overflowX: "auto" }}>
                <table className="logs-mini-table">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Lượt</th>
                      <th>Giai đoạn</th>
                      <th>Trạng thái / Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...record.data.automaticAiReview.logs]
                      .reverse()
                      .map((log: any, index: number) => (
                        <tr key={index}>
                          <td>{new Date(log.at).toLocaleString("vi-VN")}</td>
                          <td>#{log.attempt}</td>
                          <td>
                            <strong>{aiStageLabels[log.stage] || log.stage}</strong>
                          </td>
                          <td>
                            <span>{aiStatusLabels[log.status] || log.status}</span>
                            {log.reason && (
                              <div style={{ fontSize: 11, color: "#64748b" }}>
                                {aiErrorLabel(log.reason, log.status === "retry_wait")}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                Hồ sơ chưa có nhật ký chi tiết từng lượt.
              </p>
            )}
          </div>
        </details>
      )}

      {/* 5. MANUAL JEV RE-EVALUATION ACCORDION */}
      {canReview && (
        <details className="jev-accordion">
          <summary>
            <Sparkles size={14} />
            <span>Nhận xét với JD khác hoặc nội dung CV bổ sung</span>
          </summary>

          <div className="jev-accordion-body">
            <form
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || !jdReady || !consent || !criteriaValid) return;
                const controller = new AbortController();
                submission.current = controller;
                setBusy(true);
                setError("");
                try {
                  const updated = await api<RecordItem>(
                    `/candidates/${record.id}/ai-review`,
                    {
                      method: "POST",
                      signal: controller.signal,
                      body: JSON.stringify({
                        version: record.version,
                        mode: "structured",
                        jdId,
                        jdVersion: selectedJd?.version,
                        evidence,
                        requirements: criteria.map((c) => c.requirement),
                        consent,
                      }),
                    },
                  );
                  if (controller.signal.aborted) return;
                  onUpdated(updated);
                  setEvidence("");
                  setConsentRevision("");
                } catch (err) {
                  if (controller.signal.aborted) return;
                  setError((err as Error).message);
                  setConsentRevision("");
                  if (
                    err instanceof ApiError &&
                    (err.status === 409 || err.status === 400)
                  )
                    await refreshJds.current?.refresh();
                } finally {
                  if (!controller.signal.aborted) setBusy(false);
                }
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                  Chọn bản mô tả công việc (JD/JS):
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    required
                    disabled={busy || jdLoading}
                    value={jdId}
                    className="sidebar-status-select"
                    style={{ flex: 1, padding: "6px 10px" }}
                    onChange={(e) => {
                      setJdId(e.target.value);
                      setConsentRevision("");
                    }}
                  >
                    <option value="">Chọn JD cùng vị trí</option>
                    {jds.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} · {r.data.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy || jdLoading}
                    onClick={() => {
                      setConsentRevision("");
                      void refreshJds.current?.refresh(true);
                    }}
                  >
                    {jdLoading ? "Đang tải..." : "Tải lại JD"}
                  </button>
                </div>
              </div>

              {/* Criteria list from JD */}
              {criteria.length > 0 && (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 8,
                    padding: 10,
                    fontSize: 11,
                  }}
                >
                  <strong style={{ color: "#334155", display: "block", marginBottom: 4 }}>
                    Tiêu chí nghề nghiệp chuẩn từ JD:
                  </strong>
                  {criteria.map((c) => (
                    <div key={c.id} style={{ marginBottom: 4 }}>
                      <strong>{c.label}:</strong> {c.requirement}
                    </div>
                  ))}
                </div>
              )}

              {/* Custom Evidence Textarea */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                  Nội dung CV để AI nhận xét:
                </label>
                <textarea
                  required
                  minLength={20}
                  maxLength={16000}
                  rows={4}
                  className="decision-textarea"
                  value={evidence}
                  disabled={busy}
                  onChange={(e) => setEvidence(e.target.value)}
                  placeholder="Nhập trích đoạn năng lực từ CV..."
                />
                <FieldHelp
                  field={{
                    type: "textarea",
                    label: "Nội dung CV để AI nhận xét",
                  }}
                />
              </div>

              <label className="hr-checkbox-label">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  disabled={busy || !jdReady}
                  onChange={(e) => setConsentRevision(e.target.checked ? revision : "")}
                />
                <span>
                  Tôi có quyền gửi nội dung CV đến TypeSafe và Gemini để nhận xét theo JD.
                  Lời gọi có thể tính phí.
                </span>
              </label>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "fit-content" }}
                disabled={!configured || !consent || busy || !criteriaValid || !jdReady}
              >
                {busy ? "Đang đối chiếu..." : "Đối chiếu bằng Jev"}
              </button>
            </form>
          </div>
        </details>
      )}

      {/* Global Error Banner */}
      {error && (
        <div
          role="alert"
          style={{
            background: "#fff1f2",
            border: "1px solid #fecdd3",
            color: "#be123c",
            borderRadius: 8,
            padding: "10px 14px",
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
