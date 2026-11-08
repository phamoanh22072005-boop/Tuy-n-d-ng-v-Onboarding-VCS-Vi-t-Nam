import { candidateStatusOptions } from "../../../shared/policies/candidate-workflow";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { useState } from "react";
import {
  ArrowUpDown,
  Eye,
  Pencil,
  Trash2,
  Download,
  Mail,
  Phone,
  Sparkles,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { Avatar } from "../../../components/ui/Avatar";
import { Badge } from "../../../components/ui/Badge";
import { Fit } from "../../../components/FitScore";
import { Empty } from "../../../components/ui/Empty";
import { getCandidateSkills, getAiReviewStatus } from "../lib/candidate-helpers";
import type { SortField, SortOrder } from "../types";

export function CandidatesTable({
  candidates,
  sortField,
  sortOrder: _sortOrder,
  onSort,
  onViewCandidate,
  onEditCandidate,
  onDeleteCandidate,
  onUpdateStatus,
  canEdit,
  canDelete,
}: {
  candidates: RecordItem[];
  sortField: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
  onViewCandidate: (candidate: RecordItem) => void;
  onEditCandidate: (candidate: RecordItem) => void;
  onDeleteCandidate: (candidate: RecordItem) => void;
  onUpdateStatus: (candidate: RecordItem, newStatus: string) => Promise<void>;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(candidates.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const pagedCandidates = candidates.slice((page - 1) * pageSize, page * pageSize);

  const allSelected =
    pagedCandidates.length > 0 &&
    pagedCandidates.every((c) => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !pagedCandidates.some((c) => c.id === id)),
      );
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...pagedCandidates.map((c) => c.id)])),
      );
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  if (!candidates.length) {
    return (
      <Empty
        message="Không có ứng viên nào khớp với bộ lọc"
        hint="Thử thay đổi hoặc xóa bớt tiêu chí tìm kiếm để xem thêm hồ sơ."
      />
    );
  }

  return (
    <div className="candidates-table-shell">
      {/* Batch toolbar if any row selected */}
      {selectedIds.length > 0 && (
        <div className="batch-action-bar">
          <div className="batch-info">
            <span>
              Đã chọn <strong>{selectedIds.length}</strong> ứng viên
            </span>
          </div>
          <div className="batch-actions">
            <button className="btn btn-sm" onClick={() => setSelectedIds([])}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Table container with horizontal scroll */}
      <div className="table-responsive-wrapper">
        <table className="modern-candidate-table">
          <thead>
            <tr>
              <th className="th-checkbox">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  aria-label="Chọn tất cả ứng viên trang này"
                />
              </th>

              {/* Candidate Info */}
              <th className="th-candidate">
                <button
                  type="button"
                  className="th-sortable"
                  onClick={() => onSort("name")}
                >
                  <span>Ứng viên</span>
                  <ArrowUpDown
                    size={13}
                    className={sortField === "name" ? "active-sort" : ""}
                  />
                </button>
              </th>

              {/* Position & Dept */}
              <th className="th-position">
                <span>Vị trí ứng tuyển</span>
              </th>

              {/* Skills */}
              <th className="th-skills">
                <span>Kỹ năng nổi bật</span>
              </th>

              {/* Contact & Source */}
              <th className="th-contact">
                <span>Thông tin liên hệ & Nguồn</span>
              </th>

              {/* AI Review */}
              <th className="th-ai">
                <span>Sàng lọc Jev AI</span>
              </th>

              {/* Fit score */}
              <th className="th-fit">
                <button
                  type="button"
                  className="th-sortable"
                  onClick={() => onSort("fit")}
                >
                  <span>Độ phù hợp</span>
                  <ArrowUpDown
                    size={13}
                    className={sortField === "fit" ? "active-sort" : ""}
                  />
                </button>
              </th>

              {/* Status */}
              <th className="th-status">
                <span>Trạng thái</span>
              </th>

              {/* Actions */}
              <th className="th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {pagedCandidates.map((c) => {
              const skills = getCandidateSkills(c);
              const ai = getAiReviewStatus(c);
              const reviewItems = c.data.aiReview?.items || [];
              const scoredItems = reviewItems.filter(
                (item: any) =>
                  !!item.fitRubric &&
                  typeof item.fitPercent === "number" &&
                  Number.isFinite(item.fitPercent) &&
                  item.fitPercent >= 0 &&
                  item.fitPercent <= 100,
              );
              const averageFit = scoredItems.length
                ? Math.round(scoredItems.reduce((sum: number, item: any) => sum + item.fitPercent, 0) / scoredItems.length)
                : null;
              const isSelected = selectedIds.includes(c.id);

              return (
                <tr
                  key={c.id}
                  className={`candidate-table-row ${c.duplicate ? "is-duplicate-row" : ""} ${
                    isSelected ? "is-row-selected" : ""
                  }`}
                >
                  {/* Checkbox */}
                  <td className="td-checkbox">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(c.id)}
                      aria-label={`Chọn ứng viên ${c.data.name || c.code}`}
                    />
                  </td>

                  {/* Candidate Name & Code */}
                  <td className="td-candidate">
                    <div className="candidate-profile-cell">
                      <Avatar name={c.data.name || "VCS"} />
                      <div className="profile-details">
                        <button
                          type="button"
                          className="candidate-name-btn"
                          onClick={() => onViewCandidate(c)}
                          title="Xem chi tiết hồ sơ"
                        >
                          {c.data.name || c.code}
                        </button>
                        <div className="candidate-code-meta">
                          <span className="candidate-code-pill">{c.code}</span>
                          {c.duplicate && (
                            <span
                              className="duplicate-alert-tag"
                              title="Hệ thống phát hiện trùng thông tin hồ sơ"
                            >
                              <AlertTriangle size={11} />
                              Trùng hồ sơ
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Position & Department */}
                  <td className="td-position">
                    <div className="position-cell-content">
                      <span className="position-title-badge">
                        {c.data.position || "Chưa xác định vị trí"}
                      </span>
                      {c.data.department && (
                        <span className="department-name-sub">{c.data.department}</span>
                      )}
                    </div>
                  </td>

                  {/* Skills tags */}
                  <td className="td-skills">
                    <div className="skills-chip-container">
                      {skills.length ? (
                        <>
                          {skills.slice(0, 3).map((skill) => (
                            <span key={skill} className="skill-chip-small" title={skill}>
                              {skill}
                            </span>
                          ))}
                          {skills.length > 3 && (
                            <span
                              className="skill-chip-more"
                              title={skills.slice(3).join(", ")}
                            >
                              +{skills.length - 3}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-empty">—</span>
                      )}
                    </div>
                  </td>

                  {/* Contact Info */}
                  <td className="td-contact">
                    <div className="contact-cell-content">
                      {c.data.email && (
                        <div className="contact-line">
                          <Mail size={12} className="contact-icon" />
                          <a
                            href={`mailto:${c.data.email}`}
                            className="contact-link"
                            title={c.data.email}
                          >
                            {c.data.email}
                          </a>
                        </div>
                      )}
                      {c.data.phone && (
                        <div className="contact-line">
                          <Phone size={12} className="contact-icon" />
                          <a href={`tel:${c.data.phone}`} className="contact-link">
                            {c.data.phone}
                          </a>
                        </div>
                      )}
                      <div className="source-meta-tag">
                        <span>
                          Nguồn: <strong>{c.data.source || "Khác"}</strong>
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* AI Review Status */}
                  <td className="td-ai">
                    {c.data.aiReview && (
                      <div
                        title={`Trung bình cộng ${scoredItems.length}/${reviewItems.length} tiêu chí có điểm; không tính tiêu chí chưa đủ thông tin, không phải xác suất tuyển dụng.`}
                      >
                        <strong>
                          {averageFit === null
                            ? "Phù hợp trung bình: Chưa đủ dữ liệu"
                            : `Phù hợp trung bình: ${averageFit}%`}
                        </strong>
                        <small style={{ display: "block" }}>
                          {scoredItems.length}/{reviewItems.length} tiêu chí có điểm
                        </small>
                      </div>
                    )}
                    <div className="ai-status-pill-cell">
                      {ai.status === "documented" ? (
                        <span
                          className="ai-pill documented"
                          title="AI ghi nhận đầy đủ bằng chứng trong CV"
                        >
                          <Sparkles size={13} />
                          {ai.label} ({ai.coverage}%)
                        </span>
                      ) : ai.status === "needs_review" ? (
                        <span
                          className="ai-pill needs-review"
                          title="Cần HR kiểm tra thêm bằng chứng"
                        >
                          <Sparkles size={13} />
                          {ai.label}
                        </span>
                      ) : ai.status === "propose_rejection" ? (
                        <span
                          className="ai-pill propose-rejection"
                          title="AI phát hiện mâu thuẫn tiêu chí tuyển dụng"
                        >
                          <AlertTriangle size={13} />
                          {ai.label}
                        </span>
                      ) : ai.status === "processing" ? (
                        <span
                          className="ai-pill processing"
                          title="AI đang tự động đọc và đối chiếu"
                        >
                          <span className="ai-pulse-dot" />
                          Đang phân tích CV…
                        </span>
                      ) : (
                        <span className="ai-pill none">Chưa phân tích</span>
                      )}
                    </div>
                  </td>

                  {/* Fit Score */}
                  <td className="td-fit">
                    <div className="fit-cell-wrap">
                      <Fit value={c.data.fit} />
                    </div>
                  </td>

                  {/* Status Badge + Inline quick select */}
                  <td className="td-status">
                    <div className="status-cell-wrap">
                      <Badge status={c.status} />
                      {canEdit && (
                        <div style={{ minWidth: 130 }}>
                          <CustomSelect
                            className="inline-status-custom-select"
                            value={c.status}
                            ariaLabel={`Chuyển trạng thái cho ${c.code}`}
                            onChange={(val) => onUpdateStatus(c, val)}
                            options={candidateStatusOptions(c.status).map((s) => ({
                              value: s,
                              label: s,
                            }))}
                          />
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="td-actions">
                    <div className="row-action-buttons">
                      <button
                        type="button"
                        className="icon-action-btn view-btn"
                        onClick={() => onViewCandidate(c)}
                        title="Xem chi tiết hồ sơ"
                        aria-label={`Xem chi tiết hồ sơ ${c.code}`}
                      >
                        <Eye size={15} />
                      </button>

                      {c.data.cvFile && (
                        <a
                          href={`/api/files/${c.data.cvFile}`}
                          target="_blank"
                          rel="noreferrer"
                          className="icon-action-btn download-btn"
                          title="Tải CV ứng viên"
                          aria-label={`Tải CV của ${c.code}`}
                        >
                          <Download size={15} />
                        </a>
                      )}

                      {canEdit && (
                        <button
                          type="button"
                          className="icon-action-btn edit-btn"
                          onClick={() => onEditCandidate(c)}
                          title="Chỉnh sửa thông tin"
                          aria-label={`Sửa hồ sơ ${c.code}`}
                        >
                          <Pencil size={15} />
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          className="icon-action-btn delete-btn"
                          onClick={() => onDeleteCandidate(c)}
                          title="Xóa hồ sơ"
                          aria-label={`Xóa hồ sơ ${c.code}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="table-pagination-footer">
        <div className="pagination-info">
          <span>
            Hiển thị <strong>{(page - 1) * pageSize + 1}</strong> –{" "}
            <strong>{Math.min(page * pageSize, candidates.length)}</strong> trên tổng số{" "}
            <strong>{candidates.length}</strong> ứng viên
          </span>
          <div className="page-size-selector">
            <span>Hiển thị mỗi trang:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              aria-label="Số dòng mỗi trang"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        <div className="pagination-pages">
          <button
            type="button"
            className="pagination-btn icon-page-btn"
            disabled={page === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Trang trước"
          >
            <ChevronLeft size={16} />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
            if (p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1)) {
              return (
                <button
                  key={p}
                  type="button"
                  className={`pagination-btn num-page-btn ${p === page ? "active" : ""}`}
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </button>
              );
            }
            if (p === page - 2 || p === page + 2) {
              return (
                <span key={p} className="pagination-ellipsis">
                  …
                </span>
              );
            }
            return null;
          })}

          <button
            type="button"
            className="pagination-btn icon-page-btn"
            disabled={page === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Trang kế tiếp"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
