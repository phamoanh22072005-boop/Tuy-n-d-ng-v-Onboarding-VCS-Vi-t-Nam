import { useMemo } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  FileText,
  GraduationCap,
  Layers,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
  Award,
  Send,
  Building2,
  Inbox,
  FileCheck,
} from "lucide-react";
import type { Module, RecordItem } from "../../../shared/domain";

interface ModuleMetricsProps {
  config: Module;
  rows: RecordItem[];
  activeStatus: string;
  onStatusSelect: (status: string) => void;
}

export function ModuleMetrics({
  config,
  rows,
  activeStatus,
  onStatusSelect,
}: ModuleMetricsProps) {
  const metrics = useMemo(() => {
    const total = rows.length;

    switch (config.key) {
      case "jobs": {
        const published = rows.filter((r) => r.status === "Đang đăng tuyển").length;
        const draft = rows.filter((r) => r.status === "Bản nháp").length;
        const closed = rows.filter((r) => r.status === "Đã đóng").length;
        return [
          {
            id: "all",
            label: "Tổng tin tuyển dụng",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Briefcase,
            hint: "Chiến dịch đăng tuyển qua website & kênh đối tác",
          },
          {
            id: "published",
            label: "Đang đăng tuyển",
            value: published,
            status: "Đang đăng tuyển",
            badge: "Đang mở",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đang tiếp nhận hồ sơ ứng viên trực tuyến",
          },
          {
            id: "draft",
            label: "Bản nháp",
            value: draft,
            status: "Bản nháp",
            badge: "Chờ đăng",
            color: "amber",
            icon: Clock,
            hint: "Nội dung đang soạn thảo hoặc chỉnh sửa",
          },
          {
            id: "closed",
            label: "Đã đóng tuyển dụng",
            value: closed,
            status: "Đã đóng",
            badge: "Đã đóng",
            color: "slate",
            icon: XCircle,
            hint: "Đã đủ chỉ tiêu hoặc hết thời hạn đăng tuyển",
          },
        ];
      }

      case "interviews": {
        const completed = rows.filter((r) => r.status === "Đã hoàn thành").length;
        const scheduled = rows.filter((r) =>
          ["Đã gửi thư mời", "Chưa gửi thư mời"].includes(r.status),
        ).length;
        const accepted = rows.filter(
          (r) =>
            r.status === "Xác nhận tham gia" ||
            (r.data.candidateResponse?.answer === "accepted" && r.status !== "Đã hủy"),
        ).length;
        return [
          {
            id: "all",
            label: "Tổng lịch phỏng vấn",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Calendar,
            hint: "Lịch phỏng vấn các vòng sơ loại và chuyên môn",
          },
          {
            id: "scheduled",
            label: "Sắp tới / Đã mời",
            value: scheduled,
            status: "Đã gửi thư mời",
            badge: "Chờ phỏng vấn",
            color: "purple",
            icon: Clock,
            hint: "Lịch phỏng vấn sắp diễn ra theo kế hoạch",
          },
          {
            id: "completed",
            label: "Đã hoàn thành",
            value: completed,
            status: "Đã hoàn thành",
            badge: "Đạt tiến độ",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đã phỏng vấn xong và sẵn sàng đánh giá",
          },
          {
            id: "accepted",
            label: "Ứng viên xác nhận",
            value: accepted,
            status: "Xác nhận tham gia",
            badge: "Xác nhận",
            color: "indigo",
            icon: Send,
            hint: "Ứng viên đã phản hồi đồng ý tham dự phỏng vấn",
          },
        ];
      }

      case "evaluations": {
        const completed = rows.filter((r) => r.status === "Đã hoàn thành").length;
        const draft = rows.filter((r) => r.status === "Bản nháp").length;
        const scores = rows
          .map((r) => Number(r.data.totalScore) || 0)
          .filter((s) => s > 0);
        const avgScore = scores.length
          ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
          : "—";

        return [
          {
            id: "all",
            label: "Tổng phiếu đánh giá",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Award,
            hint: "Phiếu đánh giá 15 tiêu chí năng lực (thang 75)",
          },
          {
            id: "completed",
            label: "Đã hoàn thành",
            value: completed,
            status: "Đã hoàn thành",
            badge: "Đã chốt điểm",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Hội đồng phỏng vấn đã hoàn tất cho điểm",
          },
          {
            id: "draft",
            label: "Bản nháp / Đang chấm",
            value: draft,
            status: "Bản nháp",
            badge: "Chờ hoàn thiện",
            color: "amber",
            icon: Clock,
            hint: "Phiếu đang được người phỏng vấn ghi nhận nhận xét",
          },
          {
            id: "avgScore",
            label: "Điểm trung bình",
            value: `${avgScore} / 75`,
            status: "all",
            badge: "Điểm TB",
            color: "purple",
            icon: Sparkles,
            hint: "Điểm năng lực trung bình trên các ứng viên đã đánh giá",
          },
        ];
      }

      case "offers": {
        const pending = rows.filter((r) => r.status === "Chờ phê duyệt").length;
        const approved = rows.filter((r) => r.status === "Được chấp nhận").length;
        const rejected = rows.filter((r) => r.status === "Từ chối").length;
        return [
          {
            id: "all",
            label: "Tổng đề xuất Offer",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Coins,
            hint: "Đề xuất mức lương và chế độ đãi ngộ ứng viên",
          },
          {
            id: "pending",
            label: "Chờ phê duyệt",
            value: pending,
            status: "Chờ phê duyệt",
            badge: "Cần duyệt",
            color: "amber",
            icon: Clock,
            hint: "Đang trình Giám đốc xem xét chính sách lương",
          },
          {
            id: "approved",
            label: "Đã phê duyệt",
            value: approved,
            status: "Được chấp nhận",
            badge: "Sẵn sàng gửi",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đã duyệt và sẵn sàng gửi thư mời nhận việc",
          },
          {
            id: "rejected",
            label: "Từ chối / Chỉnh sửa",
            value: rejected,
            status: "Từ chối",
            badge: "Từ chối",
            color: "rose",
            icon: XCircle,
            hint: "Cần điều chỉnh lại chế độ hoặc không được thông qua",
          },
        ];
      }

      case "tests": {
        const active = rows.filter((r) => r.status === "Đang sử dụng").length;
        const inactive = rows.filter((r) => r.status === "Ngừng sử dụng").length;
        const allPositions = new Set(rows.flatMap((r) => r.data.positionIds || []));
        return [
          {
            id: "all",
            label: "Tổng bài test năng lực",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: GraduationCap,
            hint: "Kho đề thi và bài kiểm tra chuyên môn đầu vào",
          },
          {
            id: "active",
            label: "Đang sử dụng",
            value: active,
            status: "Đang sử dụng",
            badge: "Hiệu lực",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đang được dùng để kiểm tra đánh giá ứng viên",
          },
          {
            id: "positionsCount",
            label: "Vị trí áp dụng",
            value: allPositions.size,
            status: "all",
            badge: "Vị trí",
            color: "purple",
            icon: Briefcase,
            hint: "Các chức danh công việc đã có bài test chuẩn hóa",
          },
          {
            id: "inactive",
            label: "Ngừng sử dụng",
            value: inactive,
            status: "Ngừng sử dụng",
            badge: "Lưu kho",
            color: "slate",
            icon: FileText,
            hint: "Các đề thi cũ đã hết hiệu lực hoặc được thay thế",
          },
        ];
      }

      case "jobDescriptions": {
        const active = rows.filter((r) => r.status === "Đang sử dụng").length;
        const inactive = rows.filter((r) => r.status === "Ngừng sử dụng").length;
        const depts = new Set(rows.map((r) => r.data.department).filter(Boolean));
        return [
          {
            id: "all",
            label: "Tổng bản mô tả JD/JS",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: FileCheck,
            hint: "Bản mô tả công việc và tiêu chuẩn chức danh",
          },
          {
            id: "active",
            label: "Đang áp dụng",
            value: active,
            status: "Đang sử dụng",
            badge: "Chuẩn hóa",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đang dùng làm căn cứ tuyển dụng và đánh giá AI",
          },
          {
            id: "deptsCount",
            label: "Phòng ban áp dụng",
            value: depts.size,
            status: "all",
            badge: "Đơn vị",
            color: "purple",
            icon: Building2,
            hint: "Các đơn vị trong VCS đã hoàn tất xây dựng JD",
          },
          {
            id: "inactive",
            label: "Ngừng sử dụng",
            value: inactive,
            status: "Ngừng sử dụng",
            badge: "Lưu kho",
            color: "slate",
            icon: FileText,
            hint: "Bản mô tả cũ đã được thay thế bằng phiên bản mới",
          },
        ];
      }

      case "plans": {
        const pending = rows.filter((r) => r.status === "Chờ phê duyệt").length;
        const approved = rows.filter((r) => r.status === "Được chấp nhận").length;
        const draft = rows.filter((r) => r.status === "Bản nháp").length;
        return [
          {
            id: "all",
            label: "Tổng kế hoạch tuyển",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: TrendingUp,
            hint: "Kế hoạch tuyển dụng theo quý/năm của các phòng ban",
          },
          {
            id: "pending",
            label: "Chờ phê duyệt",
            value: pending,
            status: "Chờ phê duyệt",
            badge: "Cần duyệt",
            color: "amber",
            icon: Clock,
            hint: "Đang trình ban lãnh đạo phê duyệt ngân sách và chỉ tiêu",
          },
          {
            id: "approved",
            label: "Đã phê duyệt",
            value: approved,
            status: "Được chấp nhận",
            badge: "Đang triển khai",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đã được chấp thuận ngân sách và bắt đầu đăng tuyển",
          },
          {
            id: "draft",
            label: "Bản nháp",
            value: draft,
            status: "Bản nháp",
            badge: "Bản nháp",
            color: "slate",
            icon: FileText,
            hint: "Kế hoạch đang tổng hợp và đối chiếu định biên",
          },
        ];
      }

      case "proposals": {
        const pending = rows.filter((r) => r.status === "Chờ phê duyệt").length;
        const approved = rows.filter((r) => r.status === "Được chấp nhận").length;
        const totalHeadcount = rows.reduce(
          (sum, r) => sum + (Number(r.data.quantity) || 1),
          0,
        );
        return [
          {
            id: "all",
            label: "Tổng đề xuất tuyển dụng",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Inbox,
            hint: "Nhu cầu bổ sung nhân sự gửi từ các trưởng phòng",
          },
          {
            id: "pending",
            label: "Chờ HR phê duyệt",
            value: pending,
            status: "Chờ phê duyệt",
            badge: "Cần duyệt",
            color: "amber",
            icon: Clock,
            hint: "HR đang rà soát định biên và yêu cầu công việc",
          },
          {
            id: "approved",
            label: "Đã phê duyệt",
            value: approved,
            status: "Được chấp nhận",
            badge: "Đã thông qua",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Đã sẵn sàng chuyển thành Kế hoạch tuyển dụng",
          },
          {
            id: "headcount",
            label: "Tổng chỉ tiêu cần tuyển",
            value: `${totalHeadcount} nhân sự`,
            status: "all",
            badge: "Chỉ tiêu",
            color: "purple",
            icon: Users,
            hint: "Tổng số lượng nhân sự các bộ phận đang yêu cầu tuyển",
          },
        ];
      }

      case "positions": {
        const active = rows.filter((r) => r.status === "Đang sử dụng").length;
        const inactive = rows.filter((r) => r.status === "Ngừng sử dụng").length;
        const levels = new Set(rows.map((r) => r.data.level).filter(Boolean));
        return [
          {
            id: "all",
            label: "Tổng vị trí chức danh",
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: Layers,
            hint: "Danh mục chuẩn hóa chức danh và chức vụ trong VCS",
          },
          {
            id: "active",
            label: "Đang sử dụng",
            value: active,
            status: "Đang sử dụng",
            badge: "Hiệu lực",
            color: "emerald",
            icon: CheckCircle2,
            hint: "Vị trí chuẩn đang được áp dụng trong mô hình tổ chức",
          },
          {
            id: "levelsCount",
            label: "Cấp bậc chuẩn hóa",
            value: `${levels.size} cấp bậc`,
            status: "all",
            badge: "Cấp bậc",
            color: "purple",
            icon: Award,
            hint: "Từ Thực tập/Học việc đến cấp Quản lý & Giám đốc",
          },
          {
            id: "inactive",
            label: "Ngừng sử dụng",
            value: inactive,
            status: "Ngừng sử dụng",
            badge: "Lưu kho",
            color: "slate",
            icon: FileText,
            hint: "Chức danh đã cơ cấu lại hoặc ngừng tuyển dụng",
          },
        ];
      }

      default: {
        const state1 = config.states?.[0] || "Bản nháp";
        const state2 = config.states?.[1] || "Đang xử lý";
        const count1 = rows.filter((r) => r.status === state1).length;
        const count2 = rows.filter((r) => r.status === state2).length;
        return [
          {
            id: "all",
            label: `Tổng ${config.singular}`,
            value: total,
            status: "all",
            badge: "Toàn bộ",
            color: "blue",
            icon: FileText,
            hint: `Dữ liệu quản lý phân hệ ${config.label}`,
          },
          {
            id: "state1",
            label: state1,
            value: count1,
            status: state1,
            badge: "Trạng thái",
            color: "emerald",
            icon: CheckCircle2,
            hint: `Số lượng bản ghi ở trạng thái ${state1}`,
          },
          {
            id: "state2",
            label: state2,
            value: count2,
            status: state2,
            badge: "Trạng thái",
            color: "amber",
            icon: Clock,
            hint: `Số lượng bản ghi ở trạng thái ${state2}`,
          },
          {
            id: "active",
            label: "Được xem",
            value: total,
            status: "all",
            badge: "Phân quyền",
            color: "purple",
            icon: Users,
            hint: "Dữ liệu hợp lệ theo phân quyền tài khoản hiện tại",
          },
        ];
      }
    }
  }, [config, rows]);

  return (
    <div className="module-bento-grid">
      {metrics.map((m) => {
        const Icon = m.icon;
        const isSelected = activeStatus === m.status && m.status !== "all";
        const isAllSelected = activeStatus === "all" && m.status === "all";
        const isActive = isSelected || isAllSelected;

        return (
          <div
            key={m.id}
            className={`module-kpi-card ${isActive ? "active-kpi" : ""}`}
            onClick={() => onStatusSelect(m.status)}
            role="button"
            tabIndex={0}
            aria-label={`${m.label}: ${m.value}`}
          >
            <div className="kpi-header">
              <span className="kpi-label">{m.label}</span>
              <div className={`kpi-icon-pill ${m.color}`}>
                <Icon size={17} />
              </div>
            </div>
            <div className="kpi-number-row">
              <span className="kpi-value">{m.value}</span>
              <span className={`kpi-badge ${m.color}`}>{m.badge}</span>
            </div>
            <div className="kpi-footer">
              <span>{m.hint}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
