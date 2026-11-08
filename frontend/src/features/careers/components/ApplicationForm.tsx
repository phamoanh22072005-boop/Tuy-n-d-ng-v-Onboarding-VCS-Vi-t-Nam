import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BriefcaseBusiness, Plus, X, Send, Sparkles, Check } from "lucide-react";
import { api } from "../../../lib/api";
import {
  moduleMap,
  dataSchema,
  type RecordItem,
  type Data,
} from "../../../shared/domain";
import { getJobSkillsData } from "../lib/skills";
import { CustomSelect } from "../../../components/ui/CustomSelect";

export function ApplicationForm({
  job,
  initialSkills = [],
  onSuccess,
}: {
  job: RecordItem;
  initialSkills?: string[];
  onSuccess: (code: string, confirmationEmail: string) => void;
}) {
  const [error, setError] = useState("");
  const [fileToken, setFileToken] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [consent, setConsent] = useState(false);
  const jobSkills = getJobSkillsData(job);
  const [skills, setSkills] = useState<string[]>(initialSkills);
  const [customSkill, setCustomSkill] = useState("");

  const form = useForm<Data>({
    resolver: zodResolver(dataSchema("candidates")) as any,
    defaultValues: {
      position: job.data.position,
      department: job.data.department,
      source: "Website VCS",
      name: "",
      phone: "",
      email: "",
      birthDate: "",
      gender: "",
      address: "",
      school: "",
      specialty: "",
      skills: "",
    },
  });

  const fields = moduleMap.candidates.fields.filter(
    (f) =>
      !["position", "department", "source", "fit", "notes", "skills", "planId"].includes(
        f.key,
      ),
  );

  const toggleSkill = (s: string) => {
    setSkills((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills((prev) => [...prev, trimmed]);
      setCustomSkill("");
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(async (data) => {
        try {
          setError("");
          if (!consent) throw new Error("Vui lòng đồng ý xử lý dữ liệu tuyển dụng.");
          if (!data.cvFile) throw new Error("Vui lòng tải CV.");
          const submissionData = {
            ...data,
            skills: skills.join(", "),
          };
          const result = await api("/public/apply", {
            method: "POST",
            body: JSON.stringify({
              jobId: job.id,
              data: submissionData,
              fileToken,
              consent,
            }),
          });
          onSuccess(result.code, result.confirmationEmail);
        } catch (e) {
          setError((e as Error).message);
        }
      })}
    >
      <div className="application-position">
        <BriefcaseBusiness size={19} />
        <span>
          Ứng tuyển vị trí <b>{job.data.position}</b> · {job.data.department}
        </span>
      </div>

      {/* Candidate Skill Selector */}
      <div className="application-skills-box">
        <label>
          <span className="skills-input-label">
            <Sparkles size={14} /> Kỹ năng sở trường của bạn:
          </span>
          <div className="app-selected-skills">
            {skills.map((s) => (
              <span key={s} className="app-skill-chip">
                {s}{" "}
                <button
                  type="button"
                  onClick={() => setSkills(skills.filter((x) => x !== s))}
                  aria-label={`Xóa ${s}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </label>

        <div className="app-skill-add-row">
          <>
            <input
              type="text"
              placeholder="Thêm kỹ năng khác (VD: Docker, Python...)"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomSkill();
                }
              }}
            />
            <FieldHelp
              field={{ type: "text", label: "Thêm kỹ năng khác (VD: Docker, Python...)" }}
            />
          </>
          <button type="button" className="btn btn-sm" onClick={addCustomSkill}>
            Thêm
          </button>
        </div>

        <div className="app-suggested-skills">
          <small>Gợi ý từ vị trí tuyển dụng:</small>
          <div className="app-suggest-chips">
            {jobSkills.core.map((s) => (
              <button
                type="button"
                key={s}
                className={`suggest-chip ${skills.includes(s) ? "chosen" : ""}`}
                onClick={() => toggleSkill(s)}
              >
                {skills.includes(s) ? <Check size={11} /> : <Plus size={11} />} {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="form-grid">
        {fields.map((field) => (
          <label
            className={`form-field ${field.type === "file" ? "detail-wide" : ""}`}
            key={field.key}
          >
            <span>
              {field.label} {(field.required || field.type === "file") && <em>*</em>}
            </span>
            {field.type === "select" ? (
              <CustomSelect
                ariaLabel={field.label}
                placeholder={`Chọn ${field.label.toLowerCase()}`}
                value={form.watch(field.key) || ""}
                onChange={(v) =>
                  form.setValue(field.key, v, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
                registered={form.register(field.key)}
                options={(field.options || []).map((o) => ({
                  value: o,
                  label: o,
                }))}
              />
            ) : field.type === "file" ? (
              <div className="file-field">
                <>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                    disabled={uploading}
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const file = input.files?.[0];
                      if (!file) return;
                      form.setValue("cvFile", "");
                      setFileToken("");
                      setFileName("");
                      try {
                        setUploading(true);
                        setError("");
                        if (file.size > 10 * 1024 * 1024)
                          throw new Error("File CV tối đa 10 MB. Vui lòng chọn file nhỏ hơn.");
                        if (!/\.(pdf|doc|docx|jpe?g|png|webp)$/i.test(file.name))
                          throw new Error("Chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG, WebP.");
                        const body = new FormData();
                        body.append("file", file);
                        const result = await api("/public/files", {
                          method: "POST",
                          body,
                        });
                        form.setValue("cvFile", result.id);
                        setFileToken(result.token);
                        setFileName(result.name);
                      } catch (err) {
                        setError((err as Error).message);
                      } finally {
                        input.value = "";
                        setUploading(false);
                      }
                    }}
                  />
                </>
                <small>
                  {uploading
                    ? "Đang tải CV…"
                    : fileName || "PDF / DOC / DOCX / JPG / PNG / WebP · Tối đa 10 MB"}
                </small>
              </div>
            ) : (
              <input type={field.type || "text"} {...form.register(field.key)} />
            )}
            <FieldHelp field={field} />
            {form.formState.errors[field.key] && (
              <small className="field-error">
                {String(form.formState.errors[field.key]?.message)}
              </small>
            )}
          </label>
        ))}
      </div>

      <label className="checkbox-label application-consent">
        <>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
        </>
        <span>
          Tôi đồng ý để VCS Việt Nam lưu trữ và xử lý thông tin, CV nhằm phục vụ tuyển
          dụng, bao gồm xử lý nội dung hồ sơ qua nhà cung cấp dịch vụ hỗ trợ tuyển dụng.
          Bộ phận tuyển dụng sẽ xem xét và liên hệ về các bước tiếp theo.
        </span>
      </label>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <div className="application-submit">
        <button
          type="submit"
          disabled={uploading || form.formState.isSubmitting || !consent}
          className="btn primary"
        >
          <Send size={16} />
          {form.formState.isSubmitting ? "Đang gửi hồ sơ…" : "Gửi hồ sơ ứng tuyển"}
        </button>
      </div>
    </form>
  );
}
