import { useEffect, useId, useState } from "react";
import { probationTemplateHrSchema, type RecordItem } from "../../../shared/domain";

const emptyAssessment = {
  formVersion: 2,
  workAgreement: "",
  workReason: "",
  competencyAgreement: "",
  competencyReason: "",
  comments: "",
  recommendation: "",
};

export function HrAssessmentForm({
  record,
  assessment,
  busy = false,
  readOnly = false,
  onSave,
}: {
  record?: RecordItem;
  assessment?: any;
  busy?: boolean;
  readOnly?: boolean;
  onSave?: (data: any) => Promise<boolean>;
}) {
  const prefix = useId();
  const saved = assessment || record?.data.probationHrAssessment;
  const initial = () =>
    Object.fromEntries(
      Object.keys(emptyAssessment).map((key) => [
        key,
        saved?.formVersion === 2
          ? saved[key]
          : emptyAssessment[key as keyof typeof emptyAssessment],
      ]),
    );
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    setDraft(initial());
    setErrors({});
  }, [record?.id, record?.version, assessment]);
  const update = (key: string, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const choices = (key: string, label: string, options: Array<[string, string]>) => (
    <div className="hr-assessment-choices" role="radiogroup" aria-label={label}>
      {options.map(([value, title]) => (
        <label key={value}>
          <input
            type="radio"
            name={`${prefix}-${key}`}
            value={value}
            checked={draft[key] === value}
            required={!readOnly}
            onChange={() => update(key, value)}
          />
          <span>{title}</span>
        </label>
      ))}
    </div>
  );
  const narrative = (key: string, label: string, required = false) => (
    <label className="hr-assessment-narrative">
      <span>
        {label}
        {required && !readOnly ? " *" : ""}
      </span>
      <textarea
        aria-label={label}
        rows={3}
        maxLength={3000}
        required={required && !readOnly}
        value={draft[key] || ""}
        onChange={(e) => update(key, e.target.value)}
      />
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </label>
  );
  return (
    <form
      className="probation-form hr-assessment-sheet"
      aria-label="Đánh giá của phòng Nhân sự"
      onSubmit={async (event) => {
        event.preventDefault();
        if (readOnly || busy || !onSave) return;
        const parsed = probationTemplateHrSchema.safeParse(draft);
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
      <h4>PHẦN II – ĐÁNH GIÁ CỦA PHÒNG NHÂN SỰ</h4>
      <fieldset disabled={busy || readOnly}>
        <legend hidden>Đánh giá của phòng Nhân sự</legend>
        <section>
          <h5>1. Kết quả công việc</h5>
          {choices("workAgreement", "Kết quả công việc", [
            ["agree", "Đồng ý với đánh giá của đơn vị"],
            ["disagree", "Không đồng ý (nêu lý do)"],
          ])}
          {narrative(
            "workReason",
            "Lý do không đồng ý về kết quả công việc",
            draft.workAgreement === "disagree",
          )}
        </section>
        <section>
          <h5>2. Đánh giá năng lực</h5>
          {choices("competencyAgreement", "Đánh giá năng lực", [
            ["agree", "Đồng ý"],
            ["disagree", "Không đồng ý (nêu nội dung khác biệt)"],
          ])}
          {narrative(
            "competencyReason",
            "Nội dung khác biệt về năng lực",
            draft.competencyAgreement === "disagree",
          )}
        </section>
        <section>
          <h5>3. Nhận xét của bộ phận Nhân sự</h5>
          {narrative("comments", "Nhận xét của bộ phận Nhân sự", true)}
        </section>
        <section>
          <h5>4. Đề xuất của bộ phận Nhân sự</h5>
          {choices("recommendation", "Đề xuất của bộ phận Nhân sự", [
            ["pass", "Ký hợp đồng chính thức"],
            ["extend", "Gia hạn thử việc"],
            ["fail", "Chấm dứt hợp đồng"],
          ])}
        </section>
        <div className="hr-assessment-signature">
          <strong>Trưởng phòng Nhân sự:</strong> <em>(Ký, ghi rõ họ tên)</em>
          {saved?.by && (
            <p>
              Người ghi nhận: {saved.by} · {new Date(saved.at).toLocaleString("vi-VN")}
            </p>
          )}
        </div>
        {!!Object.keys(errors).length && (
          <p role="alert">Vui lòng kiểm tra các trường trong biểu mẫu.</p>
        )}
        {!readOnly && (
          <button className="btn primary" disabled={busy}>
            Lưu đánh giá HR
          </button>
        )}
      </fieldset>
    </form>
  );
}
