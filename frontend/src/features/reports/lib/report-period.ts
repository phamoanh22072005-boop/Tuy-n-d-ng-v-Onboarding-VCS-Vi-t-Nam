import { vietnamToday } from "../../../shared/domain";
export type ReportPreset = "month" | "previous-month" | "quarter";
export function reportPeriod(preset: ReportPreset, today = vietnamToday()) {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (preset === "previous-month") {
    const first = new Date(Date.UTC(year, month - 2, 1));
    const last = new Date(Date.UTC(year, month - 1, 0));
    return {
      from: first.toISOString().slice(0, 10),
      to: last.toISOString().slice(0, 10),
    };
  }
  const startMonth = preset === "quarter" ? Math.floor((month - 1) / 3) * 3 + 1 : month;
  return { from: `${year}-${String(startMonth).padStart(2, "0")}-01`, to: today };
}
