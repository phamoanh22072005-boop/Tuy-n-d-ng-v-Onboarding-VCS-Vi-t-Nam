import { useState, useMemo } from "react";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  RotateCw,
  Eye,
  Download,
  Search,
  Bot,
  FileQuestion,
} from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { Avatar } from "../../../components/ui/Avatar";
import { Badge } from "../../../components/ui/Badge";
import { getAiReviewStatus, getCandidateAiFitAverage } from "../lib/candidate-helpers";
import { reviewComment } from "../../ai/review-comment";

export function CandidatesAiRadar({
  candidates,
  onViewCandidate,
}: {
  candidates: RecordItem[];
  onViewCandidate: (candidate: RecordItem) => void;
}) {
  const [filterChoice, setFilterChoice] = useState<string>("all");
  const [localSearch, setLocalSearch] = useState<string>("");

  const candidatesWithAi = useMemo(
    () =>
      candidates.map((c) => ({
        candidate: c,
        ai: getAiReviewStatus(c),
        fitAverage: getCandidateAiFitAverage(c),
      })),
    [candidates],
  );

  const documentedList = candidatesWithAi.filter((x) => x.ai.status === "documented");
  const needsReviewList = candidatesWithAi.filter((x) => x.ai.status === "needs_review");
  const rejectionList = candidatesWithAi.filter(
    (x) => x.ai.status === "propose_rejection",
  );
  const processingList = candidatesWithAi.filter((x) => x.ai.status === "processing");
  const unreviewedList = candidatesWithAi.filter(
    (x) =>
      !["documented", "needs_review", "propose_rejection", "processing"].includes(
        x.ai.status,
      ),
  );

  const totalAnalyzed =
    documentedList.length +
    needsReviewList.length +
    rejectionList.length +
    processingList.length;

  const coveragePercentTotal = candidates.length
    ? Math.round((totalAnalyzed / candidates.length) * 100)
    : 0;

  const filtered = candidatesWithAi.filter(({ candidate, ai }) => {
    // Status filter
    if (filterChoice === "documented" && ai.status !== "documented") return false;
    if (filterChoice === "needs_review" && ai.status !== "needs_review") return false;
    if (filterChoice === "propose_rejection" && ai.status !== "propose_rejection")
      return false;
    if (filterChoice === "processing" && ai.status !== "processing") return false;
    if (
      filterChoice === "unreviewed" &&
      ["documented", "needs_review", "propose_rejection", "processing"].includes(
        ai.status,
      )
    )
      return false;

    // Search filter
    if (localSearch.trim()) {
      const q = localSearch.toLowerCase().trim();
      const matchName = String(candidate.data.name || "")
        .toLowerCase()
        .includes(q);
      const matchCode = String(candidate.code || "")
        .toLowerCase()
        .includes(q);
      const matchPos = String(candidate.data.position || "")
        .toLowerCase()
        .includes(q);
      return matchName || matchCode || matchPos;
    }

    return true;
  });

  return (
    <div className="ai-radar-dashboard">
      {/* Overview Hero Card */}
      <div className="ai-radar-hero">
        <div className="ai-hero-header">
          <div className="ai-icon-pulse">
            <Sparkles size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div
              style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}
            >
              <h3>Trung tâm Sàng lọc Tự động — Jev AI & Gemini 2.5 Pro</h3>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#6d28d9",
                  background: "#ffffff",
                  padding: "2px 8px",
                  borderRadius: 6,
                  border: "1px solid #ddd6fe",
                }}
              >
                Bao phủ {coveragePercentTotal}% ({totalAnalyzed}/{candidates.length} hồ
                sơ)
              </span>
            </div>
            <p>
              Nhận xét CV theo yêu cầu công việc, gợi ý điểm cần trao đổi thêm để HR tham
              khảo và xác nhận.
            </p>
          </div>
        </div>

        {/* 5 Status summary filter tiles */}
        <div className="ai-status-summary-grid">
          {/* 1. Needs Review */}
          <button
            type="button"
            className={`ai-stat-tile ${filterChoice === "needs_review" ? "active" : ""}`}
            onClick={() =>
              setFilterChoice(filterChoice === "needs_review" ? "all" : "needs_review")
            }
          >
            <div className="tile-icon-wrap amber">
              <HelpCircle size={16} />
            </div>
            <div className="tile-data">
              <span className="tile-num">{needsReviewList.length}</span>
              <span className="tile-label">Cần HR xác minh</span>
            </div>
          </button>

          {/* 2. Documented */}
          <button
            type="button"
            className={`ai-stat-tile ${filterChoice === "documented" ? "active" : ""}`}
            onClick={() =>
              setFilterChoice(filterChoice === "documented" ? "all" : "documented")
            }
          >
            <div className="tile-icon-wrap green">
              <CheckCircle2 size={16} />
            </div>
            <div className="tile-data">
              <span className="tile-num">{documentedList.length}</span>
              <span className="tile-label">Có điểm phù hợp</span>
            </div>
          </button>

          {/* 3. Rejection / Conflicts */}
          <button
            type="button"
            className={`ai-stat-tile ${filterChoice === "propose_rejection" ? "active" : ""}`}
            onClick={() =>
              setFilterChoice(
                filterChoice === "propose_rejection" ? "all" : "propose_rejection",
              )
            }
          >
            <div className="tile-icon-wrap red">
              <AlertTriangle size={16} />
            </div>
            <div className="tile-data">
              <span className="tile-num">{rejectionList.length}</span>
              <span className="tile-label">Cần trao đổi thêm</span>
            </div>
          </button>

          {/* 4. Processing */}
          <button
            type="button"
            className={`ai-stat-tile ${filterChoice === "processing" ? "active" : ""}`}
            onClick={() =>
              setFilterChoice(filterChoice === "processing" ? "all" : "processing")
            }
          >
            <div className="tile-icon-wrap blue">
              <RotateCw size={16} className={processingList.length ? "spin-slow" : ""} />
            </div>
            <div className="tile-data">
              <span className="tile-num">{processingList.length}</span>
              <span className="tile-label">Đang phân tích</span>
            </div>
          </button>

          {/* 5. Unreviewed */}
          <button
            type="button"
            className={`ai-stat-tile ${filterChoice === "unreviewed" ? "active" : ""}`}
            onClick={() =>
              setFilterChoice(filterChoice === "unreviewed" ? "all" : "unreviewed")
            }
          >
            <div className="tile-icon-wrap gray">
              <FileQuestion size={16} />
            </div>
            <div className="tile-data">
              <span className="tile-num">{unreviewedList.length}</span>
              <span className="tile-label">Chưa quét AI</span>
            </div>
          </button>
        </div>
      </div>

      {/* Filter and Cards List */}
      <div className="ai-candidates-list-wrap">
        <div className="ai-list-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h4>Danh sách hồ sơ theo kết quả AI ({filtered.length} ứng viên)</h4>
            {filterChoice !== "all" && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setFilterChoice("all")}
              >
                Hiện tất cả kết quả
              </button>
            )}
          </div>

          {/* Local quick search input */}
          <div style={{ position: "relative", width: 260 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#94a3b8",
              }}
            />
            <input
              type="text"
              placeholder="Tìm theo tên, mã UV, vị trí..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              style={{
                width: "100%",
                paddingLeft: 30,
                paddingRight: 10,
                paddingTop: 6,
                paddingBottom: 6,
                fontSize: 12,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                outline: "none",
              }}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div
            style={{
              padding: 40,
              textAlign: "center",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              color: "#64748b",
            }}
          >
            <Bot size={36} style={{ color: "#cbd5e1", margin: "0 auto 8px auto" }} />
            <p style={{ margin: 0, fontWeight: 600 }}>
              Không tìm thấy hồ sơ nào khớp với bộ lọc AI này.
            </p>
          </div>
        ) : (
          <div className="ai-candidate-grid">
            {filtered.map(({ candidate: c, ai, fitAverage }) => {
              const hasAnalysis = [
                "documented",
                "needs_review",
                "propose_rejection",
              ].includes(ai.status);

              return (
                <div key={c.id} className="ai-candidate-card">
                  {/* Card Top */}
                  <div className="card-top">
                    <div className="user-meta">
                      <Avatar name={c.data.name || "VCS"} />
                      <div>
                        <button
                          type="button"
                          className="candidate-name"
                          onClick={() => onViewCandidate(c)}
                        >
                          {c.data.name || c.code}
                        </button>
                        <div className="code-pos">
                          <span>{c.code}</span>
                          <span>•</span>
                          <span>{c.data.position || "Chưa chọn vị trí"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="ai-badge-top">
                      {ai.status === "documented" ? (
                        <span className="ai-tag green">
                          <CheckCircle2 size={12} />
                          {fitAverage === null
                            ? "Có điểm phù hợp"
                            : `Khớp JD ${fitAverage}%`}
                        </span>
                      ) : ai.status === "needs_review" ? (
                        <span className="ai-tag amber">
                          <HelpCircle size={12} />
                          Cần xác minh
                        </span>
                      ) : ai.status === "propose_rejection" ? (
                        <span className="ai-tag red">
                          <AlertTriangle size={12} />
                          Cần HR xem xét
                        </span>
                      ) : ai.status === "processing" ? (
                        <span className="ai-tag blue">
                          <RotateCw size={12} className="spin-slow" />
                          Đang phân tích
                        </span>
                      ) : (
                        <span className="ai-tag gray">Chưa phân tích</span>
                      )}
                    </div>
                  </div>

                  {/* Total fit score divided by the full criterion count. */}
                  {hasAnalysis && (
                    <div className="ai-coverage-bar-group">
                      <div className="label-row">
                        <span>Mức phù hợp với công việc:</span>
                        <strong>
                          {fitAverage === null ? "Chưa có điểm" : `${fitAverage}%`}
                        </strong>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${fitAverage ?? 0}%`,
                            backgroundColor:
                              (fitAverage ?? 0) >= 70
                                ? "#10b981"
                                : (fitAverage ?? 0) >= 40
                                  ? "#f59e0b"
                                  : "#ef4444",
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Show all AI comments directly on the AI page. */}
                  {ai.items && ai.items.length > 0 ? (
                    <div className="ai-criteria-list">
                      <strong className="ai-comments-title">Nhận xét AI</strong>
                      {ai.items.map((item: any, idx: number) => (
                        <div key={idx} className="ai-criterion-review">
                          <div className="criteria-item">
                            <span className="criteria-label">{item.label}:</span>
                            <span
                              className={`criteria-choice ${
                                item.choice === "documented"
                                  ? "green"
                                  : item.choice === "conflicting"
                                    ? "red"
                                    : "amber"
                              }`}
                            >
                              {item.choice === "documented"
                                ? "Có điểm phù hợp"
                                : item.choice === "conflicting"
                                  ? "Cần trao đổi thêm"
                                  : "Chưa rõ thông tin"}
                            </span>
                          </div>
                          {item.requirement && (
                            <p className="ai-criterion-requirement">
                              <strong>Yêu cầu:</strong> {item.requirement}
                            </p>
                          )}
                          <p className="ai-criterion-comment">{reviewComment(item)}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#94a3b8",
                        fontStyle: "italic",
                        padding: "4px 0",
                      }}
                    >
                      {hasAnalysis
                        ? "Đã lưu kết quả đối chiếu tổng quan."
                        : "Chưa quét dữ liệu CV qua mô hình đối chiếu Jev AI."}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="card-footer">
                    <Badge status={c.status} />

                    <div className="actions">
                      {c.data.cvFile && (
                        <a
                          href={`/api/files/${c.data.cvFile}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm"
                          title="Tải CV ứng viên"
                        >
                          <Download size={13} />
                          <span>CV</span>
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm primary"
                        onClick={() => onViewCandidate(c)}
                      >
                        <Eye size={13} />
                        <span>HR xem và xác nhận</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
