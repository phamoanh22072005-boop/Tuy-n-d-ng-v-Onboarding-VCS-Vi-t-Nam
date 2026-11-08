import {
  interviewDecisions,
  vietnamToday,
  type RecordItem,
} from "../../../shared/domain";

export const recruitmentColumns = [
  "Số hồ sơ nhận được",
  "Số hồ sơ đạt yêu cầu",
  "Số lượng tham gia PV vòng 1",
  "Số lượng đạt PV vòng 1",
  "Số lượng tham gia PV vòng 2",
  "Số lượng đạt PV vòng 2",
  "Số lượng Offer",
  "Số lượng tham gia thử việc",
  "Số lượng làm chính thức",
] as const;
export type RecruitmentCounts = number[];
export interface SourceResult {
  source: string;
  counts: RecruitmentCounts;
}
export interface PlanResult {
  plan: RecordItem;
  sources: SourceResult[];
  counts: RecruitmentCounts;
  weeks: Array<{
    from: string;
    to: string;
    sources: SourceResult[];
    counts: RecruitmentCounts;
  }>;
}
export const reportCountingNote =
  "Nhóm hồ sơ tiếp nhận trong kỳ; kết quả theo dữ liệu hiện tại. Mỗi ứng viên được tính một lần trong từng chỉ tiêu. Offer tính khi đã gửi; thử việc tính từ ngày bắt đầu; chính thức tính khi quyết định đã có hiệu lực.";
export const reportInterviewNote =
  "Tham gia PV: lịch đã hoàn thành. Đạt PV: lịch đã hoàn thành và tất cả phiếu đánh giá đã gửi của lịch đều đề xuất tuyển dụng. Các tuần là từng khoảng 7 ngày từ đầu kỳ.";

export function reportDate(value: unknown): string {
  const text = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  // MySQL DATETIME and datetime-local values are already company local time.
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(text)) return text.slice(0, 10);
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? vietnamToday(parsed) : "";
}
export function candidatePlanId(
  candidate: RecordItem,
  records: RecordItem[],
  lookup?: Map<string, RecordItem>,
): string | undefined {
  // An explicit candidate assignment wins over an older posting link.
  if (candidate.data.planId) return candidate.data.planId;
  const linkedJob = lookup
    ? lookup.get(candidate.data.jobId)
    : records.find((r) => r.module === "jobs" && r.id === candidate.data.jobId);
  const job = linkedJob?.module === "jobs" ? linkedJob : undefined;
  if (job?.data.planId) return job.data.planId;
  const description = lookup
    ? lookup.get(job?.data.jobDescriptionId)
    : records.find(
        (r) => r.module === "jobDescriptions" && r.id === job?.data.jobDescriptionId,
      );
  return description?.module === "jobDescriptions" ? description.data.planId : undefined;
}
export function sourceLabel(source: unknown): string {
  const value = String(source || "").trim();
  if (["Website VCS", "Website"].includes(value)) return "Website";
  if (["HR", "Giới thiệu nội bộ"].includes(value)) return "HR";
  return value || "Chưa xác định";
}
const baseSources = ["LinkedIn", "TopCV", "Facebook", "Website", "HR"];
export function addCounts(rows: RecruitmentCounts[]): RecruitmentCounts {
  return recruitmentColumns.map((_, i) => rows.reduce((sum, row) => sum + row[i], 0));
}
function candidateCounts(
  candidate: RecordItem,
  records: RecordItem[],
  today: string,
): RecruitmentCounts {
  const interviews = records.filter(
    (r) =>
      r.module === "interviews" &&
      r.data.candidateId === candidate.id &&
      r.status === "Đã hoàn thành",
  );
  const attended = (round: string) => interviews.some((r) => r.data.round === round);
  const passed = (round: string) => {
    const latest = interviews
      .filter((r) => r.data.round === round)
      .sort(
        (a, b) =>
          String(b.data.scheduledAt || b.createdAt).localeCompare(
            String(a.data.scheduledAt || a.createdAt),
          ) || b.id.localeCompare(a.id),
      )[0];
    if (!latest) return false;
    const evaluations = records.filter(
      (r) =>
        r.module === "evaluations" &&
        r.status === "Đã hoàn thành" &&
        r.data.candidateId === candidate.id &&
        r.data.interviewId === latest.id,
    );
    return (
      evaluations.length > 0 &&
      evaluations.every((r) => r.data.result === interviewDecisions[0])
    );
  };
  const offers = records.filter(
    (r) =>
      r.module === "offers" &&
      r.data.candidateId === candidate.id &&
      !!r.data.offerSentAt,
  );
  const onboarding = records.filter(
    (r) => r.module === "onboarding" && r.data.candidateId === candidate.id,
  );
  const screened =
    [
      "Lên lịch phỏng vấn",
      "Chờ lên lịch phỏng vấn",
      "Đã lên lịch phỏng vấn",
      "Từ chối phỏng vấn",
      "Không phù hợp - Vòng PV",
      "Chấm dứt hợp đồng",
      "Phù hợp",
      "Cân nhắc",
      "Đang được đề xuất offer",
      "Chuẩn bị hội nhập",
      "Đang hội nhập",
      "Nhân viên chính thức",
      "Tiếp tục hội nhập",
    ].includes(candidate.status) ||
    interviews.length > 0 ||
    offers.length > 0 ||
    onboarding.length > 0;
  const started = onboarding.some(
    (r) => r.data.startDate && reportDate(r.data.startDate) <= today,
  );
  const official = onboarding.some(
    (r) =>
      r.data.probationDecision?.outcome === "official" &&
      reportDate(r.data.probationDecision.effectiveDate) <= today,
  );
  return [
    1,
    +screened,
    +attended("Vòng 1"),
    +passed("Vòng 1"),
    +attended("Vòng 2"),
    +passed("Vòng 2"),
    +(offers.length > 0),
    +started,
    +official,
  ];
}
export function recruitmentReport(
  plans: RecordItem[],
  records: RecordItem[],
  from: string,
  to: string,
  today = vietnamToday(),
): PlanResult[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to)
    return [];
  const candidates = [
    ...new Map(
      records.filter((r) => r.module === "candidates").map((r) => [r.id, r]),
    ).values(),
  ];
  const lookup = new Map(records.map((r) => [r.id, r]));
  const related = new Map<string, RecordItem[]>();
  for (const record of records)
    if (record.data.candidateId) {
      const rows = related.get(record.data.candidateId) || [];
      rows.push(record);
      related.set(record.data.candidateId, rows);
    }
  const assignments = new Map(
    candidates.map((candidate) => [
      candidate.id,
      candidatePlanId(candidate, records, lookup),
    ]),
  );
  return plans.map((plan) => {
    const selected = candidates.filter(
      (r) =>
        assignments.get(r.id) === plan.id &&
        reportDate(r.createdAt) >= from &&
        reportDate(r.createdAt) <= to,
    );
    const counts = new Map(
      selected.map((r) => [r.id, candidateCounts(r, related.get(r.id) || [], today)]),
    );
    const sources = [
      ...new Set([...baseSources, ...selected.map((r) => sourceLabel(r.data.source))]),
    ];
    const summarize = (rows: RecordItem[]): SourceResult[] =>
      sources.map((source) => ({
        source,
        counts: addCounts(
          rows
            .filter((r) => sourceLabel(r.data.source) === source)
            .map((r) => counts.get(r.id)!),
        ),
      }));
    const weeks: PlanResult["weeks"] = [];
    for (
      let start = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`);
      start <= end;
      start += 7 * 86400000
    ) {
      const weekFrom = new Date(start).toISOString().slice(0, 10);
      const weekTo = new Date(Math.min(start + 6 * 86400000, end))
        .toISOString()
        .slice(0, 10);
      const weekSources = summarize(
        selected.filter(
          (r) => reportDate(r.createdAt) >= weekFrom && reportDate(r.createdAt) <= weekTo,
        ),
      );
      weeks.push({
        from: weekFrom,
        to: weekTo,
        sources: weekSources,
        counts: addCounts(weekSources.map((r) => r.counts)),
      });
    }
    const bySource = summarize(selected);
    return {
      plan,
      sources: bySource,
      counts: addCounts(bySource.map((r) => r.counts)),
      weeks,
    };
  });
}
