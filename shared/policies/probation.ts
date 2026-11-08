import { z } from "zod";
import type { Data } from "../types/index.js";
export const probationCriteria = [
  "Kết quả công việc",
  "Năng lực chuyên môn",
  "Phối hợp và giao tiếp",
  "Trách nhiệm và thích nghi",
] as const;
export const probationReportSchema = z
  .object({
    results: z.string().trim().min(1, "Cần ghi kết quả công việc").max(4000),
    difficulties: z.string().trim().max(2000).optional().default(""),
    proposals: z.string().trim().max(2000).optional().default(""),
  })
  .strict();
export type ProbationReportInput = z.input<typeof probationReportSchema>;
export type ProbationReportDraft = z.infer<typeof probationReportSchema>;
export interface ProbationReport extends ProbationReportDraft {
  id: string;
  at: string;
  source: "employee-link" | "hr-assisted";
  recordedBy?: string;
}
export const probationEvaluationSchema = z
  .object({
    score0: z.number().int().min(1).max(5),
    score1: z.number().int().min(1).max(5),
    score2: z.number().int().min(1).max(5),
    score3: z.number().int().min(1).max(5),
    strengths: z.string().trim().min(1, "Cần nhận xét điểm mạnh").max(3000),
    improvements: z
      .string()
      .trim()
      .min(1, "Cần nhận xét nội dung cần cải thiện")
      .max(3000),
    recommendation: z.enum(["pass", "fail"]),
  })
  .strict();
export type ProbationEvaluationDraft = z.infer<typeof probationEvaluationSchema>;
export interface ProbationEvaluation extends ProbationEvaluationDraft {
  by: string;
  at: string;
  reportCount: number;
  total: number;
}
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
  }, "Ngày không hợp lệ");
export const probationDecisionSchema = z
  .object({
    outcome: z.enum(["official", "terminated"]),
    reason: z.string().trim().min(1, "Cần ghi căn cứ quyết định").max(3000),
    effectiveDate: calendarDate,
    confirmed: z.literal(true),
  })
  .strict();
export type ProbationDecisionDraft = z.infer<typeof probationDecisionSchema>;
export interface ProbationDecision extends ProbationDecisionDraft {
  by: string;
  at: string;
}
export function vietnamToday(now = Date.now()) {
  return new Date(now + 7 * 3600000).toISOString().slice(0, 10);
}
export function probationDueDate(offer: Data): string {
  const value = offer.probationMonths === 0 ? offer.startDate : offer.probationEnd;
  return calendarDate.safeParse(value).success ? value : "";
}
export function probationEvaluationCurrent(data: Data): boolean {
  return (
    !!data.probationEvaluation &&
    (data.probationReports?.length || 0) > 0 &&
    data.probationEvaluation.reportCount === data.probationReports.length
  );
}
export function probationState(data: Data, now = Date.now()): string {
  if (data.probationDecision?.effectiveDate > vietnamToday(now))
    return "Chờ hiệu lực quyết định";
  if (data.probationDecision?.outcome === "official") return "Nhân viên chính thức";
  if (data.probationDecision?.outcome === "terminated") return "Chấm dứt sau thử việc";
  if (probationEvaluationCurrent(data)) return "Chờ HR quyết định";
  if (data.probationReports?.length) return "Chờ đánh giá thử việc";
  return "Chưa có báo cáo";
}
export interface PublicProbation {
  code: string;
  name: string;
  position: string;
  expiresAt: string;
  reportCount: number;
  reports: Array<Pick<ProbationReport, "results" | "difficulties" | "proposals" | "at">>;
  state: string;
  decision: null | { outcome: "official" | "terminated"; effectiveDate: string };
}
export function publicProbation(data: Data, code: string): PublicProbation {
  return {
    code,
    name: data.name,
    position: data.position,
    expiresAt: data.probationReportExpiresAt,
    reportCount: data.probationReports?.length || 0,
    reports: (data.probationReports || []).map((r: ProbationReport) => ({
      results: r.results,
      difficulties: r.difficulties,
      proposals: r.proposals,
      at: r.at,
    })),
    state: probationState(data),
    decision: data.probationDecision
      ? {
          outcome: data.probationDecision.outcome,
          effectiveDate: data.probationDecision.effectiveDate,
        }
      : null,
  };
}
