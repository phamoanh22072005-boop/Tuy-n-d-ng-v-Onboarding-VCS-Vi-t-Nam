import type { RecordItem } from "../types/index.js";

/** Prefer the posting's explicit campaign, then the latest matching application window. */
export function applicationPlan(job: RecordItem, plans: RecordItem[], date: string) {
  return plans.filter((plan) => {
    if (plan.module !== "plans" || plan.status !== "Được chấp nhận") return false;
    const samePosition = job.data.positionId && plan.data.positionId
      ? job.data.positionId === plan.data.positionId
      : job.data.position === plan.data.position && job.data.department === plan.data.department;
    const start = plan.data.applicationStart || plan.data.startDate;
    const end = plan.data.applicationEnd || plan.data.endDate;
    return samePosition && (!start || start <= date) && (!end || end >= date);
  }).sort((a, b) => {
    const explicit = Number(b.id === job.data.planId) - Number(a.id === job.data.planId);
    return explicit || String(b.data.applicationStart || b.data.startDate || "").localeCompare(
      String(a.data.applicationStart || a.data.startDate || "")) || b.id.localeCompare(a.id);
  })[0];
}
