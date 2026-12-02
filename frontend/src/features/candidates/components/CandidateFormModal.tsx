import { useState, useEffect, useRef, useMemo } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  X,
  Upload,
  UserPlus,
  Pencil,
  BriefcaseBusiness,
  Building2,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  Loader2,
  Check,
  Plus,
  FileText,
  Sparkles,
  Trash2,
  User,
  BookOpen,
  Share2,
  CalendarDays,
} from "lucide-react";
import { api } from "../../../lib/api";
import { useToast } from "../../../stores/toast.store";
import { departments } from "../../../shared/domain";
import { candidateStatuses } from "../../../shared/policies/candidate-workflow";
import type { RecordItem } from "../../../shared/domain";
import { defaultJobSkills } from "../../careers/lib/skills";
import { CustomSelect } from "../../../components/ui/CustomSelect";

export function CandidateFormModal({
  record,
  onClose,
  onSaved,
}: {
  record?: RecordItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const showToast = useToast((s) => s.show);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState<{ id: string; name: string; code: string }[]>([]);

  // Form states
  const [name, setName] = useState(record?.data.name || "");
  const [position, setPosition] = useState(record?.data.position || "Frontend Developer");
  const [department, setDepartment] = useState(
    record?.data.department || departments[2] || departments[0],
  );
  const [planId, setPlanId] = useState(record?.data.planId || "");
  const [source, setSource] = useState(record?.data.source || "Website VCS");
  const [gender, setGender] = useState(record?.data.gender || "Nam");
  const [birthDate, setBirthDate] = useState(record?.data.birthDate || "2000-01-01");
  const [phone, setPhone] = useState(record?.data.phone || "");
  const [email, setEmail] = useState(record?.data.email || "");
  const [address, setAddress] = useState(record?.data.address || "Hà Nội");
  const [school, setSchool] = useState(record?.data.school || "");
  const [specialty, setSpecialty] = useState(record?.data.specialty || "");
  const [skills, setSkills] = useState(record?.data.skills || "");
  const [cvFile, setCvFile] = useState(record?.data.cvFile || "");
  const [cvFileName, setCvFileName] = useState("");

  // Load active recruitment plans
  useEffect(() => {
    api<RecordItem[]>("/records/plans")
      .then((data) => {
        if (Array.isArray(data)) {
          setPlans(
            data.map((p) => ({
              id: p.id,
              name: p.data.name || p.code,
              code: p.code,
            })),
          );
        }
      })
      .catch(() => {});
  }, []);

  // Standard positions
  const presetPositions = [
    "Frontend Developer",
    "Backend Developer",
    "Business Analyst",
    "Chuyên viên Nhân sự",
    "Chuyên viên Kế toán",
    "Chuyên viên CSKH",
    "Thực tập sinh triển khai phần mềm",
  ];

  // Quick skill suggestions based on position
  const suggestedSkills = defaultJobSkills[position]?.core || [
    "React",
    "TypeScript",
    "Node.js",
    "SQL cơ bản",
    "Agile / Scrum",
  ];

  const currentSkillsList = useMemo(
    () =>
      skills
        .split(/[,;]/)
        .map((s: string) => s.trim())
        .filter(Boolean),
    [skills],
  );

  const handleToggleSkill = (skill: string) => {
    if (currentSkillsList.includes(skill)) {
      const remaining = currentSkillsList.filter((s: string) => s !== skill);
      setSkills(remaining.join(", "));
    } else {
      const updated = currentSkillsList.length ? `${skills}, ${skill}` : skill;
      setSkills(updated);
    }
  };

  // Handle File Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      setError("");
      const formData = new FormData();
      formData.append("file", file);

      const res = await api<{ id: string; name: string }>("/files", {
        method: "POST",
        body: formData,
      });

      setCvFile(res.id);
      setCvFileName(file.name);
      showToast(`Đã tải lên tệp: ${file.name}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCvFile("");
    setCvFileName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Vui lòng nhập họ và tên ứng viên.");
      return;
    }
    if (!phone.trim()) {
      setError("Vui lòng nhập số điện thoại ứng viên.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (!address.trim()) {
      setError("Vui lòng nhập nơi ở hiện tại.");
      return;
    }

    try {
      setBusy(true);
      setError("");

      const payload = {
        name: name.trim(),
        position,
        department,
        planId: planId || undefined,
        source,
        gender,
        birthDate,
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        school: school.trim(),
        specialty: specialty.trim(),
        skills: skills.trim(),
        cvFile: cvFile || undefined,
      };

      if (record) {
        // Edit existing
        await api(`/records/candidates/${record.id}`, {
          method: "PUT",
          body: JSON.stringify({
            data: { ...record.data, ...payload },
            status: record.status,
            version: record.version,
          }),
        });
        showToast("Đã cập nhật hồ sơ ứng viên thành công!");
      } else {
        // Create new
        await api("/records/candidates", {
          method: "POST",
          body: JSON.stringify({
            data: { ...payload, fit: 80 },
            status: candidateStatuses.screening,
          }),
        });
        showToast("Đã thêm mới hồ sơ ứng viên thành công!");
      }

      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay custom-blur-overlay" />
        <Dialog.Content
          className="modal candidate-form-dialog"
          aria-describedby={undefined}
        >
          {/* Header */}
          <div className="candidate-form-head">
            <div className="head-left">
              <div className="form-icon-pill">
                {record ? <Pencil size={18} /> : <UserPlus size={18} />}
              </div>
              <div>
                <Dialog.Title className="form-title">
                  {record
                    ? `Chỉnh sửa hồ sơ: ${record.data.name || record.code}`
                    : "Thêm mới hồ sơ ứng viên"}
                </Dialog.Title>
                <Dialog.Description className="form-desc">
                  {record
                    ? `Mã hồ sơ: ${record.code}`
                    : "Nhập thông tin ứng viên và đính kèm CV ứng tuyển."}
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close className="icon-btn form-close-btn" aria-label="Đóng">
              <X size={20} />
            </Dialog.Close>
          </div>

          {/* Form Element */}
          <form onSubmit={handleSubmit} className="candidate-modal-form-element">
            {/* Two-Pane Body */}
            <div className="candidate-form-two-pane">
              {/* ============================================================
                  LEFT PANE (440px): CV FILE & CORE PERSONAL CONTACT INFO
                  ============================================================ */}
              <div className="form-pane-left">
                {error && (
                  <div className="form-error-callout" role="alert">
                    <span>{error}</span>
                  </div>
                )}

                {/* 1. TỆP CV ỨNG TUYỂN */}
                <div>
                  <div className="form-section-title">
                    <FileText size={15} />
                    <span>Hồ sơ CV đính kèm</span>
                  </div>

                  <div
                    className={`cv-drop-zone ${uploading ? "uploading" : ""} ${cvFile ? "has-file" : ""}`}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      style={{ display: "none" }}
                      onChange={handleFileUpload}
                    />

                    {uploading ? (
                      <div className="upload-state-loading">
                        <Loader2 size={24} className="spin-animation" />
                        <span>Đang tải tệp lên hệ thống...</span>
                      </div>
                    ) : cvFile ? (
                      <div className="upload-state-done">
                        <div className="upload-done-meta">
                          <Check size={20} className="text-success" />
                          <div>
                            <strong>{cvFileName || "Đã đính kèm tệp CV ứng viên"}</strong>
                            <p>Nhấp vào đây để chọn tệp khác thay thế.</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Gỡ tệp CV"
                          onClick={handleRemoveFile}
                        >
                          <Trash2 size={15} className="text-muted" />
                        </button>
                      </div>
                    ) : (
                      <div className="upload-state-empty">
                        <Upload size={22} className="upload-icon" />
                        <div>
                          <strong>Kéo thả tệp CV hoặc bấm để chọn tệp</strong>
                          <p>Định dạng PDF, DOC, DOCX (tối đa 10MB)</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {cvFile && (
                    <div className="cv-ai-autonote">
                      <Sparkles size={13} />
                      <span>
                        Jev AI & Gemini sẵn sàng tự động đối chiếu sau khi lưu hồ sơ.
                      </span>
                    </div>
                  )}
                </div>

                {/* 2. THÔNG TIN CÁ NHÂN & LIÊN LẠC */}
                <div>
                  <div className="form-section-title">
                    <User size={15} />
                    <span>Thông tin cá nhân & Liên lạc</span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {/* Họ và tên */}
                    <div className="form-ctrl-group">
                      <label>
                        Họ và tên ứng viên <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <User size={14} className="field-icon" />
                        <input
                          type="text"
                          placeholder="Ví dụ: Nguyễn Văn An"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {/* Giới tính & Ngày sinh */}
                    <div className="form-two-col-grid">
                      <div className="form-ctrl-group">
                        <label>
                          Giới tính <span className="req">*</span>
                        </label>
                        <CustomSelect
                          ariaLabel="Giới tính"
                          value={gender}
                          onChange={setGender}
                          options={["Nam", "Nữ"]}
                        />
                      </div>

                      <div className="form-ctrl-group">
                        <label>
                          Ngày sinh <span className="req">*</span>
                        </label>
                        <div className="input-with-icon">
                          <CalendarDays size={14} className="field-icon" />
                          <input
                            type="date"
                            value={birthDate}
                            onChange={(e) => setBirthDate(e.target.value)}
                            onClick={(e) => {
                              try {
                                e.currentTarget.showPicker?.();
                              } catch {}
                            }}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Số điện thoại & Email */}
                    <div className="form-ctrl-group">
                      <label>
                        Số điện thoại <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <Phone size={14} className="field-icon" />
                        <input
                          type="tel"
                          placeholder="Ví dụ: 0912345678"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-ctrl-group">
                      <label>
                        Email liên hệ <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <Mail size={14} className="field-icon" />
                        <input
                          type="email"
                          placeholder="ungvien@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {/* Nơi ở hiện tại */}
                    <div className="form-ctrl-group">
                      <label>
                        Nơi ở hiện tại <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <MapPin size={14} className="field-icon" />
                        <input
                          type="text"
                          placeholder="Ví dụ: Hà Nội"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ============================================================
                  RIGHT PANE: RECRUITMENT POSITION & SKILLS
                  ============================================================ */}
              <div className="form-pane-right">
                {/* 1. VỊ TRÍ & KẾ HOẠCH TUYỂN DỤNG */}
                <div>
                  <div className="form-section-title">
                    <BriefcaseBusiness size={15} />
                    <span>Vị trí & Kế hoạch tuyển dụng</span>
                  </div>

                  <div className="form-two-col-grid">
                    <div className="form-ctrl-group">
                      <label>
                        Vị trí ứng tuyển <span className="req">*</span>
                      </label>
                      <CustomSelect
                        ariaLabel="Vị trí ứng tuyển"
                        value={position}
                        onChange={setPosition}
                        icon={BriefcaseBusiness}
                        options={presetPositions}
                      />
                    </div>

                    <div className="form-ctrl-group">
                      <label>
                        Phòng ban tiếp nhận <span className="req">*</span>
                      </label>
                      <CustomSelect
                        ariaLabel="Phòng ban tiếp nhận"
                        value={department}
                        onChange={setDepartment}
                        icon={Building2}
                        options={departments.map((d) => ({ value: d, label: d }))}
                      />
                    </div>

                    <div className="form-ctrl-group">
                      <label>Kế hoạch tuyển dụng liên kết</label>
                      <CustomSelect
                        ariaLabel="Kế hoạch tuyển dụng liên kết"
                        value={planId}
                        onChange={setPlanId}
                        options={[
                          { value: "", label: "Tuyển dụng tự do (Không liên kết)" },
                          ...plans.map((p) => ({
                            value: p.id,
                            label: `${p.code} — ${p.name}`,
                          })),
                        ]}
                      />
                    </div>

                    <div className="form-ctrl-group">
                      <label>Nguồn ứng tuyển</label>
                      <CustomSelect
                        ariaLabel="Nguồn ứng tuyển"
                        value={source}
                        onChange={setSource}
                        icon={Share2}
                        options={[
                          "Website VCS",
                          "TopCV",
                          "LinkedIn",
                          "VietnamWorks",
                          "Zalo",
                          "Facebook",
                          "Giới thiệu nội bộ",
                          "Khác",
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. HỌC VẤN & KỸ NĂNG */}
                <div>
                  <div className="form-section-title">
                    <GraduationCap size={15} />
                    <span>Học vấn & Kỹ năng chuyên môn</span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="form-two-col-grid">
                      <div className="form-ctrl-group">
                        <label>Trường đại học / Cao đẳng</label>
                        <div className="input-with-icon">
                          <GraduationCap size={14} className="field-icon" />
                          <input
                            type="text"
                            placeholder="Ví dụ: Đại học Bách Khoa Hà Nội"
                            value={school}
                            onChange={(e) => setSchool(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-ctrl-group">
                        <label>Chuyên ngành đào tạo</label>
                        <div className="input-with-icon">
                          <BookOpen size={14} className="field-icon" />
                          <input
                            type="text"
                            placeholder="Ví dụ: Công nghệ thông tin"
                            value={specialty}
                            onChange={(e) => setSpecialty(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Kỹ năng ứng viên & Gợi ý click-to-add */}
                    <div className="form-ctrl-group">
                      <label>Kỹ năng ứng viên (phân cách bằng dấu phẩy)</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: React, TypeScript, Node.js, SQL..."
                        value={skills}
                        onChange={(e) => setSkills(e.target.value)}
                      />
                      <div className="quick-skill-suggestions">
                        <span className="sugg-label">
                          Gợi ý kỹ năng theo vị trí (Click để chọn):
                        </span>
                        {suggestedSkills.map((s) => {
                          const isSelected = currentSkillsList.includes(s);
                          return (
                            <button
                              key={s}
                              type="button"
                              className={`sugg-chip ${isSelected ? "active" : ""}`}
                              onClick={() => handleToggleSkill(s)}
                            >
                              {isSelected ? <Check size={11} /> : <Plus size={11} />}
                              <span>{s}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer candidate-form-footer">
              <span className="footer-hint-text">
                * Các trường thông tin có dấu sao đỏ là bắt buộc nhập
              </span>

              <div className="footer-actions-cluster">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={onClose}
                  disabled={busy}
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  className="btn primary"
                  disabled={busy || uploading}
                >
                  {busy ? (
                    <>
                      <Loader2 size={15} className="spin-animation" />
                      <span>Đang lưu hồ sơ…</span>
                    </>
                  ) : (
                    <>
                      {record ? <Check size={15} /> : <UserPlus size={15} />}
                      <span>{record ? "Cập nhật hồ sơ" : "Lưu hồ sơ ứng viên"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
