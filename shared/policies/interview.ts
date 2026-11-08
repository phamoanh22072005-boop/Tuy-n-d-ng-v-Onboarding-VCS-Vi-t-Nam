import type { RecordItem } from "../types/index.js";
export const interviewDecisions = [
  "Phù hợp – Đề xuất tuyển dụng",
  "Cân nhắc – Đánh giá thêm",
  "Chưa phù hợp – Không đề xuất tuyển dụng",
] as const;
export type InterviewDecision = (typeof interviewDecisions)[number];
export interface EvaluationSummary {
  count: number;
  total: number;
  average: number | null;
  items: {
    id: string;
    version: number;
    code: string;
    interviewer: string;
    round: string;
    score: number;
    result: string;
  }[];
}
export function summarizeEvaluations(records: RecordItem[]): EvaluationSummary {
  const items = records
    .filter((r) => r.module === "evaluations" && r.status === "Đã hoàn thành")
    .map((r) => ({
      id: r.id,
      version: r.version,
      code: r.code,
      interviewer: r.data.interviewer,
      round: r.data.round,
      score: Array.from({ length: 15 }, (_, i) =>
        Number(r.data[`score${i}`] || 0),
      ).reduce((a, b) => a + b, 0),
      result: r.data.result,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const total = items.reduce((n, r) => n + r.score, 0);
  return {
    count: items.length,
    total,
    average: items.length ? Math.round((total / items.length) * 100) / 100 : null,
    items,
  };
}
/** datetime-local values use the company's Asia/Ho_Chi_Minh time zone. */
export function interviewTimestamp(value: string): number {
  return Date.parse(
    value.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(value)
      ? value
      : `${value.length === 16 ? value + ":00" : value}+07:00`,
  );
}
export function replyDeadline(data: RecordItem["data"]): number {
  return Math.min(
    interviewTimestamp(data.scheduledAt),
    data.responseDeadline ? interviewTimestamp(data.responseDeadline) : Infinity,
  );
}
