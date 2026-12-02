import { Download, FileText } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Avatar } from "../../../components/ui/Avatar";
import { Fit } from "../../../components/FitScore";
import { money, date } from "../../../lib/format";
import {
  offerResponseState,
  probationState,
  employeeDocumentSlots,
  roleLabels,
  type RecordItem,
} from "../../../shared/domain";
import { displayRecordStatus } from "./display-status";

export function cellValue(r: RecordItem, key: string) {
  if (r.module === "employeeFiles" && key === "submittedCount") {
    const slots = employeeDocumentSlots(r.data);
    return `${slots.filter((slot) => slot.document?.fileId).length}/${slots.length}`;
  }
  if (key === "probationState") return <Badge status={probationState(r.data)} />;
  if (key === "offerResponse") return <Badge status={offerResponseState(r.data)} />;
  if (key === "code") return r.code;
  if (key === "fileId")
    return r.data.fileId ? (
      <a
        className="text-link cell-download-link"
        href={`/api/files/${r.data.fileId}`}
        target="_blank"
        rel="noreferrer"
      >
        <Download size={13} /> Tải xuống
      </a>
    ) : (
      "—"
    );
  if (r.module === "tests" && key === "positionIds" && Array.isArray(r.data[key])) {
    const names = r.data.positionIdsName?.split(" · ") || [];
    return r.data.positionIds.length ? (
      <div className="test-position-badges">
        {r.data.positionIds.map((id: string, index: number) => (
          <span className="badge blue" key={id}>
            {names[index] || id}
          </span>
        ))}
      </div>
    ) : (
      "—"
    );
  }
  if (Array.isArray(r.data[key]))
    return r.data[`${key}Name`] || r.data[key].join(" · ") || "—";
  if (key === "approvedAt") return date(r.data.approvedAt);
  if (key === "status") return <Badge status={displayRecordStatus(r)} />;
  if (key === "name")
    return (
      <div className="person-cell">
        {[
          "candidates",
          "offers",
          "onboarding",
          "employeeFiles",
          "users",
          "interviews",
          "evaluations",
        ].includes(r.module) ? (
          <Avatar name={r.data.name || "VCS"} />
        ) : (
          <div className="record-icon">
            <FileText size={17} />
          </div>
        )}
        <div className="person-cell-meta">
          <b className="person-cell-name">{r.data.name || r.code}</b>
          <small className="person-cell-sub">
            {r.code}
            {r.duplicate && <em className="duplicate-label">Trùng hồ sơ</em>}
          </small>
        </div>
      </div>
    );
  if (key === "fit") return <Fit value={r.data.fit} />;
  if (key === "progress")
    return (
      <div className="progress-cell">
        <div className="progress-track">
          <span style={{ width: `${r.data.progress || 0}%` }} />
        </div>
        <b>{r.data.progress || 0}%</b>
      </div>
    );
  if (["salary", "probationSalary"].includes(key))
    return <span className="tabular-num font-medium">{money(r.data[key] || 0)}</span>;
  if (["startDate", "endDate", "scheduledAt", "neededDate"].includes(key))
    return (
      <span className="tabular-num text-slate-600">
        {date(r.data[key], key === "scheduledAt")}
      </span>
    );
  if (key === "totalScore")
    return (
      <span className="score-badge tabular-num">
        <b>{r.data.totalScore || 0}</b> / 75
      </span>
    );
  if (key === "role") return roleLabels[r.data.role] || r.data.role;
  return r.data[key] || "—";
}
