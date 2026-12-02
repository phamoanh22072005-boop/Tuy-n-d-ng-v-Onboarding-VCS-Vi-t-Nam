import {
  probationHrAssessmentCurrent,
  type Data,
} from "../../../shared/domain";

export const onboardingEvaluationStages: Record<string, string> = {
  draft: "Nháp",
  pending: "Chờ kết luận",
  concluded: "Đã kết luận",
};
export function onboardingEvaluationStage(data: Data): string {
  if (data.probationDecision || probationHrAssessmentCurrent(data)) return "concluded";
  return data.probationEvaluation ? "pending" : "draft";
}
