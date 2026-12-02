import { Award, CheckCircle2, Clock, FilePenLine } from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { onboardingEvaluationSummary } from "../lib/evaluation-summary";
import "../../../styles/probation-evaluation.css";

export function OnboardingEvaluationMetrics({
  records,
  activeStatus,
  onStatusSelect,
  hideDrafts = false,
}: {
  records: RecordItem[];
  activeStatus: string;
  onStatusSelect: (status: string) => void;
  hideDrafts?: boolean;
}) {
  const { stages } = onboardingEvaluationSummary(records);
  const count = (key: string) => stages.find((stage) => stage.key === key)?.count ?? 0;
  const metrics = [
    {
      status: "all",
      label: "Tổng phiếu đánh giá",
      value: records.length,
      badge: "Toàn bộ",
      color: "blue",
      icon: Award,
      hint: "Phiếu đánh giá hội nhập của nhân viên mới",
    },
    {
      status: "draft",
      label: "Nháp",
      value: count("draft"),
      badge: "Chờ hoàn thiện",
      color: "amber",
      icon: FilePenLine,
      hint: "Trưởng phòng đang lập phiếu đánh giá",
    },
    {
      status: "pending",
      label: "Chờ kết luận",
      value: count("pending"),
      badge: "Chờ HR",
      color: "purple",
      icon: Clock,
      hint: "Trưởng phòng đã gửi phiếu, chờ HR kết luận",
    },
    {
      status: "concluded",
      label: "Đã kết luận",
      value: count("concluded"),
      badge: "Hoàn tất",
      color: "emerald",
      icon: CheckCircle2,
      hint: "HR đã hoàn tất kết luận đánh giá hội nhập",
    },
  ].filter(metric => !hideDrafts || metric.status !== "draft");

  return (
    <section className={`module-bento-grid${metrics.length === 3 ? " module-bento-grid-three" : ""}`} aria-label="Thống kê đánh giá hội nhập">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <button
            key={metric.status}
            type="button"
            className={`module-kpi-card onboarding-evaluation-metric${activeStatus === metric.status ? " active-kpi" : ""}`}
            aria-label={`${metric.label}: ${metric.value}`}
            aria-pressed={activeStatus === metric.status}
            onClick={() => onStatusSelect(metric.status)}
          >
            <span className="kpi-header">
              <span className="kpi-label">{metric.label}</span>
              <span className={`kpi-icon-pill ${metric.color}`}>
                <Icon size={17} />
              </span>
            </span>
            <span className="kpi-number-row">
              <span className="kpi-value">{metric.value}</span>
              <span className={`kpi-badge ${metric.color}`}>{metric.badge}</span>
            </span>
            <span className="kpi-footer">
              <span>{metric.hint}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
}
