import type { RecordItem } from "../../../shared/domain";
import { candidatePlanId, reportDate, sourceLabel } from "./recruitment-report";

/** Use the same intake cohort as the detailed recruitment report. */
export function reportOverview(records: RecordItem[], from: string, to: string) {
  const unique = [...new Map(records.map((record) => [record.id, record])).values()];
  const lookup = new Map(unique.map((record) => [record.id, record]));
  const candidates = unique.filter(
    (record) => record.module === "candidates" && from && to && from <= to &&
      reportDate(record.createdAt) >= from && reportDate(record.createdAt) <= to,
  );
  const candidateIds = new Set(candidates.map((record) => record.id));
  const related = unique.filter((record) => candidateIds.has(record.data.candidateId));
  const interviews = related.filter((record) => record.module === "interviews" && record.status === "Đã hoàn thành");
  const offers = related.filter((record) => record.module === "offers" && record.status === "Được chấp nhận");
  const onboarding = related.filter((record) => record.module === "onboarding");
  const department = (record: RecordItem): string => {
    const candidate = record.module === "candidates" ? record : lookup.get(record.data.candidateId);
    const plan = candidate && lookup.get(candidatePlanId(candidate, unique, lookup) || "");
    return String(record.data.department || candidate?.data.department || plan?.data.department || "Chưa xác định").trim() || "Chưa xác định";
  };
  const sources = [...new Set(candidates.map((record) => sourceLabel(record.data.source)))]
    .map((name) => ({ name, count: candidates.filter((record) => sourceLabel(record.data.source) === name).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
  const byDept = [...new Set([...candidates, ...offers, ...onboarding].map(department))]
    .sort((a, b) => a.localeCompare(b, "vi"))
    .map((name) => ({
      department: name,
      candidates: candidates.filter((record) => department(record) === name).length,
      offers: offers.filter((record) => department(record) === name).length,
      onboarding: onboarding.filter((record) => department(record) === name).length,
    }));
  return { candidates, interviews, offers, onboarding, sources, byDept };
}
