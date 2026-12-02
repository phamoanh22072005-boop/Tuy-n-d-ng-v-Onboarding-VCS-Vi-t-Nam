import { useEffect, useState } from "react";
import {
  probationTemplateHrSchema,
  type RecordItem,
} from "../../../shared/domain";
import { CustomSelect } from "../../../components/ui/CustomSelect";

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
  formElementId,
  hideActions = false,
}: {
  record?: RecordItem;
  assessment?: any;
  busy?: boolean;
  readOnly?: boolean;
  onSave?: (data: any) => Promise<boolean>;
  formElementId?: string;
  hideActions?: boolean;
}) {
  const saved =
    assessment ||
    (!readOnly && record?.data.probationHrAssessmentDraft) ||
    record?.data.probationHrAssessment;
  const initial = () =>
    Object.fromEntries(
      Object.keys(emptyAssessment).map((key) => [
        key,
        saved?.formVersion === 2
          ? saved[key] ?? emptyAssessment[key as keyof typeof emptyAssessment]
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
    <div>
      <CustomSelect
        ariaLabel={label}
        placeholder={`Chọn ${label.toLowerCase()}`}
        value={draft[key] || ""}
        onChange={(value) => update(key, value)}
        disabled={busy || readOnly}
        options={options.map(([value, title]) => ({ value, label: title }))}
      />
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </div>
  );
  const narrative = (key: string, label: string, required = false) => (
    <label className="hr-assessment-narrative">
      <span>
        {label}
        {required && !readOnly && (
          <>
            {" "}
            <em className="evaluation-required-mark" aria-hidden="true">
              *
            </em>
          </>
        )}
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
      id={formElementId}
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
      {!readOnly && record?.data.probationHrAssessmentDraft && <p className="notice">Nhận xét đã lưu trước đây được giữ lại để bạn hoàn tất kết luận.</p>}
      <fieldset disabled={busy || readOnly}>
        <legend hidden>Đánh giá của phòng Nhân sự</legend>
        <section>
          <h5>
            1. Kết quả công việc{" "}
            {!readOnly && (
              <em className="evaluation-required-mark" aria-hidden="true">
                *
              </em>
            )}
          </h5>
          {choices("workAgreement", "Kết quả công việc", [
            ["agree", "Đồng ý với đánh giá của đơn vị"],
            ["disagree", "Không đồng ý (nêu lý do)"],
          ])}
          {draft.workAgreement === "disagree" &&
            narrative(
              "workReason",
              "Lý do không đồng ý về kết quả công việc",
              draft.workAgreement === "disagree",
            )}
        </section>
        <section>
          <h5>
            2. Đánh giá năng lực{" "}
            {!readOnly && (
              <em className="evaluation-required-mark" aria-hidden="true">
                *
              </em>
            )}
          </h5>
          {choices("competencyAgreement", "Đánh giá năng lực", [
            ["agree", "Đồng ý"],
            ["disagree", "Không đồng ý (nêu nội dung khác biệt)"],
          ])}
          {draft.competencyAgreement === "disagree" &&
            narrative(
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
          <h5>
            4. Đề xuất của bộ phận Nhân sự{" "}
            {!readOnly && (
              <em className="evaluation-required-mark" aria-hidden="true">
                *
              </em>
            )}
          </h5>
          {choices("recommendation", "Đề xuất của bộ phận Nhân sự", [
            ["pass", "Ký hợp đồng chính thức"],
            ["extend", "Gia hạn thời gian hội nhập"],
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
        {!readOnly && !hideActions && (
          <div className="row-actions">
            <button
              type="submit"
              className="btn primary"
              disabled={busy}
            >
              {busy ? "Đang lưu…" : "Lưu đánh giá HR"}
            </button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
