import { HrAssessmentForm } from "./HrAssessmentForm";
import { useEffect, useState } from "react";
import {
  probationTemplateCriteria,
  probationNarrativeFields,
  probationTemplateTotal,
  probationTemplateEvaluationSchema,
  probationTemplateHrSchema,
  probationRecommendationLabels,
  type RecordItem,
} from "../../../shared/domain";

export function TemplateEvaluationForm({
  record,
  busy,
  hr = false,
  onSave,
  onSaveDraft,
  readOnly = false,
}: {
  record: RecordItem;
  busy: boolean;
  hr?: boolean;
  readOnly?: boolean;
  onSaveDraft?: (data: any) => Promise<boolean>;
  onSave: (data: any) => Promise<boolean>;
}) {
  const createDraft = () => {
    const previous = hr
      ? record.data.probationHrAssessment
      : record.data.probationEvaluationDraft || record.data.probationEvaluation;
    if (previous?.formVersion === 2) {
      const schema = hr ? probationTemplateHrSchema : probationTemplateEvaluationSchema;
      const keys = Object.keys(schema.shape);
      return Object.fromEntries(keys.map((key) => [key, previous[key]]));
    }
    return hr
      ? {
          formVersion: 2,
          workAgreement: "",
          workReason: "",
          competencyAgreement: "",
          competencyReason: "",
          comments: "",
          recommendation: "",
        }
      : {
          formVersion: 2,
          ratings: probationTemplateCriteria.map(() => ({
            completion: "",
            classification: "",
            score: "",
          })),
          ...Object.fromEntries(probationNarrativeFields.map(([key]) => [key, ""])),
          overallRating: "",
          recommendation: "",
        };
  };
  const [draft, setDraft] = useState<Record<string, any>>(createDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    setDraft(createDraft());
    setErrors({});
  }, [record.id, record.version, hr]);
  const update = (key: string, value: any) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const select = (key: string, label: string, options: Array<[string, string]>) => (
    <label>
      {label}
      <select
        aria-label={label}
        required
        value={draft[key]}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">Chọn…</option>
        {options.map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </select>
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </label>
  );
  const textarea = (key: string, label: string, required = false) => (
    <label key={key}>
      {label}
      <textarea
        aria-label={label}
        rows={3}
        maxLength={3000}
        required={required}
        value={draft[key] || ""}
        onChange={(e) => update(key, e.target.value)}
      />
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </label>
  );
  return (
    <form
      className="probation-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const parsed = (
          hr ? probationTemplateHrSchema : probationTemplateEvaluationSchema
        ).safeParse(draft);
        if (!parsed.success) {
          setErrors(
            Object.fromEntries(
              parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
            ),
          );
          return;
        }
        setErrors({});
        await onSave(parsed.data);
      }}
    >
      <fieldset disabled={busy || readOnly}>
        <legend>
          {hr ? "Đánh giá của phòng Nhân sự" : "Đánh giá của đơn vị / quản lý trực tiếp"}
        </legend>
        {!hr && (
          <>
            <h4>Kết quả công việc trong giai đoạn thử việc</h4>
            <p>
              Hệ số cố định 1–3–2–2–2. Điểm trung bình = tổng (điểm × hệ số) / 10. Nhập
              điểm từng tiêu chí từ 0 đến 10 và chọn xếp loại chung.
            </p>
            {probationTemplateCriteria.map((criterion, i) => (
              <fieldset key={criterion.label}>
                <legend>
                  {i + 1}. {criterion.label} · Hệ số {criterion.weight}
                </legend>
                <p>Tiêu chuẩn hoàn thành: {criterion.target}</p>
                <label>
                  Mức độ hoàn thành
                  <select
                    required
                    aria-label={`Mức độ hoàn thành ${i + 1}`}
                    value={draft.ratings[i].completion}
                    onChange={(e) =>
                      update(
                        "ratings",
                        draft.ratings.map((r: any, j: number) =>
                          j === i ? { ...r, completion: e.target.value } : r,
                        ),
                      )
                    }
                  >
                    <option value="">Chọn…</option>
                    {(i === 4
                      ? [
                          ["yes", "Có"],
                          ["no", "Không"],
                        ]
                      : [
                          ["excellent", "Xuất sắc"],
                          ["good", "Tốt"],
                          ["average", "Trung bình"],
                        ]
                    ).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Xếp loại
                  <input
                    aria-label={`Xếp loại tiêu chí ${i + 1}`}
                    maxLength={100}
                    value={draft.ratings[i].classification || ""}
                    onChange={(e) =>
                      update(
                        "ratings",
                        draft.ratings.map((r: any, j: number) =>
                          j === i ? { ...r, classification: e.target.value } : r,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Điểm đạt (0–10)
                  <input
                    aria-label={`Điểm tiêu chí ${i + 1}`}
                    required
                    type="number"
                    min={0}
                    max={10}
                    step="0.1"
                    value={draft.ratings[i].score}
                    onChange={(e) =>
                      update(
                        "ratings",
                        draft.ratings.map((r: any, j: number) =>
                          j === i
                            ? {
                                ...r,
                                score:
                                  e.target.value === "" ? "" : Number(e.target.value),
                              }
                            : r,
                        ),
                      )
                    }
                  />
                </label>
                {errors[`ratings.${i}.score`] && (
                  <small className="field-error">{errors[`ratings.${i}.score`]}</small>
                )}
              </fieldset>
            ))}
            <p>
              Điểm trung bình:{" "}
              {draft.ratings.every((r: any) => typeof r.score === "number")
                ? `${probationTemplateTotal(draft)}/10`
                : "Chưa đủ điểm"}
            </p>
            {select(
              "overallRating",
              "Xếp loại chung",
              ["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"].map((label) => [label, label]),
            )}
            <h4>Đánh giá năng lực, phẩm chất và sự phù hợp</h4>
            {probationNarrativeFields.map(([key, label]) =>
              textarea(
                key,
                label,
                ![
                  "outstandingAbilities",
                  "trainingSupport",
                  "salaryProposal",
                  "notes",
                ].includes(key),
              ),
            )}
          </>
        )}
        {hr && (
          <>
            {select("workAgreement", "Kết quả công việc", [
              ["agree", "Đồng ý với đánh giá của đơn vị"],
              ["disagree", "Không đồng ý"],
            ])}
            {textarea(
              "workReason",
              "Lý do không đồng ý về kết quả công việc",
              draft.workAgreement === "disagree",
            )}
            {select("competencyAgreement", "Đánh giá năng lực", [
              ["agree", "Đồng ý"],
              ["disagree", "Không đồng ý"],
            ])}
            {textarea(
              "competencyReason",
              "Nội dung khác biệt về năng lực",
              draft.competencyAgreement === "disagree",
            )}
            {textarea("comments", "Nhận xét của bộ phận Nhân sự", true)}
          </>
        )}
        {select(
          "recommendation",
          hr ? "Đề xuất HR" : "Đề xuất của quản lý trực tiếp",
          Object.entries(probationRecommendationLabels),
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert">Vui lòng kiểm tra các trường trong biểu mẫu.</p>
        )}
        {!hr && !readOnly && onSaveDraft && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={async () => {
              setErrors({});
              await onSaveDraft(draft);
            }}
          >
            Lưu nháp
          </button>
        )}
        {!readOnly && (
          <button className="btn primary" disabled={busy}>
            {hr ? "Lưu đánh giá HR" : "Gửi HR"}
          </button>
        )}
      </fieldset>
    </form>
  );
}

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
              {criterion.label} · Hệ số {criterion.weight}: {assessment.ratings[i].score}
              /10 ·{" "}
              {
                {
                  excellent: "Xuất sắc",
                  good: "Tốt",
                  average: "Trung bình",
                  yes: "Có",
                  no: "Không",
                }[assessment.ratings[i].completion as string]
              }
              {assessment.ratings[i].classification &&
                ` · Xếp loại: ${assessment.ratings[i].classification}`}
            </p>
          ))}
          <p>
            Điểm trung bình: {assessment.total}/10 · Xếp loại chung:{" "}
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
