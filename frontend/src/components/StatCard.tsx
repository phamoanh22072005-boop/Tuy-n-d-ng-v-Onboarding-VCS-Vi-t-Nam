import { type LucideIcon } from "lucide-react";

export function Stat({
  label,
  value,
  icon: Icon,
  note,
  color = "blue",
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  note: string;
  color?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon ${color}`}>
          <Icon size={19} />
        </div>
      </div>
      <div className="stat-value">
        {value}
        <span className="stat-spark">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </span>
      </div>
      <div className="stat-note">
        <span>{note}</span>
      </div>
    </div>
  );
}
