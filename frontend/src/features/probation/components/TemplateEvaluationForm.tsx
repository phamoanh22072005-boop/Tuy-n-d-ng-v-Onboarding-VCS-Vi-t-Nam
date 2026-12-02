import { HrAssessmentForm } from "./HrAssessmentForm";
import {
  probationTemplateCriteria,
  probationNarrativeFields,
  probationRecommendationLabels,
} from "../../../shared/domain";
export { DepartmentEvaluationSheet as TemplateEvaluationForm } from "./DepartmentEvaluationSheet";

export function TemplateAssessmentDetails({
  assessment,
  hr = false,
}: {
  assessment: any;
  hr?: boolean;
}) {
  if (hr) return <HrAssessmentForm assessment={assessment} readOnly />;
  return (
    <>
      {!hr && (
        <>
          {probationTemplateCriteria.map((criterion, i) => (
            <p key={criterion.label}>
              {criterion.label} ·{" "}
              {
                {
                  excellent: "Xuất sắc",
                  good: "Tốt",
                  average: "Trung bình",
                  yes: "Có",
                  no: "Không",
                }[assessment.ratings[i].completion as string]
              }
            </p>
          ))}
          <p>
            Xếp loại chung:{" "}
            {assessment.overallRating}
          </p>
          {probationNarrativeFields.map(([key, label]) =>
            assessment[key] ? (
              <p className="probation-text" key={key}>
                {label}: {assessment[key]}
              </p>
            ) : null,
          )}
        </>
      )}
      {hr && (
        <>
          <p>
            Kết quả công việc:{" "}
            {assessment.workAgreement === "agree" ? "Đồng ý" : "Không đồng ý"}
          </p>
          <p className="probation-text">{assessment.workReason}</p>
          <p>
            Đánh giá năng lực:{" "}
            {assessment.competencyAgreement === "agree" ? "Đồng ý" : "Không đồng ý"}
          </p>
          <p className="probation-text">{assessment.competencyReason}</p>
          <p className="probation-text">
            Nhận xét của bộ phận Nhân sự: {assessment.comments}
          </p>
        </>
      )}
      <p>Đề xuất: {probationRecommendationLabels[assessment.recommendation]}</p>
      <p>
        {assessment.by} · {new Date(assessment.at).toLocaleString("vi-VN")}
      </p>
    </>
  );
}
