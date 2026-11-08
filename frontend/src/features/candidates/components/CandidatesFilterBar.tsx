import {
  Search,
  X,
  BriefcaseBusiness,
  Building2,
  Share2,
  Sparkles,
  BarChart2,
  RotateCcw,
  LayoutGrid,
  List,
  Target,
  Bot,
  RefreshCw,
} from "lucide-react";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { departments } from "../../../shared/domain";
import type { CandidateFilterState, ViewMode } from "../types";

export function CandidatesFilterBar({
  filters,
  onChange,
  onReset,
  viewMode,
  onViewChange,
  positions,
  sources,
  statuses,
  onRefresh,
  loading,
  totalResults,
}: {
  filters: CandidateFilterState;
  onChange: (update: Partial<CandidateFilterState>) => void;
  onReset: () => void;
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
  positions: string[];
  sources: string[];
  statuses: string[];
  onRefresh: () => void;
  loading: boolean;
  totalResults: number;
}) {
  const activeFilterCount = [
    filters.search,
    filters.status !== "all",
    filters.position !== "all",
    filters.department !== "all",
    filters.source !== "all",
    filters.fitScore !== "all",
    filters.aiStatus !== "all",
    filters.onlyDuplicates,
    filters.selectedSkills.length > 0,
  ].filter(Boolean).length;

  return (
    <div className="candidate-filter-container">
      {/* Top row: View Switcher + Live Result Count + Refresh */}
      <div className="filter-top-bar">
        <div className="view-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "table"}
            className={`view-tab-btn ${viewMode === "table" ? "active" : ""}`}
            onClick={() => onViewChange("table")}
          >
            <List size={16} />
            <span>Bảng danh sách</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "kanban"}
            className={`view-tab-btn ${viewMode === "kanban" ? "active" : ""}`}
            onClick={() => onViewChange("kanban")}
          >
            <LayoutGrid size={16} />
            <span>Pipeline Tuyển dụng</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "skills"}
            className={`view-tab-btn ${viewMode === "skills" ? "active" : ""}`}
            onClick={() => onViewChange("skills")}
          >
            <Target size={16} />
            <span>Tuyển dụng theo Kỹ năng</span>
            {filters.selectedSkills.length > 0 && (
              <span className="tab-pill-badge">{filters.selectedSkills.length}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "ai"}
            className={`view-tab-btn ${viewMode === "ai" ? "active" : ""}`}
            onClick={() => onViewChange("ai")}
          >
            <Bot size={16} />
            <span>Trung tâm Jev AI</span>
          </button>
        </div>

        <div className="filter-bar-right">
          <span className="results-counter">
            Tìm thấy <strong>{totalResults}</strong> ứng viên
          </span>
          <button
            className="icon-btn refresh-btn"
            onClick={onRefresh}
            aria-label="Tải lại dữ liệu"
            title="Làm mới danh sách"
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "spin-animation" : ""} />
          </button>
        </div>
      </div>

      {/* Main Filter Row */}
      <div className="filter-controls-row">
        {/* Search Input */}
        <div className="candidate-search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Tìm theo tên, mã UV, email, trường học, kỹ năng..."
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            aria-label="Tìm kiếm ứng viên"
          />
          {filters.search && (
            <button
              type="button"
              className="clear-search-btn"
              onClick={() => onChange({ search: "" })}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Status select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo trạng thái"
            className="filter-select-custom"
            value={filters.status}
            onChange={(v) => onChange({ status: v })}
            options={[
              { value: "all", label: "Tất cả trạng thái" },
              ...statuses.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>

        {/* Position select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo vị trí"
            className="filter-select-custom"
            icon={BriefcaseBusiness}
            value={filters.position}
            onChange={(v) => onChange({ position: v })}
            options={[
              { value: "all", label: "Tất cả vị trí tuyển dụng" },
              ...positions.map((p) => ({ value: p, label: p })),
            ]}
          />
        </div>

        {/* Department select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo phòng ban"
            className="filter-select-custom"
            icon={Building2}
            value={filters.department}
            onChange={(v) => onChange({ department: v })}
            options={[
              { value: "all", label: "Tất cả phòng ban" },
              ...departments.map((d) => ({ value: d, label: d })),
            ]}
          />
        </div>

        {/* Source select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo nguồn tuyển dụng"
            className="filter-select-custom"
            icon={Share2}
            value={filters.source}
            onChange={(v) => onChange({ source: v })}
            options={[
              { value: "all", label: "Tất cả nguồn tuyển dụng" },
              ...sources.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>

        {/* Fit Score select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo điểm Fit"
            className="filter-select-custom"
            icon={BarChart2}
            value={filters.fitScore}
            onChange={(v: any) => onChange({ fitScore: v })}
            options={[
              { value: "all", label: "Mức độ phù hợp (Tất cả)" },
              { value: "high", label: "Phù hợp cao (≥80%)" },
              { value: "medium", label: "Khá (60% - 79%)" },
              { value: "low", label: "Cần cân nhắc (<60%)" },
              { value: "none", label: "Chưa chấm điểm" },
            ]}
          />
        </div>

        {/* AI status select */}
        <div className="filter-select-wrapper">
          <CustomSelect
            ariaLabel="Lọc theo đánh giá AI"
            className="filter-select-custom"
            icon={Sparkles}
            value={filters.aiStatus}
            onChange={(v: any) => onChange({ aiStatus: v })}
            options={[
              { value: "all", label: "Đánh giá Jev AI (Tất cả)" },
              { value: "documented", label: "Có bằng chứng đáp ứng JD" },
              { value: "needs_review", label: "Cần HR xác minh thêm" },
              { value: "propose_rejection", label: "Đề xuất loại — chờ HR" },
              { value: "processing", label: "Đang tự động xử lý CV" },
            ]}
          />
        </div>

        {/* Reset button */}
        {activeFilterCount > 0 && (
          <button
            type="button"
            className="btn reset-filters-btn"
            onClick={onReset}
            title="Xóa tất cả bộ lọc đang áp dụng"
          >
            <RotateCcw size={14} />
            <span>Đặt lại ({activeFilterCount})</span>
          </button>
        )}
      </div>

      {/* Secondary filter chips row: active skills, duplicates toggle */}
      {(filters.selectedSkills.length > 0 || filters.onlyDuplicates) && (
        <div className="active-filter-chips-row">
          <span className="chips-label">Đang lọc theo:</span>
          {filters.onlyDuplicates && (
            <span className="filter-chip alert-chip">
              Chỉ hồ sơ trùng lặp
              <button
                type="button"
                onClick={() => onChange({ onlyDuplicates: false })}
                aria-label="Bỏ lọc trùng lặp"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {filters.selectedSkills.map((skill) => (
            <span key={skill} className="filter-chip skill-chip">
              {skill}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    selectedSkills: filters.selectedSkills.filter((s) => s !== skill),
                  })
                }
                aria-label={`Bỏ lọc kỹ năng ${skill}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
          <button
            type="button"
            className="clear-all-text-btn"
            onClick={() => onChange({ selectedSkills: [], onlyDuplicates: false })}
          >
            Xóa nhanh
          </button>
        </div>
      )}
    </div>
  );
}
