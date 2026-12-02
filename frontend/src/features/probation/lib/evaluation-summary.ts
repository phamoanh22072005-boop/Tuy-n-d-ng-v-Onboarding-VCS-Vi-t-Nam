import {
  probationEvaluationCurrent,
  probationHrAssessmentCurrent,
  type RecordItem,
} from "../../../shared/domain";
import {
  onboardingEvaluationStage,
  onboardingEvaluationStages,
} from "./evaluation-stage";

export function onboardingEvaluationSummary(records: RecordItem[]) {
  const stages = Object.entries(onboardingEvaluationStages).map(([key, label]) => ({
    key,
    label,
    count: 0,
  }));
  const recommendations = [
    { key: "pass", label: "Tiếp nhận chính thức", department: 0, hr: 0 },
    { key: "extend", label: "Gia hạn hội nhập", department: 0, hr: 0 },
    { key: "fail", label: "Chấm dứt hợp đồng", department: 0, hr: 0 },
  ];
  for (const record of records) {
    const stage = stages.find(
      (item) => item.key === onboardingEvaluationStage(record.data),
    );
    if (stage) stage.count++;
    for (const item of recommendations) {
      if (
        probationEvaluationCurrent(record.data) &&
        record.data.probationEvaluation.recommendation === item.key
      )
        item.department++;
      if (
        probationHrAssessmentCurrent(record.data) &&
        record.data.probationHrAssessment.recommendation === item.key
      )
        item.hr++;
    }
  }
  return { stages, recommendations };
}
