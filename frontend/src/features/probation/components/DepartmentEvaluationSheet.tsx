import { useEffect, useId, useState, type ReactNode } from "react";
import { Send } from "lucide-react";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import {
  probationTemplateCriteria,
  probationNarrativeFields,
  probationTemplateEvaluationSchema,
  probationTemplateDraftSchema,
  probationRecommendationLabels,
  type RecordItem,
} from "../../../shared/domain";
import "../../../styles/probation-evaluation.css";

const employeeFields = [
  ["name", "Nhân viên", "text"],
  ["birthDate", "Ngày tháng năm sinh", "date"],
  ["position", "Vị trí công việc", "text"],
  ["department", "Đơn vị công tác", "text"],
  ["probationMonths", "Thời gian thử việc (tháng)", "number"],
  ["probationStart", "Từ ngày", "date"],
  ["probationEnd", "Đến ngày", "date"],
  ["probationSalary", "Mức lương thử việc (VNĐ)", "number"],
  ["manager", "Người hướng dẫn / Quản lý trực tiếp", "text"],
] as const;

const requiredNarratives = new Set(
  probationNarrativeFields
    .filter(([key]) => !probationTemplateEvaluationSchema.shape[key].safeParse("").success)
    .map(([key]) => key),
);

export function DepartmentEvaluationSheet({
  record,
  assessment,
  employeeInfo,
  busy,
  onSave,
  onSaveDraft,
  onCancel,
  readOnly = false,
  submitBlockedReason,
  employeeSelector,
  formElementId,
  hideActions = false,
}: {
  record: RecordItem;
  assessment?: any;
  employeeInfo?: Record<string, any>;
  busy: boolean;
  readOnly?: boolean;
  submitBlockedReason?: string;
  employeeSelector?: (disabled: boolean) => ReactNode;
  formElementId?: string;
  hideActions?: boolean;
  onSaveDraft?: (data: any) => Promise<boolean>;
  onCancel?: () => void;
  onSave: (data: any) => Promise<boolean>;
}) {
  const formId = useId();
  const savedAssessment = assessment || record.data.probationEvaluation;
  const initialEmployeeInfo = () => {
    const fallback = {
      name: record.data.name,
      position: record.data.position,
      department: record.data.department,
      manager: record.data.managerName || record.data.manager,
      probationStart: record.data.startDate,
      probationEnd: record.data.probationDueOn,
    };
    return Object.fromEntries(
      employeeFields.map(([key, , type]) => {
        const value = [savedAssessment?.employeeInfo?.[key], employeeInfo?.[key], fallback[key as keyof typeof fallback]]
          .find(value => value !== "" && value != null);
        return [key, type === "date" ? String(value || "").slice(0, 10) : (value ?? "")];
      }),
    );
  };
  const createDraft = () => {
    const previous =
      assessment ||
      record.data.probationEvaluation ||
      record.data.probationEvaluationDraft;
    return {
      formVersion: 2,
      employeeInfo: initialEmployeeInfo(),
      ratings: probationTemplateCriteria.map((_, i) => ({
        completion: previous?.ratings?.[i]?.completion || "",
      })),
      ...Object.fromEntries(
        probationNarrativeFields.map(([key]) => [key, previous?.[key] || ""]),
      ),
      overallRating: previous?.overallRating || "",
      recommendation: previous?.recommendation || "",
    };
  };
  const [draft, setDraft] = useState<Record<string, any>>(createDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    setDraft(createDraft());
    setErrors({});
  }, [record.id, record.version, assessment]);
  useEffect(() => {
    const incoming = initialEmployeeInfo();
    setDraft((current) => ({
      ...current,
      employeeInfo: incoming,
    }));
  }, [employeeInfo]);
  const update = (key: string, value: any) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const updateRating = (index: number, key: string, value: string | number) =>
    setDraft((current) => ({
      ...current,
      ratings: current.ratings.map((rating: any, i: number) =>
        i === index ? { ...rating, [key]: value } : rating,
      ),
    }));
  // Employee information is read-only and snapshotted by the API. Legacy values
  // in that display must never prevent the manager from saving their answers.
  const evaluationData = () => {
    const { employeeInfo: _employeeInfo, ...answers } = draft;
    return answers;
  };
  const saveDraft = async () => {
    const parsed = probationTemplateDraftSchema.safeParse(evaluationData());
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join("."), issue.message])));
      return;
    }
    setErrors({});
    await onSaveDraft?.(parsed.data);
  };
  const narrative = (start: number, end: number) =>
    probationNarrativeFields.slice(start, end).map(([key, label]) => (
      <label className="form-field evaluation-narrative" key={key}>
        <span>{label}: {requiredNarratives.has(key) && <em className="evaluation-required-mark" aria-hidden="true">*</em>}</span>
        <textarea
          aria-label={label}
          rows={2}
          maxLength={3000}
          required={requiredNarratives.has(key)}
          value={draft[key] || ""}
          onChange={(e) => update(key, e.target.value)}
        />
        {errors[key] && <small className="field-error">{errors[key]}</small>}
      </label>
    ));

  return (
    <form
      id={formElementId}
      className="probation-form evaluation-sheet"
      aria-label="Đánh giá của đơn vị / quản lý trực tiếp"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || readOnly) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (submitter?.value === "draft" && onSaveDraft) {
          await saveDraft();
          return;
        }
        if (submitBlockedReason) return;
        const parsed = probationTemplateEvaluationSchema.safeParse(evaluationData());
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
      <fieldset className="evaluation-sheet-fields" disabled={busy || readOnly}>
        <legend className="evaluation-sr-only">
          Đánh giá của đơn vị / quản lý trực tiếp
        </legend>
        <section className="evaluation-employee-fields" aria-label="Thông tin nhân viên">
          <h4 className="form-section">Thông tin nhân viên</h4>
          <p className="evaluation-employee-hint">Thông tin được lấy từ hồ sơ nhân viên và offer, chỉ dùng để đối chiếu.</p>
          <div className="form-grid">
            {employeeFields.map(([key, label, type]) => (
              <label className="form-field" key={key}>
                <span>{label}: {key === "name" && employeeSelector && <em className="evaluation-required-mark" aria-hidden="true">*</em>}</span>
                {key === "name" && employeeSelector ? employeeSelector(busy || readOnly) : <input
                  aria-label={label}
                  type={type}
                  disabled
                  maxLength={type === "text" ? 300 : undefined}
                  min={
                    type === "number"
                      ? 0
                      : key === "probationEnd"
                        ? draft.employeeInfo.probationStart || undefined
                        : undefined
                  }
                  max={
                    key === "probationMonths"
                      ? 120
                      : key === "probationSalary"
                        ? 1e12
                        : undefined
                  }
                  step={type === "number" ? "any" : undefined}
                  value={draft.employeeInfo[key]}
                />}
                {errors[`employeeInfo.${key}`] && (
                  <small className="field-error">{errors[`employeeInfo.${key}`]}</small>
                )}
              </label>
            ))}
          </div>
        </section>
        <h3 className="evaluation-department-heading">
          Đánh giá của đơn vị / quản lý trực tiếp
        </h3>
        <section>
          <h4 className="form-section">1. Kết quả công việc trong giai đoạn thử việc</h4>
          <div
            className="evaluation-criteria-list"
            role="group"
            aria-label="Các tiêu chí đánh giá công việc"
          >
            {probationTemplateCriteria.map((criterion, i) => (
              <article className="evaluation-criterion" key={criterion.label}>
                <div className="score-field-header">
                  <h5 className="score-field-label">
                    {i + 1}. {criterion.label} <em className="evaluation-required-mark" aria-hidden="true">*</em>
                  </h5>
                </div>
                <p className="evaluation-criterion-target">
                  {criterion.target} · Hệ số {criterion.weight}
                </p>
                <fieldset className="evaluation-completion">
                  <legend className="evaluation-sr-only">Mức độ hoàn thành {i + 1}</legend>
                  <div className="score-rating-group">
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
                      <label
                        className={`score-rating-btn ${draft.ratings[i].completion === value ? "active" : ""}`}
                        key={value}
                      >
                        <input
                          type="radio"
                          name={`${formId}-completion-${i}`}
                          value={value}
                          required
                          checked={draft.ratings[i].completion === value}
                          onChange={() => updateRating(i, "completion", value)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                  {errors[`ratings.${i}.completion`] && (
                    <small className="field-error">
                      {errors[`ratings.${i}.completion`]}
                    </small>
                  )}
                </fieldset>
              </article>
            ))}
          </div>
          <div className="evaluation-overall-rating">
            <div className="form-field">
              <span>Xếp loại chung <em className="evaluation-required-mark" aria-hidden="true">*</em></span>
              <CustomSelect
                ariaLabel="Xếp loại chung"
                placeholder="Chọn xếp loại chung"
                value={draft.overallRating}
                onChange={value => update("overallRating", value)}
                disabled={busy || readOnly}
                options={["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"].map(label => ({ value: label, label }))}
              />
              {errors.overallRating && <small className="field-error">{errors.overallRating}</small>}
            </div>
          </div>
        </section>
        <section>
          <h4 className="form-section">2. Đánh giá năng lực và phẩm chất cá nhân</h4>
          <div className="evaluation-narratives">{narrative(0, 4)}</div>
        </section>
        <section>
          <h4 className="form-section">3. Nhận xét tổng quát về sự phù hợp</h4>
          <div className="evaluation-narratives">{narrative(4, 10)}</div>
        </section>
        <section>
          <h4 className="form-section">4. Đề xuất của quản lý trực tiếp</h4>
          <div className="form-field">
            <span>Đề xuất của quản lý trực tiếp <em className="evaluation-required-mark" aria-hidden="true">*</em></span>
            <CustomSelect
              ariaLabel="Đề xuất của quản lý trực tiếp"
              placeholder="Chọn đề xuất"
              value={draft.recommendation}
              onChange={(value) => update("recommendation", value)}
              disabled={busy || readOnly}
              options={Object.entries(probationRecommendationLabels).map(([value, label]) => ({ value, label }))}
            />
            {errors.recommendation && <small className="field-error">{errors.recommendation}</small>}
          </div>
          {narrative(10, 12)}
          <div className="evaluation-signature">
            <strong>Quản lý trực tiếp / Trưởng đơn vị:</strong>{" "}
            <span>Người đánh giá</span>
            <p>{assessment?.by || draft.employeeInfo.manager || "—"}</p>
            {assessment?.at && (
              <small>Đã gửi: {new Date(assessment.at).toLocaleString("vi-VN")}</small>
            )}
          </div>
        </section>
      </fieldset>
      {Object.keys(errors).length > 0 && (
        <p className="error-box" role="alert">
          Vui lòng kiểm tra các trường trong biểu mẫu.
        </p>
      )}
      {!readOnly && (
        <>
          {submitBlockedReason && (
            <p className="notice" role="status">
              {submitBlockedReason}
            </p>
          )}
          {!hideActions && <div className="evaluation-form-actions modal-footer">
            {onCancel && <button type="button" className="btn" disabled={busy} onClick={onCancel}>Hủy</button>}
            {onSaveDraft && (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={saveDraft}
              >
                Lưu
              </button>
            )}
            <button className="btn primary" disabled={busy || !!submitBlockedReason}>
              <Send size={16} />
              {busy ? "Đang lưu…" : "Lưu và gửi HR"}
            </button>
          </div>}
        </>
      )}
    </form>
  );
}
