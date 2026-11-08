import {
  Building2,
  Briefcase,
  Calendar,
  Eye,
  Pencil,
  Trash2,
  Download,
  Coins,
  Award,
  Users,
  Clock,
  UserCheck,
  FileText,
} from "lucide-react";
import type { Module, RecordItem } from "../../../shared/domain";
import { displayRecordStatus } from "../lib/display-status";
import { Badge } from "../../../components/ui/Badge";
import { date, money } from "../../../lib/format";
import { Avatar } from "../../../components/ui/Avatar";

interface ModuleCardsGridProps {
  config: Module;
  records: RecordItem[];
  onView: (record: RecordItem) => void;
  onHrReview?: (record: RecordItem) => void;
  onEdit: (record: RecordItem) => void;
  onDelete: (record: RecordItem) => void;
  canEdit: (record: RecordItem) => boolean;
  canDelete: (record: RecordItem) => boolean;
}

export function ModuleCardsGrid({
  config,
  records,
  onView,
  onHrReview,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
}: ModuleCardsGridProps) {
  return (
    <div className="module-cards-grid">
      {records.map((r) => {
        const d = r.data;
        const name = d.name || d.title || r.code;
        const dept = d.department;
        const pos = d.position || (d.positionIdsName ? d.positionIdsName : null);
        const deadline = d.endDate || d.deadline || d.neededDate;
        const scheduled = d.scheduledAt;
        const interviewer = d.interviewer;
        const owner = d.owner;
        const score = d.totalScore;
        const salary = d.salary || d.salaryMin;
        const quantity = d.quantity;

        return (
          <div key={r.id} className="module-record-card">
            <div className="card-top-bar">
              <div className="card-code-pill">
                <span className="code-text">{r.code}</span>
                {r.duplicate && <span className="duplicate-tag">Trùng</span>}
              </div>
              <Badge status={displayRecordStatus(r)} />
            </div>

            <div className="card-main-info">
              <div className="card-title-row">
                {["interviews", "evaluations", "offers"].includes(config.key) ? (
                  <Avatar name={d.name || "VCS"} />
                ) : (
                  <div className="card-module-icon">
                    <FileText size={17} />
                  </div>
                )}
                <button
                  type="button"
                  className="card-title-btn"
                  onClick={() => onView(r)}
                  title={name}
                >
                  {name}
                </button>
              </div>

              <div className="card-meta-list">
                {dept && (
                  <div className="card-meta-item">
                    <Building2 size={14} className="meta-icon" />
                    <span className="meta-val">{dept}</span>
                  </div>
                )}

                {pos && (
                  <div className="card-meta-item">
                    <Briefcase size={14} className="meta-icon" />
                    <span className="meta-val">{pos}</span>
                  </div>
                )}

                {scheduled && (
                  <div className="card-meta-item">
                    <Clock size={14} className="meta-icon" />
                    <span className="meta-val">{date(scheduled, true)}</span>
                  </div>
                )}

                {deadline && !scheduled && (
                  <div className="card-meta-item">
                    <Calendar size={14} className="meta-icon" />
                    <span className="meta-val">Hạn: {date(deadline)}</span>
                  </div>
                )}

                {interviewer && (
                  <div className="card-meta-item">
                    <UserCheck size={14} className="meta-icon" />
                    <span className="meta-val">Phỏng vấn: {interviewer}</span>
                  </div>
                )}

                {owner && (
                  <div className="card-meta-item">
                    <UserCheck size={14} className="meta-icon" />
                    <span className="meta-val">Phụ trách: {owner}</span>
                  </div>
                )}

                {score !== undefined && (
                  <div className="card-meta-item highlight-score">
                    <Award size={14} className="meta-icon" />
                    <span className="meta-val">Điểm: <b>{score} / 75</b></span>
                  </div>
                )}

                {salary !== undefined && salary > 0 && (
                  <div className="card-meta-item">
                    <Coins size={14} className="meta-icon" />
                    <span className="meta-val">{money(salary)}</span>
                  </div>
                )}

                {quantity !== undefined && (
                  <div className="card-meta-item">
                    <Users size={14} className="meta-icon" />
                    <span className="meta-val">Chỉ tiêu: <b>{quantity}</b></span>
                  </div>
                )}

                {d.fileId && (
                  <div className="card-meta-item">
                    <a
                      className="card-download-link"
                      href={`/api/files/${d.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Download size={13} /> File đính kèm
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="card-footer-actions">
              <button
                type="button"
                className="btn card-action-btn primary-outline"
                onClick={() => onView(r)}
              >
                <Eye size={14} />
                <span>Chi tiết</span>
              </button>

              <div className="card-extra-actions">
                {onHrReview && (
                  <button type="button" className="btn btn-sm primary hr-review-button" onClick={() => onHrReview(r)}>
                    Nhận xét và kết luận của HR
                  </button>
                )}
                {canEdit(r) && (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Sửa ${r.code}`}
                    title="Chỉnh sửa"
                    onClick={() => onEdit(r)}
                  >
                    <Pencil size={15} />
                  </button>
                )}
                {canDelete(r) && (
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Xóa ${r.code}`}
                    title="Xóa"
                    onClick={() => onDelete(r)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
