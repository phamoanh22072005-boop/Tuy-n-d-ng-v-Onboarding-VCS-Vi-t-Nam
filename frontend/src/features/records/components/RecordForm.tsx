import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Send, CalendarDays, Clock } from "lucide-react";
import { api } from "../../../lib/api";
import { date, money } from "../../../lib/format";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import {
  roleLabels,
  jobDraftFromDescription,
  modules,
  dataSchema,
  location,
  evaluationCriteria,
  workingHours,
  type Module,
  type RecordItem,
  type Data,
  type Field,
} from "../../../shared/domain";
import { Modal } from "../../../components/ui/Modal";
import { activeDescriptionForPosition } from "../../../lib/job-description";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { formatInterviewerReviews } from "../lib/offer-review";
import { probationEndDate } from "../lib/probation-end-date";
import { CustomMultiSelect } from "../../../components/ui/CustomMultiSelect";
import { NumberInput } from "../../../components/ui/NumberInput";

const SCORE_OPTIONS = [
  { value: 1, label: "Không đáp ứng" },
  { value: 2, label: "Đáp ứng thấp" },
  { value: 3, label: "Đáp ứng yêu cầu" },
  { value: 4, label: "Tốt" },
  { value: 5, label: "Xuất sắc" },
];

export function RecordForm({
  config,
  record,
  onClose,
  onSaved,
  prefill,
}: {
  config: Module;
  record?: RecordItem;
  onClose: () => void;
  onSaved: () => void;
  prefill?: Data;
}) {
  const { user } = useAuth();
  const show = useToast((s) => s.show);
  const [refs, setRefs] = useState<Record<string, RecordItem[]>>({});
  const [users, setUsers] = useState<
    { id: string; name: string; email: string; department: string }[]
  >([]);
  const [roleOptions, setRoleOptions] = useState<{ code: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(
    record?.status || config.states?.[0] || "Bản nháp",
  );
  const [uploading, setUploading] = useState(false);
  const [savedRecord, setSavedRecord] = useState<RecordItem | undefined>(record);
  const [submitSend, setSubmitSend] = useState(false);
  const defaults: Data = {
    ...Object.fromEntries(
      config.fields.map((f) => [
        f.key,
        f.type === "multiselect"
          ? []
          : f.type === "checkbox"
            ? false
            : f.type === "number"
              ? config.key === "employeeFiles" && !f.required
                ? null
                : undefined
              : "",
      ]),
    ),
    department: user?.department,
    ...(config.key === "onboarding"
      ? Object.fromEntries(
          ["08:30?09:00", "09:00?09:30", "09:30?10:30", "14:00?14:30"].flatMap((t, i) => [
            [`time${i}`, t],
            [`required${i}`, true],
            [`place${i}`, ["Phòng họp", "Phòng IT", "Online", "Phòng HCNS"][i]],
          ]),
        )
      : {}),
    ...prefill,
    ...record?.data,
    ...(["jobs", "jobDescriptions"].includes(config.key) ? { workingHours } : {}),
    ...(config.key === "onboarding" && record
      ? { planName: record.data.planName || record.data.name }
      : {}),
    ...(config.key === "plans" && record
      ? {
          salaryMin: record.data.salaryMin ?? record.data.salary,
          salaryMax: record.data.salaryMax ?? record.data.salary,
        }
      : {}),
  };
  const form = useForm<Data>({
    resolver: zodResolver(dataSchema(config.key, !!record)) as any,
    defaultValues: defaults,
  });
  const [probationRate, setProbationRate] = useState(() =>
    defaults.salary > 0 && defaults.probationSalary != null
      ? String((defaults.probationSalary / defaults.salary) * 100)
      : "",
  );
  const officialSalary = form.watch("salary");
  const probationSalary = form.watch("probationSalary");
  const previousSalaryInputs = useRef(
    JSON.stringify([defaults.salary, probationRate]),
  );
  useEffect(() => {
    if (config.key !== "offers") return;
    const inputs = JSON.stringify([officialSalary, probationRate]);
    if (inputs === previousSalaryInputs.current) return;
    previousSalaryInputs.current = inputs;
    const rate = Number(probationRate);
    const amount =
      officialSalary != null && probationRate !== "" && Number.isFinite(rate) && rate >= 0 && rate <= 100
        ? Math.round((Number(officialSalary) * rate) / 100)
        : undefined;
    form.setValue("probationSalary", amount, { shouldDirty: true, shouldValidate: true });
  }, [config.key, officialSalary, probationRate, form]);
  const probationStart = form.watch("probationStart");
  const probationMonths = form.watch("probationMonths");
  const previousProbationInputs = useRef(
    record ? JSON.stringify([defaults.probationStart, defaults.probationMonths]) : null,
  );
  useEffect(() => {
    if (config.key !== "offers") return;
    const inputs = JSON.stringify([probationStart, probationMonths]);
    if (inputs === previousProbationInputs.current) return;
    previousProbationInputs.current = inputs;
    const end = probationEndDate(probationStart || "", probationMonths);
    form.setValue("probationEnd", end, { shouldDirty: true, shouldValidate: true });
  }, [config.key, probationStart, probationMonths, form]);
  useEffect(() => {
    if (config.key === "users")
      api("/roles")
        .then((rows) => setRoleOptions(rows.filter((r: any) => r.active)))
        .catch((e) => setError(e.message));
    if (
      ["plans", "offers", "interviews", "evaluations", "proposals"].includes(config.key)
    )
      api(`/records/${config.key}/form-options${config.key === "offers" && record ? `?recordId=${encodeURIComponent(record.id)}` : ""}`)
        .then((result) => {
          setUsers(result.users);
          setRefs((v) => ({ ...v, ...result.refs }));
          if (config.key === "offers") {
            const selected = form.getValues("candidateId");
            if (
              selected &&
              !result.refs.candidates?.some((item: RecordItem) => item.id === selected)
            ) {
              form.setValue("candidateId", "", { shouldValidate: true });
              setError(
                "Ứng viên đã chọn đã có offer hoặc chưa có kết luận Phù hợp của HR còn hiệu lực. Vui lòng chọn ứng viên phù hợp và chưa có offer.",
              );
            }
          }
        })
        .catch((e) => setError(e.message));
    for (const ref of [
      ...new Set(config.fields.map((f) => f.ref).filter(Boolean)),
    ] as string[])
      if (!(
        ["evaluations", "proposals"].includes(config.key) ||
        (config.key === "offers" && ref === "candidates")
      ))
        api<RecordItem[]>(`/records/${ref}`)
          .then((rows) =>
            setRefs((v) => ({
              ...v,
              [ref]: rows.filter(
                (r) => ref !== "proposals" || r.status === "Được chấp nhận",
              ),
            })),
          )
          .catch((e) => setError(e.message));
  }, [config.key]);
  const jobDescriptionId = form.watch("jobDescriptionId");
  const positionId = form.watch("positionId");
  const appliedJobDescription = useRef({
    positionId: record?.data.positionId || "",
    id: record?.data.jobDescriptionId || "",
  });
  useEffect(() => {
    if (config.key !== "jobs" || !refs.jobDescriptions) return;
    const chosen = activeDescriptionForPosition(refs.jobDescriptions, positionId);
    const nextId = chosen?.id || "";
    const previous = appliedJobDescription.current;
    form.setValue("jobDescriptionId", nextId, {
      shouldDirty: true,
      shouldValidate: true,
    });
    // Preserve edited content when opening an existing job with the same JD.
    if (previous.positionId === positionId && previous.id === nextId) return;
    appliedJobDescription.current = { positionId, id: nextId };
    const draft = jobDraftFromDescription(chosen?.data || {});
    for (const [key, value] of Object.entries(draft)) {
      // Position is the source selection, never overwrite it from an old JD.
      if (["positionId", "department"].includes(key)) continue;
      form.setValue(key, value, { shouldDirty: true, shouldValidate: true });
    }
  }, [config.key, positionId, refs.jobDescriptions]);
  useEffect(() => {
    const chosen = refs.positions?.find((r) => r.id === positionId);
    if (chosen)
      form.setValue("department", chosen.data.department, { shouldValidate: true });
  }, [positionId, refs.positions]);
  const planId = form.watch("planId");
  useEffect(() => {
    if (config.key !== "candidates") return;
    const chosen = refs.plans?.find((r) => r.id === planId);
    if (chosen) {
      form.setValue("position", chosen.data.position || "", { shouldValidate: true });
      form.setValue("department", chosen.data.department || "", { shouldValidate: true });
    }
  }, [planId, refs.plans]);
  const proposalId = form.watch("proposalId");
  const interviewId = form.watch("interviewId");
  useEffect(() => {
    if (config.key !== "plans") return;
    const chosen = refs.proposals?.find((r) => r.id === proposalId);
    for (const field of config.fields.filter((f) => f.readOnly))
      form.setValue(
        field.key,
        field.key === "proposalName"
          ? chosen?.data.name || ""
          : (chosen?.data[field.key] ?? ""),
      );
  }, [proposalId, refs.proposals]);
  useEffect(() => {
    if (config.key !== "evaluations") return;
    const chosen = refs.interviews?.find((r) => r.id === interviewId);
    for (const key of ["scheduledAt", "format", "round", "interviewerTitle"])
      form.setValue(key, chosen?.data[key] || "");
    if (chosen)
      form.setValue(
        "interviewer",
        ["DEPT_MANAGER", "INTERVIEWER"].includes(user!.role)
          ? user!.name
          : chosen.data.interviewerName || chosen.data.interviewer,
      );
  }, [interviewId, refs.interviews]);
  const candidateId = form.watch("candidateId");
  useEffect(() => {
    if (config.key === "evaluations") {
      const chosen = refs.candidates?.find((r) => r.id === candidateId);
      form.setValue("candidateCode", chosen?.code || "");
    }
    if (config.key === "employeeFiles" && refs.candidates) {
      const chosen = refs.candidates.find((r) => r.id === candidateId);
      form.setValue(
        "candidateCode",
        chosen?.code ||
          (candidateId === record?.data.candidateId ? record?.data.candidateCode : "") ||
          "",
      );
      form.setValue(
        "name",
        chosen?.data.name ||
          (candidateId === record?.data.candidateId ? record?.data.name : "") ||
          "",
      );
    }
  }, [candidateId, refs.candidates, config.key]);
  const interviewer = form.watch("interviewer");
  useEffect(() => {
    if (config.key === "interviews") {
      const chosen = users.find((u) => u.id === interviewer);
      if (chosen)
        form.setValue("interviewerEmail", chosen.email, { shouldValidate: true });
    }
  }, [interviewer, users, config.key]);
  useEffect(() => {
    if (config.key !== "offers") return;
    const controller = new AbortController();
    const chosen = refs.candidates?.find((r) => r.id === candidateId);
    form.setValue("position", chosen?.data.position || "");
    form.setValue("hrReview", "");
    form.setValue("interviewerReview", "");
    if (candidateId)
      api(`/candidates/${candidateId}/interview-summary`, { signal: controller.signal })
        .then((summary) => {
          if (controller.signal.aborted || form.getValues("candidateId") !== candidateId)
            return;
          form.setValue("hrReview", summary.decision?.notes || "");
          form.setValue("interviewerReview", formatInterviewerReviews(summary.items));
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(e.message);
        });
    return () => controller.abort();
  }, [candidateId, refs.candidates]);
  useEffect(() => {
    if (config.key !== "evaluations") return;
    const chosen = refs.interviews?.find(
      (item) => item.id === form.getValues("interviewId"),
    );
    if (chosen && chosen.data.candidateId !== candidateId)
      form.setValue("interviewId", "");
  }, [candidateId, refs.interviews]);
  const documentWorkflow =
    config.key === "employeeFiles" &&
    (!record || record.data.documentWorkflowVersion === 1);
  const probationWorkflow =
    config.key === "onboarding" &&
    (!record || record.data.probationWorkflowVersion === 1);
  const handoverWorkflow =
    config.key === "onboarding" && (!record || record.data.handoverWorkflowVersion === 1);
  const orderedFields = config.key === "offers"
    ? config.fields.flatMap((field) => {
        if (field.key === "salary") return [];
        if (field.key === "probationSalary") {
          const salaryField = config.fields.find((item) => item.key === "salary")!;
          return [
            { ...salaryField, label: "Lương chính thức Gross (VNĐ)" },
            { ...field, label: "Tỷ lệ lương thử việc (%)" },
          ];
        }
        return [field];
      })
    : config.fields;
  const fields = orderedFields.filter(
    (field) =>
      !(config.key === "candidates" && field.key === "notes") &&
      (!documentWorkflow || !/^doc\d+$/.test(field.key)) &&
      (!handoverWorkflow || !["task1", "owner1", "time1"].includes(field.key)),
  );
  const uploadFile = async (file: File, field: Field) => {
    try {
      setUploading(true);
      const body = new FormData();
      body.append("file", file);
      const uploaded = await api("/files", { method: "POST", body });
      form.setValue(field.key, uploaded.id, { shouldValidate: true });
      show(`Đã tải ${uploaded.name}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  const save = form.handleSubmit(async (data) => {
    try {
      setError("");
      const result = await api(
        `/records/${config.key}${savedRecord ? `/${savedRecord.id}` : ""}`,
        {
          method: savedRecord ? "PUT" : "POST",
          body: JSON.stringify({
            data,
            status,
            send: config.key === "evaluations" && submitSend,
            version: savedRecord?.version,
          }),
        },
      );
      if (config.approval) setSavedRecord(result);
      if (submitSend && config.approval)
        await api(`/records/${config.key}/${result.id}/transition`, {
          method: "POST",
          body: JSON.stringify({ action: "submit", version: result.version }),
        });
      show(
        submitSend
          ? config.key === "evaluations"
            ? "Đã lưu và gửi đánh giá cho HR."
            : "Đã lưu và gửi phê duyệt."
          : "Đã lưu thành công.",
      );
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  });
  let lastSection = "";
  return (
    <Modal
      open
      onClose={onClose}
      title={`${record ? "Chỉnh sửa" : "Thêm"} ${config.singular}`}
      description={
        record?.code || "Điền thông tin bên dưới. Các trường có dấu * là bắt buộc."
      }
      wide
    >
      <form onSubmit={save}>
        <div className="modal-body">
          {documentWorkflow && (
            <div className="notice">
              Tài liệu và tiến độ được quản lý trong chi tiết hồ sơ: nộp file, HR kiểm tra
              và xác nhận từng tài liệu.
            </div>
          )}
          {handoverWorkflow && (
            <div className="notice">
              Hoạt động Nhận thiết bị được cập nhật qua quy trình bàn giao trong chi tiết
              kế hoạch. Kết thúc hội nhập cần đủ hoạt động, hồ sơ đã xác nhận và cả thiết
              bị/tài khoản đã nhận; chưa đồng nghĩa kết luận thử việc.
            </div>
          )}
          {probationWorkflow && (
            <div className="notice">
              Trạng thái cuối thử việc chỉ thay đổi qua đánh giá phòng ban và quyết định
              HR trong chi tiết kế hoạch.
            </div>
          )}
          <div className="form-grid">
            {fields.map((field) => {
              const section = field.section || "Thông tin chung";
              const newSection = section !== lastSection;
              lastSection = section;
              const err = form.formState.errors[field.key];
              const isScoreField =
                (config.key === "evaluations" && /^score\d+$/.test(field.key)) ||
                (field.type === "number" && field.min === 1 && field.max === 5);
              const scoreVal = form.watch(field.key);
              const currentScore =
                scoreVal !== "" && scoreVal != null ? Number(scoreVal) : undefined;
              const registered = form.register(
                field.key,
                field.type === "number"
                  ? {
                      setValueAs: (v) =>
                        v === "" || v == null
                          ? config.key === "employeeFiles" && !field.required
                            ? null
                            : undefined
                          : Number(String(v).replace(/,/g, "")),
                    }
                  : {},
              );
              return (
                <div
                  key={field.key}
                  style={
                    config.key === "plans" &&
                    ["salaryMin", "startDate", "applicationStart"].includes(field.key)
                      ? { gridColumn: "1" }
                      : undefined
                  }
                  className={`form-field ${field.type === "textarea" || newSection || isScoreField ? "section-start" : ""}`}
                >
                  {newSection && <h3 className="form-section">{section}</h3>}
                  {isScoreField ? (
                    <div className="score-rating-field">
                      <div className="score-field-header">
                        <span className="score-field-label">
                          {field.label} {field.required && <em>*</em>}
                        </span>
                        {currentScore != null && (
                          <span className="score-selected-badge">
                            Điểm: <strong>{currentScore}</strong>/5
                            {SCORE_OPTIONS.find((s) => s.value === currentScore)
                              ? ` · ${SCORE_OPTIONS.find((s) => s.value === currentScore)?.label}`
                              : ""}
                          </span>
                        )}
                      </div>
                      <div
                        className="score-rating-group"
                        role="radiogroup"
                        aria-label={field.label}
                      >
                        {SCORE_OPTIONS.map((opt) => {
                          const isSelected = currentScore === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              className={`score-rating-btn ${isSelected ? "active" : ""}`}
                              onClick={() => {
                                form.setValue(field.key, opt.value, {
                                  shouldValidate: true,
                                  shouldDirty: true,
                                });
                              }}
                              title={`${opt.value} - ${opt.label}`}
                            >
                              <span className="score-rating-val">{opt.value}</span>
                              <span className="score-rating-desc">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <label className={field.type === "checkbox" ? "checkbox-label" : ""}>
                    {field.type !== "checkbox" && (
                      <span className={config.key === "offers" && field.key === "probationSalary" ? "offer-probation-salary-label" : undefined}>
                        <span>{field.label} {field.required && <em>*</em>}</span>
                        {config.key === "offers" && field.key === "probationSalary" && (
                          <strong aria-live="polite">
                            {probationSalary != null ? money(probationSalary) : "—"}
                          </strong>
                        )}
                      </span>
                    )}
                    {config.key === "offers" && field.key === "probationSalary" ? (
                      <input
                        type="number"
                        aria-label={field.label}
                        min={0}
                        max={100}
                        step="any"
                        required
                        value={probationRate}
                        onChange={(event) => setProbationRate(event.target.value)}
                      />
                    ) : config.key === "jobs" && field.key === "jobDescriptionId" ? (
                      <input
                        readOnly
                        aria-label={field.label}
                        value={(() => {
                          const jd = refs.jobDescriptions?.find(
                            (r) => r.id === jobDescriptionId,
                          );
                          return jd ? `${jd.code} · ${jd.data.name}` : "";
                        })()}
                        placeholder={
                          !positionId
                            ? "Chọn vị trí tuyển dụng trước"
                            : !refs.jobDescriptions
                              ? "Đang tải JD/JS…"
                              : "Vị trí chưa có JD/JS đang sử dụng"
                        }
                      />
                    ) : field.readOnly ? (
                      <input
                        readOnly
                        value={
                          ["date", "datetime-local"].includes(field.type || "")
                            ? form.watch(field.key)
                              ? date(form.watch(field.key), field.type === "datetime-local")
                              : ""
                            : String(form.watch(field.key) ?? "")
                        }
                        aria-label={field.label}
                      />
                    ) : field.type === "textarea" ? (
                      <textarea
                        rows={3}
                        readOnly={
                          field.readOnly ||
                          (config.key === "offers" &&
                            ["hrReview", "interviewerReview"].includes(field.key))
                        }
                        {...registered}
                      />
                    ) : field.type === "multiselect" ? (
                      <CustomMultiSelect
                        ariaLabel={field.label}
                        placeholder={`Chọn ${field.label.toLowerCase()} áp dụng...`}
                        values={
                          Array.isArray(form.watch(field.key))
                            ? form.watch(field.key)
                            : []
                        }
                        onChange={(vals) =>
                          form.setValue(field.key, vals, {
                            shouldValidate: true,
                            shouldDirty: true,
                          })
                        }
                        options={
                          field.ref
                            ? (refs[field.ref] || [])
                                .filter(
                                  (r) =>
                                    field.ref !== "positions" ||
                                    r.status === "Đang sử dụng" ||
                                    record?.data[field.key]?.includes(r.id),
                                )
                                .map((r) => ({
                                  value: r.id,
                                  label: r.data.name,
                                  code: r.code,
                                  desc:
                                    r.status === "Ngừng sử dụng"
                                      ? "Ngừng sử dụng"
                                      : r.data.department || "",
                                  disabled:
                                    field.ref === "positions" &&
                                    r.status === "Ngừng sử dụng" &&
                                    !record?.data[field.key]?.includes(r.id),
                                }))
                            : (field.options || []).map((value) => ({
                                value,
                                label: value,
                              }))
                        }
                      />
                    ) : field.type === "select" ? (
                      <>
                        <CustomSelect
                          ariaLabel={field.label}
                          placeholder={`Chọn ${field.label.toLowerCase()}`}
                          value={
                            field.allowCustom &&
                            form.watch(field.key) &&
                            !field.options?.includes(form.watch(field.key))
                              ? "__other__"
                              : form.watch(field.key) || ""
                          }
                          onChange={(v) =>
                            form.setValue(
                              field.key,
                              v === "__other__" && field.allowCustom ? "Khác: " : v,
                              {
                                shouldValidate: true,
                                shouldDirty: true,
                              },
                            )
                          }
                          registered={registered}
                          options={
                            config.key === "users" && field.key === "role"
                              ? roleOptions.map((r) => ({ value: r.code, label: r.name }))
                              : config.key === "permissions" && field.key === "moduleKey"
                                ? modules.map((m) => ({ value: m.key, label: m.label }))
                                : ["plans", "interviews", "offers"].includes(
                                      config.key,
                                    ) &&
                                    ["owner", "interviewer", "manager"].includes(
                                      field.key,
                                    )
                                  ? users.map((u) => ({
                                      value: u.id,
                                      label: u.name,
                                      desc: `${u.department} · ${u.email}`,
                                    }))
                                  : field.ref
                                    ? (refs[field.ref] || [])
                                        .filter(
                                          (r) =>
                                            field.ref !== "positions" ||
                                            r.status === "Đang sử dụng",
                                        )
                                        .filter(
                                          (r) =>
                                            config.key !== "jobs" ||
                                            field.ref !== "plans" ||
                                            (r.status === "Được chấp nhận" &&
                                              (!r.data.positionId ||
                                                r.data.positionId === positionId)),
                                        )
                                        .filter(
                                          (r) =>
                                            config.key !== "interviews" ||
                                            field.ref !== "candidates" ||
                                            r.status === "Lên lịch phỏng vấn" ||
                                            r.id === record?.data.candidateId,
                                        )
                                        .filter(
                                          (r) =>
                                            config.key !== "employeeFiles" ||
                                            field.ref !== "candidates" ||
                                            r.status === "Chuẩn bị hội nhập" ||
                                            r.id === record?.data.candidateId,
                                        )
                                        .filter(
                                          (r) =>
                                            field.ref !== "interviews" ||
                                            r.data.candidateId === candidateId,
                                        )
                                        .map((r) => ({
                                          value: r.id,
                                          label: `${r.code} · ${r.data.name}`,
                                          desc: r.data.position || r.data.department,
                                        }))
                                    : [
                                        ...(field.options || []).map((o) => ({
                                          value: o,
                                          label: roleLabels[o] || o,
                                        })),
                                        ...(field.allowCustom
                                          ? [
                                              {
                                                value: "__other__",
                                                label: "Khác: ghi rõ",
                                              },
                                            ]
                                          : []),
                                      ]
                          }
                        />
                        {config.key === "evaluations" &&
                          field.key === "candidateId" &&
                          refs.candidates &&
                          refs.candidates.length === 0 && (
                            <small>
                              Bạn chưa được phân công phỏng vấn ứng viên nào.
                            </small>
                          )}
                        {config.key === "evaluations" &&
                          field.key === "interviewId" &&
                          candidateId &&
                          refs.interviews &&
                          !refs.interviews.some(
                            (interview) => interview.data.candidateId === candidateId,
                          ) && (
                            <small>
                              Ứng viên chưa có lịch phỏng vấn đã hoàn thành. Vui lòng
                              hoàn thành lịch phỏng vấn trước khi lập phiếu đánh giá.
                            </small>
                          )}
                        {field.allowCustom &&
                          form.watch(field.key) &&
                          !field.options?.includes(form.watch(field.key)) && (
                            <input
                              aria-label={`${field.label} - Khác`}
                              value={form.watch(field.key)}
                              maxLength={500}
                              onChange={(e) =>
                                form.setValue(field.key, e.target.value, {
                                  shouldValidate: true,
                                  shouldDirty: true,
                                })
                              }
                            />
                          )}
                      </>
                    ) : field.type === "number" && !/Year$/.test(field.key) ? (
                      <NumberInput
                        name={registered.name}
                        ref={registered.ref}
                        onBlur={registered.onBlur}
                        aria-label={field.label}
                        value={form.watch(field.key)}
                        onValueChange={value => form.setValue(field.key,
                          value === undefined && config.key === "employeeFiles" && !field.required ? null : value,
                          { shouldDirty: true, shouldValidate: true })}
                      />
                    ) : field.type === "file" ? (
                      <div className="file-field">
                        <>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                            onChange={(e) =>
                              e.target.files?.[0] && uploadFile(e.target.files[0], field)
                            }
                            disabled={uploading}
                          />
                        </>
                        <small>
                          {form.watch(field.key) ? (
                            <>
                              File đã tải lên ·{" "}
                              <a
                                href={`/api/files/${form.watch(field.key)}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Tải xuống
                              </a>
                            </>
                          ) : (
                            "Tối đa 10 MB · PDF, DOC, DOCX, JPG, PNG, WebP"
                          )}
                        </small>
                      </div>
                    ) : field.type === "checkbox" ? (
                      <>
                        <>
                          <input type="checkbox" {...registered} />
                        </>
                        <span>{field.label}</span>
                      </>
                    ) : ["date", "datetime-local", "month"].includes(field.type || "") ? (
                      <div className="date-input-wrap">
                        {field.type === "datetime-local" ? (
                          <Clock size={15} className="date-icon" />
                        ) : (
                          <CalendarDays size={15} className="date-icon" />
                        )}
                        <input
                          readOnly={field.readOnly}
                          type={field.type}
                          min={field.min}
                          max={field.max}
                          onClick={(e) => {
                            if (!field.readOnly) {
                              try {
                                e.currentTarget.showPicker?.();
                              } catch {}
                            }
                          }}
                          {...registered}
                        />
                      </div>
                    ) : (
                      <input
                        readOnly={
                          field.readOnly ||
                          (config.key === "interviews" &&
                            field.key === "interviewerEmail") ||
                          (config.key === "offers" && field.key === "position")
                        }
                        type={field.type || "text"}
                        min={field.min}
                        max={field.max}
                        autoComplete={
                          field.type === "password" ? "new-password" : undefined
                        }
                        {...registered}
                      />
                    )}
                  </label>
                  )}
                  {!isScoreField && <FieldHelp field={field} />}
                  {err && <small className="field-error">{String(err.message)}</small>}
                </div>
              );
            })}
            {!config.approval && !documentWorkflow && !probationWorkflow && config.key !== "evaluations" && (
              <label className="form-field">
                <span>Trạng thái</span>
                <CustomSelect
                  ariaLabel="Trạng thái"
                  value={status}
                  onChange={setStatus}
                  options={(config.states || [])
                    .filter(
                      (s) =>
                        config.key !== "interviews" ||
                        s !== "\u0110\u00e3 g\u1eedi th\u01b0 m\u1eddi" ||
                        record?.status === s,
                    )
                    .map((s) => ({
                      value: s,
                      label: s,
                    }))}
                />
              </label>
            )}
          </div>
          {config.key === "evaluations" && (
            <p className="notice">
              1 = Không đáp ứng · 2 = Đáp ứng thấp · 3 = Đáp ứng yêu cầu · 4 = Tốt · 5 =
              Xuất sắc
            </p>
          )}
          {config.key === "evaluations" && (
            <div className="score-summary">
              Tổng điểm:{" "}
              <b>
                {evaluationCriteria.reduce(
                  (n, _, i) => n + Number(form.watch(`score${i}`) || 0),
                  0,
                )}{" "}
                / 75
              </b>
            </div>
          )}
          {["proposals", "plans", "jobs", "jobDescriptions", "offers"].includes(
            config.key,
          ) && (
            <div className="location-note">
              <MapPin size={16} />
              {location}
            </div>
          )}
          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button
            className="btn"
            type="submit"
            onClick={() => setSubmitSend(false)}
            disabled={form.formState.isSubmitting || uploading}
          >
            Lưu{config.approval ? " bản nháp" : ""}
          </button>
          {(config.approval || config.key === "evaluations") && (
            <button
              className="btn primary"
              type="submit"
              onClick={() => setSubmitSend(true)}
              disabled={form.formState.isSubmitting || uploading}
            >
              <Send size={16} />
              {config.key === "evaluations" ? "Lưu và gửi HR" : "Lưu và gửi phê duyệt"}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
