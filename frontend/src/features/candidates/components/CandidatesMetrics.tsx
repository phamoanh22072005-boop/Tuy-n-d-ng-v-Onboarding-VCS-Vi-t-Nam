import {
  Users,
  Clock,
  CalendarDays,
  Award,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { CandidateFilterState, CandidateStats } from "../types";

export function CandidatesMetrics({
  stats,
  activeFilter,
  onFilterChange,
}: {
  stats: CandidateStats;
  activeFilter: Pick<
    CandidateFilterState,
    "status" | "onlyDuplicates" | "aiStatus"
  >;
  onFilterChange: (
    update: Partial<Pick<CandidateFilterState, "status" | "onlyDuplicates" | "aiStatus">>,
  ) => void;
}) {
  const isAll =
    activeFilter.status === "all" &&
    !activeFilter.onlyDuplicates &&
    activeFilter.aiStatus === "all";

  return (
    <div className="candidates-bento-grid">
      {/* 1. Tổng ứng viên */}
      <div
        className={`candidate-kpi-card ${isAll ? "active-kpi" : ""}`}
        onClick={() => onFilterChange({ status: "all", onlyDuplicates: false, aiStatus: "all" })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Tổng số ứng viên</span>
          <div className="kpi-icon-pill blue">
            <Users size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.total}</span>
          <span className="kpi-badge">Toàn bộ hồ sơ</span>
        </div>
        <div className="kpi-footer">
          <span>Quản lý toàn bộ talent pool của VCS</span>
        </div>
      </div>

      {/* 2. Chờ sàng lọc */}
      <div
        className={`candidate-kpi-card ${activeFilter.status === "Chờ sàng lọc" ? "active-kpi" : ""}`}
        onClick={() => onFilterChange({ status: "Chờ sàng lọc", onlyDuplicates: false, aiStatus: "all" })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Chờ sàng lọc CV</span>
          <div className="kpi-icon-pill amber">
            <Clock size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.pendingScreening}</span>
          <span className="kpi-badge amber">Cần xử lý</span>
        </div>
        <div className="kpi-footer">
          <span>Hồ sơ mới gửi về từ website & đối tác</span>
        </div>
      </div>

      {/* 3. Đang phỏng vấn */}
      <div
        className={`candidate-kpi-card ${
          ["Lên lịch phỏng vấn", "Đã lên lịch phỏng vấn"].includes(activeFilter.status) ? "active-kpi" : ""
        }`}
        onClick={() => onFilterChange({ status: "Đã lên lịch phỏng vấn", onlyDuplicates: false, aiStatus: "all" })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Đang phỏng vấn</span>
          <div className="kpi-icon-pill purple">
            <CalendarDays size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.interviewing}</span>
          <span className="kpi-badge purple">Vòng 1 & 2</span>
        </div>
        <div className="kpi-footer">
          <span>Đã xếp lịch hoặc đang đánh giá năng lực</span>
        </div>
      </div>

      {/* 4. Đề xuất Offer / Nhận việc */}
      <div
        className={`candidate-kpi-card ${activeFilter.status === "Đang được đề xuất offer" ? "active-kpi" : ""}`}
        onClick={() => onFilterChange({ status: "Đang được đề xuất offer", onlyDuplicates: false, aiStatus: "all" })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Offer & Hội nhập</span>
          <div className="kpi-icon-pill emerald">
            <Award size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.offeredOrHired}</span>
          <span className="kpi-badge emerald">Tiềm năng cao</span>
        </div>
        <div className="kpi-footer">
          <span>Đạt yêu cầu & chuẩn bị onboard</span>
        </div>
      </div>

      {/* 5. Jev AI Sàng lọc */}
      <div
        className={`candidate-kpi-card ${activeFilter.aiStatus === "documented" ? "active-kpi" : ""}`}
        onClick={() => onFilterChange({ aiStatus: "documented", status: "all", onlyDuplicates: false })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Chuẩn JD qua Jev AI</span>
          <div className="kpi-icon-pill cyan">
            <Sparkles size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.aiDocumented}</span>
          <span className="kpi-badge cyan">Độ phủ {stats.aiCoverageAvg}%</span>
        </div>
        <div className="kpi-footer">
          <span>Có đủ bằng chứng xác thực trong CV</span>
        </div>
      </div>

      {/* 6. Trùng lặp */}
      <div
        className={`candidate-kpi-card ${activeFilter.onlyDuplicates ? "active-kpi" : ""}`}
        onClick={() => onFilterChange({ onlyDuplicates: !activeFilter.onlyDuplicates })}
        role="button"
        tabIndex={0}
      >
        <div className="kpi-header">
          <span className="kpi-label">Hồ sơ trùng lặp</span>
          <div className={`kpi-icon-pill ${stats.duplicates > 0 ? "rose" : "slate"}`}>
            <AlertTriangle size={17} />
          </div>
        </div>
        <div className="kpi-number-row">
          <span className="kpi-value">{stats.duplicates}</span>
          {stats.duplicates > 0 ? (
            <span className="kpi-badge rose">Cần gộp/xử lý</span>
          ) : (
            <span className="kpi-badge">Sạch dữ liệu</span>
          )}
        </div>
        <div className="kpi-footer">
          <span>Tự động phát hiện trùng Email / SĐT / Tên</span>
        </div>
      </div>
    </div>
  );
}
