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
export const probationKpiSchema = z
  .object({
    task: z.string().trim().min(1, "Cần nhập công việc").max(500),
    target: z.string().trim().min(1, "Cần nhập chỉ tiêu").max(1000),
    weight: z.number().finite().min(1).max(100),
    result: z.string().trim().min(1, "Cần nhập kết quả").max(2000),
    completion: z.number().finite().min(0).max(100),
    notes: z.string().trim().max(2000),
  })
  .strict();
export type ProbationKpi = z.infer<typeof probationKpiSchema>;
export function probationKpiSummary(items: ProbationKpi[] = []) {
  const totalWeight = items.reduce((n, item) => n + item.weight, 0);
  return {
    count: items.length,
    totalWeight,
    weightedCompletion: totalWeight
      ? Math.round(
          (items.reduce((n, item) => n + item.weight * item.completion, 0) /
            totalWeight) *
            100,
        ) / 100
      : null,
  };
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
    kpis: z.array(probationKpiSchema).max(30).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.kpis?.length &&
      Math.abs(probationKpiSummary(data.kpis).totalWeight - 100) > 0.001
    )
      ctx.addIssue({
        code: "custom",
        path: ["kpis"],
        message: "Tổng trọng số KPI phải bằng 100%",
      });
  });
export type ProbationEvaluationDraft = z.infer<typeof probationEvaluationSchema>;
export const probationHrAssessmentSchema = z
  .object({
    score0: probationEvaluationSchema.shape.score0,
    score1: probationEvaluationSchema.shape.score1,
    score2: probationEvaluationSchema.shape.score2,
    score3: probationEvaluationSchema.shape.score3,
    strengths: probationEvaluationSchema.shape.strengths,
    improvements: probationEvaluationSchema.shape.improvements,
    recommendation: probationEvaluationSchema.shape.recommendation,
  })
  .strict();
export type ProbationHrAssessmentDraft = z.infer<typeof probationHrAssessmentSchema>;
export interface ProbationHrAssessment extends ProbationHrAssessmentDraft {
  by: string;
  at: string;
  total: number;
  reportCount: number;
  reportLocked?: boolean;
  departmentEvaluatedAt: string;
  departmentEvaluationVersion: number;
}
export interface ProbationEvaluation extends ProbationEvaluationDraft {
  version?: number;
  by: string;
  at: string;
  reportCount: number;
  reportLocked?: boolean;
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
  const evaluation = data.probationEvaluation;
  const reports = data.probationReports?.length ?? 0;
  if (!evaluation || evaluation.reportCount !== reports) return false;
  // The full manager sheet is a standalone assessment. An employee self-report
  // is optional, but any later report still invalidates its saved snapshot.
  if (evaluation.formVersion === 2) return !!evaluation.at;
  return (
    reports > 0 &&
    reports > (data.probationExtensions?.at(-1)?.reportCount ?? 0)
  );
}
export function probationHrAssessmentCurrent(data: Data): boolean {
  const assessment = data.probationHrAssessment;
  const evaluation = data.probationEvaluation;
  return (
    !!assessment &&
    probationEvaluationCurrent(data) &&
    !!evaluation.at &&
    assessment.reportCount === (data.probationReports?.length ?? 0) &&
    assessment.departmentEvaluatedAt === evaluation.at &&
    assessment.departmentEvaluationVersion === (evaluation.version ?? 0)
  );
}
export function probationState(data: Data, now = Date.now()): string {
  if (data.probationDecision?.effectiveDate > vietnamToday(now))
    return "Chờ hiệu lực quyết định";
  if (data.probationDecision?.outcome === "official") return "Nhân viên chính thức";
  if (data.probationDecision?.outcome === "terminated") return "Chấm dứt sau thử việc";
  if (data.probationExtensions?.length && !data.probationEvaluation)
    return "Đang gia hạn thời gian hội nhập";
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
  reportLocked?: boolean;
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
    reportLocked: !!data.probationEvaluation,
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
