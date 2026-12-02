/** Inclusive probation period: calendar-month anniversary minus one day. */
export function probationEndDate(start: string, months: unknown): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || months === "" || months == null) return "";
  const count = Number(months);
  if (!Number.isInteger(count) || count < 0 || count > 6) return "";
  const date = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== start) return "";
  if (count === 0) return start;
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  target.setUTCDate(target.getUTCDate() - 1);
  return target.toISOString().slice(0, 10);
}
