import {
  probationEvaluationCurrent,
  probationHrAssessmentCurrent,
  type Data,
} from "../../../shared/domain";

export const onboardingEvaluationStages: Record<string, string> = {
  inactive: "Chưa kích hoạt",
  report: "Chờ báo cáo",
  department: "Chờ Trưởng phòng",
  hr: "Chờ HR",
  decision: "Chờ quyết định",
  decided: "Đã quyết định",
};
export function onboardingEvaluationStage(data: Data): string {
  if (data.probationDecision) return "decided";
  if (data.probationWorkflowVersion !== 1) return "inactive";
  if (
    (data.probationReports?.length || 0) <=
    (data.probationExtensions?.at(-1)?.reportCount ?? 0)
  )
    return "report";
  if (!probationEvaluationCurrent(data)) return "department";
  if (!probationHrAssessmentCurrent(data)) return "hr";
  return "decision";
}
