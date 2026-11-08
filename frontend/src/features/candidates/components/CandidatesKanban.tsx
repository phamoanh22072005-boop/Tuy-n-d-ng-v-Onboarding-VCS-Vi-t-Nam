import { candidateStatusOptions } from "../../../shared/policies/candidate-workflow";
import { useState } from "react";
import { Sparkles, AlertTriangle, Eye, Pencil, Download } from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { Avatar } from "../../../components/ui/Avatar";
import { Badge } from "../../../components/ui/Badge";
import { Fit } from "../../../components/FitScore";
import {
  PIPELINE_STAGES,
  getCandidateSkills,
  getAiReviewStatus,
} from "../lib/candidate-helpers";

export function CandidatesKanban({
  candidates,
  onViewCandidate,
  onEditCandidate,
  onUpdateStatus,
  canEdit,
}: {
  candidates: RecordItem[];
  onViewCandidate: (candidate: RecordItem) => void;
  onEditCandidate: (candidate: RecordItem) => void;
  onUpdateStatus: (candidate: RecordItem, newStatus: string) => Promise<void>;
  canEdit: boolean;
}) {
  const [movingId, setMovingId] = useState<string | null>(null);

  const getCandidatesByStage = (stageStatuses: string[]) => {
    return candidates.filter((c) => stageStatuses.includes(c.status));
  };

  return (
    <div className="candidates-kanban-board">
      {PIPELINE_STAGES.map((stage) => {
        const stageCandidates = getCandidatesByStage(stage.statuses);

        return (
          <div key={stage.id} className="kanban-column">
            {/* Column Header */}
            <div className="kanban-column-header" style={{ borderTopColor: stage.color }}>
              <div className="column-title-row">
                <span className="column-title">{stage.title}</span>
                <span
                  className="column-count-badge"
                  style={{ backgroundColor: stage.accentBg, color: stage.color }}
                >
                  {stageCandidates.length}
                </span>
              </div>
              <p className="column-subtitle">{stage.subtitle}</p>
            </div>

            {/* Candidate Cards List */}
            <div className="kanban-cards-container">
              {stageCandidates.length === 0 ? (
                <div className="empty-kanban-stage">
                  <span>Chưa có ứng viên ở giai đoạn này</span>
                </div>
              ) : (
                stageCandidates.map((c) => {
                  const skills = getCandidateSkills(c);
                  const ai = getAiReviewStatus(c);
                  const isMoving = movingId === c.id;

                  return (
                    <div
                      key={c.id}
                      className={`kanban-candidate-card ${
                        c.duplicate ? "has-duplicate-alert" : ""
                      }`}
                    >
                      {/* Card Top: Avatar, Name, Code */}
                      <div className="card-top-row">
                        <div className="card-user-meta">
                          <Avatar name={c.data.name || "VCS"} />
                          <div className="name-and-code">
                            <button
                              type="button"
                              className="kanban-name-link"
                              onClick={() => onViewCandidate(c)}
                            >
                              {c.data.name || c.code}
                            </button>
                            <span className="kanban-code-tag">{c.code}</span>
                          </div>
                        </div>

                        {c.duplicate && (
                          <span
                            className="duplicate-indicator-dot"
                            title="Hồ sơ bị trùng lặp"
                          >
                            <AlertTriangle size={13} />
                          </span>
                        )}
                      </div>

                      {/* Position & Department */}
                      <div className="card-position-row">
                        <span className="kanban-position-pill">
                          {c.data.position || "Chưa chọn vị trí"}
                        </span>
                        {c.data.source && (
                          <span className="kanban-source-pill">{c.data.source}</span>
                        )}
                      </div>

                      {/* Skills Tags */}
                      {skills.length > 0 && (
                        <div className="kanban-skills-cloud">
                          {skills.slice(0, 3).map((skill) => (
                            <span key={skill} className="kanban-skill-badge">
                              {skill}
                            </span>
                          ))}
                          {skills.length > 3 && (
                            <span className="kanban-skill-more">
                              +{skills.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {/* AI & Fit Row */}
                      <div className="card-ai-fit-row">
                        <div className="kanban-fit-mini">
                          <Fit value={c.data.fit} />
                        </div>

                        {ai.status === "documented" ? (
                          <span
                            className="kanban-ai-tag success"
                            title="Khớp JD theo Jev AI"
                          >
                            <Sparkles size={11} />
                            Khớp JD {ai.coverage}%
                          </span>
                        ) : ai.status === "needs_review" ? (
                          <span
                            className="kanban-ai-tag warning"
                            title="Cần HR kiểm tra thêm"
                          >
                            <Sparkles size={11} />
                            Cần xác minh
                          </span>
                        ) : ai.status === "propose_rejection" ? (
                          <span
                            className="kanban-ai-tag danger"
                            title="Mâu thuẫn tiêu chí tuyển dụng"
                          >
                            <AlertTriangle size={11} />
                            Đề xuất loại
                          </span>
                        ) : ai.status === "processing" ? (
                          <span className="kanban-ai-tag processing">
                            <span className="pulse-dot" />
                            Đang xử lý
                          </span>
                        ) : null}
                      </div>

                      {/* Status & Quick Move Footer */}
                      <div className="card-actions-footer">
                        <div className="status-current-badge">
                          <Badge status={c.status} />
                        </div>

                        <div className="card-quick-buttons">
                          {c.data.cvFile && (
                            <a
                              href={`/api/files/${c.data.cvFile}`}
                              target="_blank"
                              rel="noreferrer"
                              className="kanban-btn-icon"
                              title="Tải CV ứng viên"
                            >
                              <Download size={13} />
                            </a>
                          )}

                          <button
                            type="button"
                            className="kanban-btn-icon"
                            onClick={() => onViewCandidate(c)}
                            title="Xem chi tiết"
                          >
                            <Eye size={13} />
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              className="kanban-btn-icon"
                              onClick={() => onEditCandidate(c)}
                              title="Sửa"
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Fast Stage Mover Dropdown */}
                      {canEdit && (
                        <div className="kanban-move-stage-bar">
                          <span className="move-label">Chuyển:</span>
                          <select
                            className="kanban-stage-select"
                            value={c.status}
                            disabled={isMoving}
                            onChange={async (e) => {
                              try {
                                setMovingId(c.id);
                                await onUpdateStatus(c, e.target.value);
                              } finally {
                                setMovingId(null);
                              }
                            }}
                          >
                            {candidateStatusOptions(c.status).map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
