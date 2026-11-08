import { useEffect, useState, useMemo } from "react";
import { employeeQuestionnaireFields } from "../../../shared/modules/employee-questionnaire";
import { api } from "../../../lib/api";
import { Brand } from "../../../components/Brand";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import {
  User,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Building,
  CreditCard,
  Phone,
  FileText,
  ChevronLeft,
  ChevronRight,
  Send,
  Sparkles,
  HelpCircle,
  Eye,
  Check,
} from "lucide-react";

const DEMO_DATA: Record<string, any> = {
  birthName: "Nguyễn Minh Anh",
  alternateName: "Minh Anh",
  identityNumber: "001201009876",
  identityIssuedOn: "2021-05-15",
  gender: "Nữ",
  maritalStatus: "Độc thân",
  birthDate: "2001-08-20",
  birthPlace: "Hà Nội",
  hometown: "Thái Bình",
  ethnicity: "Kinh",
  religion: "Không",
  personalPhone: "0912345678",
  personalEmail: "minhanh.nguyen@example.com",
  permanentAddress: "Số 15 ngõ 82 phố Kim Mã, Phường Kim Mã, Ba Đình, Hà Nội",
  currentAddress: "Phòng 402, Toà nhà Green Park, Phố Duy Tân, Cầu Giấy, Hà Nội",
  socialInsuranceNumber: "7912345678",
  personalTaxNumber: "8492019485",
  bankAccountOwner: "NGUYEN MINH ANH",
  bankAccountNumber: "19034829104018",
  bankName: "Techcombank",
  bankBranch: "Chi nhánh Thăng Long - Hà Nội",
  emergencyContact: "Nguyễn Văn Hùng (Bố) - 0988776655",
  emergencyRelationship: "Bố ruột",
  generalEducation: "12/12",
  highestTrainingLevel: "Đại học",
  trainingSchool: "Đại học Quốc gia Hà Nội",
  trainingSpecialty: "Công nghệ thông tin & Quản trị dữ liệu",
  degreeClassification: "Giỏi",
  graduationYear: 2023,
  professionalCertificate: "Có",
  professionalCertificateDetails:
    "Chứng chỉ AWS Certified Solutions Architect Associate (2024)",
  itCertificate: "Có",
  itCertificateDetails: "Tin học văn phòng nâng cao MOS (Word, Excel, PowerPoint Expert)",
  languageCertificate: "Có",
  languageCertificateDetails:
    "IELTS Academic 7.5 (Listening: 8.0, Reading: 8.0, Writing: 7.0, Speaking: 7.0)",
  otherCertificates: "Chứng chỉ Quản lý dự án Agile/Scrum Master (PSM I)",
  company1Name: "Công ty Cổ phần Công nghệ An Ninh Mạng Việt Nam",
  company1Duration: "1 - 2 năm",
  company1Title: "Nhân viên / Chuyên viên",
  company1MainTasks:
    "Tham gia phân tích nghiệp vụ, hỗ trợ khách hàng triển khai giải pháp phần mềm, phối hợp đội ngũ QA kiểm thử sản phẩm.",
  company1LeavingReason: "Thay đổi định hướng cá nhân",
};

interface StepConfig {
  id: number;
  title: string;
  shortTitle: string;
  description: string;
  icon: typeof User;
  keys: string[];
}

const STEPS: StepConfig[] = [
  {
    id: 1,
    title: "Thông tin cá nhân & Liên hệ",
    shortTitle: "Cá nhân",
    description: "Họ tên, CCCD, địa chỉ, tài khoản nhận lương",
    icon: User,
    keys: [
      "birthName",
      "alternateName",
      "birthDate",
      "gender",
      "maritalStatus",
      "birthPlace",
      "hometown",
      "ethnicity",
      "religion",
      "identityNumber",
      "identityIssuedOn",
      "personalPhone",
      "personalEmail",
      "permanentAddress",
      "currentAddress",
      "personalTaxNumber",
      "socialInsuranceNumber",
      "bankName",
      "bankBranch",
      "bankAccountNumber",
      "bankAccountOwner",
      "emergencyContact",
      "emergencyRelationship",
    ],
  },
  {
    id: 2,
    title: "Bằng cấp & Chứng chỉ",
    shortTitle: "Học vấn",
    description: "Trình độ cao nhất, bằng cấp và chứng chỉ",
    icon: GraduationCap,
    keys: [
      "generalEducation",
      "highestTrainingLevel",
      "trainingSchool",
      "trainingSpecialty",
      "degreeClassification",
      "graduationYear",
      "professionalCertificate",
      "professionalCertificateDetails",
      "itCertificate",
      "itCertificateDetails",
      "languageCertificate",
      "languageCertificateDetails",
      "otherCertificates",
    ],
  },
  {
    id: 3,
    title: "Kinh nghiệm làm việc & Xác nhận",
    shortTitle: "Kinh nghiệm",
    description: "Quá trình công tác và nộp thông tin",
    icon: Briefcase,
    keys: [
      "company1Name",
      "company1Duration",
      "company1Title",
      "company1MainTasks",
      "company1LeavingReason",
      "company2Name",
      "company2Duration",
      "company2Title",
      "company2MainTasks",
      "company2LeavingReason",
    ],
  },
];

const REQUIRED_KEYS = new Set([
  "birthName",
  "birthDate",
  "gender",
  "identityNumber",
  "identityIssuedOn",
  "personalPhone",
  "personalEmail",
  "permanentAddress",
  "currentAddress",
  "bankName",
  "bankAccountNumber",
  "bankAccountOwner",
  "emergencyContact",
  "emergencyRelationship",
  "highestTrainingLevel",
  "trainingSchool",
  "trainingSpecialty",
]);

export function EmployeeQuestionnairePage() {
  const [token, setToken] = useState(() => {
    const hash = window.location.hash.slice(1);
    if (/^[a-f0-9]{64}$/.test(hash)) {
      sessionStorage.setItem("vcs_eq_token", hash);
      return hash;
    }
    const saved = sessionStorage.getItem("vcs_eq_token");
    if (saved && /^[a-f0-9]{64}$/.test(saved)) {
      return saved;
    }
    return "";
  });

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, []);

  const [isDemoMode, setIsDemoMode] = useState(!token);
  const [manualToken, setManualToken] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [version, setVersion] = useState<number>(1);
  const [answers, setAnswers] = useState<Record<string, any>>(() => {
    const draftKey = `vcs_eq_draft_${token || "demo"}`;
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return !token ? DEMO_DATA : {};
  });

  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(token));
  const [draftSaved, setDraftSaved] = useState(false);
  const [agreed, setAgreed] = useState(false);

  // Field lookup map
  const fieldMap = useMemo(() => {
    const map = new Map<string, (typeof employeeQuestionnaireFields)[number]>();
    for (const f of employeeQuestionnaireFields) {
      map.set(f.key, f);
    }
    return map;
  }, []);

  // Request helper
  async function request(action: string, body: object) {
    return api<{ version: number; answers: Record<string, any>; message: string }>(
      `/public/employee-questionnaire/${action}`,
      {
        method: "POST",
        body: JSON.stringify({ token, ...body }),
      },
    );
  }

  // Load preview if token is present
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    request("preview", {})
      .then((data) => {
        setVersion(data.version);
        setAnswers(() => {
          const draftKey = `vcs_eq_draft_${token}`;
          let localDraft: Record<string, any> = {};
          try {
            const raw = localStorage.getItem(draftKey);
            if (raw) localDraft = JSON.parse(raw);
          } catch {}
          return { ...data.answers, ...localDraft };
        });
        setIsDemoMode(false);
      })
      .catch((e) => {
        setError(e.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  // Auto-save draft to localStorage
  useEffect(() => {
    const draftKey = `vcs_eq_draft_${token || "demo"}`;
    try {
      localStorage.setItem(draftKey, JSON.stringify(answers));
      setDraftSaved(true);
      const timer = setTimeout(() => setDraftSaved(false), 2000);
      return () => clearTimeout(timer);
    } catch {}
  }, [answers, token]);

  const updateAnswer = (key: string, val: any) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
  };

  // Active field keys across the 3 steps
  const activeKeys = useMemo(() => STEPS.flatMap((s) => s.keys), []);

  const filledCount = useMemo(() => {
    return activeKeys.filter((k) => {
      const v = answers[k];
      return v !== undefined && v !== null && v !== "" && v !== false;
    }).length;
  }, [answers, activeKeys]);

  const completionPercent = Math.round((filledCount / activeKeys.length) * 100);

  const getStepProgress = (step: StepConfig) => {
    const filled = step.keys.filter((k) => {
      const v = answers[k];
      return v !== undefined && v !== null && v !== "" && v !== false;
    }).length;
    return { filled, total: step.keys.length };
  };

  // Submit action
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 3) {
      setCurrentStep((s) => Math.min(3, s + 1));
      return;
    }

    if (!agreed) {
      setError("Vui lòng tích vào ô cam kết tính xác thực của thông tin trước khi nộp.");
      return;
    }

    if (isDemoMode) {
      setDone(
        "Chế độ xem trước (Demo Mode): Đã gửi thông tin giả lập thành công! Bộ phận HR đã tiếp nhận hồ sơ.",
      );
      return;
    }

    setBusy(true);
    setError("");
    try {
      const data = await request("submit", { version, answers });
      setDone(data.message || "Đã gửi thông tin thành công cho Bộ phận Nhân sự VCS.");
      try {
        sessionStorage.removeItem("vcs_eq_token");
        localStorage.removeItem(`vcs_eq_draft_${token}`);
      } catch {}
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Render form field with synchronized CustomSelect
  const renderField = (
    key: string,
    labelOverride?: string,
    placeholder?: string,
    colSpan?: "eq-col-full" | "",
    forcedRequired?: boolean,
  ) => {
    const field = fieldMap.get(key);
    if (!field) return null;

    const label = labelOverride || field.label;
    const isRequired =
      forcedRequired !== undefined ? forcedRequired : REQUIRED_KEYS.has(key);

    const hasOptions = Boolean(field.options && field.options.length > 0);
    const rawValue = answers[key] ?? "";
    const isCustomValue =
      field.allowCustom && Boolean(rawValue) && !field.options?.includes(rawValue);

    const selectOptions = hasOptions
      ? [
          ...field.options!.map((opt) => ({ value: opt, label: opt })),
          ...(field.allowCustom
            ? [{ value: "__custom__", label: "Khác (nhập chi tiết khác...)" }]
            : []),
        ]
      : [];

    return (
      <div key={key} className={`eq-field ${colSpan || ""}`}>
        <label htmlFor={key} className="eq-label">
          <span>
            {label}
            {isRequired && <span className="eq-req">*</span>}
          </span>
        </label>

        {field.type === "textarea" ? (
          <textarea
            id={key}
            className="eq-textarea"
            placeholder={placeholder || `Nhập ${label.toLowerCase()}...`}
            value={answers[key] ?? ""}
            onChange={(e) => updateAnswer(key, e.target.value)}
          />
        ) : hasOptions ? (
          <div>
            <CustomSelect
              ariaLabel={label}
              placeholder={placeholder || `-- Chọn ${label.toLowerCase()} --`}
              value={isCustomValue ? "__custom__" : rawValue}
              onChange={(val) => {
                if (val === "__custom__") {
                  updateAnswer(key, "Khác: ");
                } else {
                  updateAnswer(key, val);
                }
              }}
              options={selectOptions}
            />
            {field.allowCustom && (isCustomValue || rawValue === "__custom__") && (
              <input
                type="text"
                className="eq-input"
                style={{ marginTop: 8 }}
                placeholder="Vui lòng ghi rõ nội dung khác..."
                value={
                  rawValue.startsWith("Khác: ")
                    ? rawValue.slice(6)
                    : rawValue === "__custom__"
                      ? ""
                      : rawValue
                }
                onChange={(e) => updateAnswer(key, `Khác: ${e.target.value}`)}
              />
            )}
          </div>
        ) : (
          <input
            id={key}
            className="eq-input"
            type={
              field.type === "number"
                ? "number"
                : field.type === "date"
                  ? "date"
                  : field.type === "email"
                    ? "email"
                    : "text"
            }
            placeholder={placeholder || `Nhập ${label.toLowerCase()}...`}
            value={answers[key] ?? ""}
            onChange={(e) =>
              updateAnswer(
                key,
                field.type === "number"
                  ? e.target.value === ""
                    ? null
                    : Number(e.target.value)
                  : e.target.value,
              )
            }
          />
        )}
      </div>
    );
  };

  // Certificate toggle render helper
  const renderCertificateSection = (
    key: string,
    label: string,
    detailKey: string,
    detailLabel: string,
    detailPlaceholder: string,
  ) => {
    const hasCert = answers[key] === "Có";
    return (
      <div className="eq-col-full" style={{ marginBottom: 14 }}>
        <div className="eq-field">
          <label className="eq-label">
            <span>{label}</span>
          </label>
          <div className="eq-segment-row">
            <button
              type="button"
              className={`eq-segment-btn ${answers[key] === "Có" ? "active-yes" : ""}`}
              onClick={() => {
                updateAnswer(key, "Có");
              }}
            >
              <Check size={16} /> Có chứng chỉ
            </button>
            <button
              type="button"
              className={`eq-segment-btn ${answers[key] === "Không" ? "active-no" : ""}`}
              onClick={() => {
                updateAnswer(key, "Không");
                updateAnswer(detailKey, "");
              }}
            >
              Không
            </button>
          </div>
        </div>

        {hasCert && (
          <div className="eq-field" style={{ marginTop: 10 }}>
            <label htmlFor={detailKey} className="eq-label">
              <span>{detailLabel}</span>
            </label>
            <textarea
              id={detailKey}
              className="eq-textarea"
              placeholder={detailPlaceholder}
              value={answers[detailKey] ?? ""}
              onChange={(e) => updateAnswer(detailKey, e.target.value)}
            />
          </div>
        )}
      </div>
    );
  };

  // Success screen
  if (done) {
    return (
      <div className="eq-page">
        <header className="eq-header">
          <div className="eq-header-inner">
            <Brand />
            <div className="eq-header-badge">
              <ShieldCheck size={14} /> Hệ thống bảo mật VCS
            </div>
          </div>
        </header>

        <main className="eq-main">
          <div className="eq-success-card">
            <div className="eq-success-icon-wrap">
              <CheckCircle2 size={44} />
            </div>
            <h1 className="eq-success-title">Gửi thông tin thành công!</h1>
            <p className="eq-success-desc">
              Cảm ơn bạn đã hoàn thành phiếu thông tin nhân sự. Bộ phận Tuyển dụng & Đào
              tạo (HR) đã tiếp nhận dữ liệu và sẽ tiến hành đối soát, hoàn tất hồ sơ tiếp
              nhận nhân sự mới.
            </p>

            <div className="eq-next-steps">
              <div className="eq-next-title">Các bước chuẩn bị tiếp theo:</div>
              <ul className="eq-next-list">
                <li>
                  <span className="eq-next-num">1</span>
                  <span>
                    <b>Chuẩn bị giấy tờ gốc:</b> Vui lòng mang theo bản gốc/bản sao công
                    chứng CCCD, bằng cấp chuyên môn và tài liệu liên quan vào ngày nhận
                    việc đầu tiên để HR đối chiếu.
                  </span>
                </li>
                <li>
                  <span className="eq-next-num">2</span>
                  <span>
                    <b>Kiểm tra hộp thư điện tử:</b> HR sẽ gửi email lịch trình
                    Onboarding, thông tin quản lý trực tiếp và hướng dẫn nhận máy
                    tính/trang thiết bị làm việc.
                  </span>
                </li>
                <li>
                  <span className="eq-next-num">3</span>
                  <span>
                    <b>Hỗ trợ:</b> Nếu có bất kỳ điều chỉnh hoặc câu hỏi cần giải đáp, vui
                    lòng liên hệ trực tiếp với chuyên viên phụ trách tuyển dụng của bạn.
                  </span>
                </li>
              </ul>
            </div>

            <div className="eq-hr-contact">
              Công ty Cổ phần Công nghệ An Ninh Mạng Việt Nam (VCS) · Phòng Nhân sự
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="eq-page">
      {/* Top Navigation Bar */}
      <header className="eq-header">
        <div className="eq-header-inner">
          <Brand />
          <div className="eq-header-badge">
            <ShieldCheck size={14} /> Biểu mẫu Onboarding chính thức
          </div>
        </div>
      </header>

      <main className="eq-main">
        {/* Direct access / Demo mode alert */}
        {isDemoMode && !loading && (
          <div className="eq-alert eq-alert-info">
            <Sparkles size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <b>Chế độ xem trước giao diện biểu mẫu (Preview / Demo Mode):</b>
              <div style={{ marginTop: 4, color: "#0369a1" }}>
                Biểu mẫu hiện đang tải dữ liệu mẫu để bạn trải nghiệm và đánh giá toàn bộ
                giao diện. Để điền hồ sơ thật, mỗi ứng viên sẽ truy cập qua liên kết mã
                hoá riêng do HR gửi qua email.
              </div>
              <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="eq-btn eq-btn-secondary"
                  style={{ minHeight: 32, padding: "4px 12px", fontSize: 12 }}
                  onClick={() => setAnswers(DEMO_DATA)}
                >
                  <Eye size={14} /> Nạp lại dữ liệu mẫu
                </button>
                <button
                  type="button"
                  className="eq-btn eq-btn-secondary"
                  style={{ minHeight: 32, padding: "4px 12px", fontSize: 12 }}
                  onClick={() => setAnswers({})}
                >
                  Làm trống biểu mẫu
                </button>
              </div>

              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: 12, color: "#0369a1", fontWeight: 500 }}>
                  Hoặc nạp theo mã token cá nhân:
                </span>
                <input
                  type="text"
                  className="eq-input"
                  style={{ width: 280, minHeight: 32, padding: "4px 8px", fontSize: 12 }}
                  placeholder="Dán mã 64 ký tự hex..."
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value.trim())}
                />
                <button
                  type="button"
                  className="eq-btn eq-btn-primary"
                  style={{ minHeight: 32, padding: "4px 12px", fontSize: 12 }}
                  disabled={!/^[a-f0-9]{64}$/.test(manualToken)}
                  onClick={() => {
                    sessionStorage.setItem("vcs_eq_token", manualToken);
                    setToken(manualToken);
                  }}
                >
                  Tải hồ sơ thật
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error Notice */}
        {error && (
          <div className="eq-alert eq-alert-danger" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <b>Thông báo:</b> {error}
              {!isDemoMode && (
                <div style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="eq-btn eq-btn-secondary"
                    style={{ minHeight: 32, padding: "4px 12px", fontSize: 12 }}
                    onClick={() => {
                      setIsDemoMode(true);
                      setAnswers(DEMO_DATA);
                    }}
                  >
                    Chuyển sang chế độ xem trước (Demo)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hero Card */}
        <section className="eq-hero">
          <div className="eq-hero-eyebrow">
            <Sparkles size={13} className="eq-chip-icon" /> VCS TALENT · HỒ SƠ ỨNG VIÊN
            TIẾP NHẬN
          </div>
          <h1 className="eq-hero-title">Phiếu Thông Tin Nhân Viên Mới</h1>
          <p className="eq-hero-desc">
            Vui lòng điền và rà soát các thông tin dưới đây để Bộ phận Nhân sự (HR) chuẩn
            bị hồ sơ tiếp nhận, hợp đồng lao động và bàn giao trang thiết bị trước ngày
            làm việc đầu tiên của bạn tại VCS.
          </p>

          <div className="eq-hero-chips">
            <div className="eq-chip">
              <Clock size={14} className="eq-chip-icon" />
              <span>Hiệu lực liên kết: 7 ngày</span>
            </div>
            <div className="eq-chip">
              <ShieldCheck size={14} className="eq-chip-icon" />
              <span>Bảo mật dữ liệu cá nhân theo quy định VCS</span>
            </div>
            <div className="eq-chip">
              <CheckCircle2 size={14} className="eq-chip-icon" />
              <span>Tự động lưu bản nháp</span>
            </div>
          </div>
        </section>

        {/* Stepper Tabs (3 Steps) */}
        <nav className="eq-stepper-wrap" aria-label="Các bước điền phiếu thông tin">
          <div className="eq-stepper">
            {STEPS.map((s) => {
              const StepIcon = s.icon;
              const isActive = currentStep === s.id;
              const { filled, total } = getStepProgress(s);
              const isCompleted = filled >= Math.max(1, total * 0.6);

              return (
                <button
                  key={s.id}
                  type="button"
                  className={`eq-step-btn ${isActive ? "active" : ""} ${
                    isCompleted ? "completed" : ""
                  }`}
                  onClick={() => setCurrentStep(s.id)}
                >
                  <div className="eq-step-top">
                    <div className="eq-step-icon">
                      <StepIcon size={16} />
                    </div>
                    <span className="eq-step-badge">
                      {filled}/{total}
                    </span>
                  </div>
                  <div className="eq-step-title">{s.title}</div>
                  <div className="eq-step-sub">{s.shortTitle}</div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Overall Completion Progress */}
        <div className="eq-progress-card">
          <div className="eq-progress-info">
            <div className="eq-progress-pct">{completionPercent}%</div>
            <div className="eq-progress-text">
              Tiến độ hoàn thiện: <b>{filledCount}</b> / {activeKeys.length} trường thông
              tin
            </div>
          </div>
          <div className="eq-progress-track">
            <div
              className="eq-progress-fill"
              style={{ width: `${Math.min(100, completionPercent)}%` }}
            />
          </div>
        </div>

        {/* Main Interactive Form */}
        <form onSubmit={handleSubmit}>
          {/* STEP 1: Cá nhân & Liên hệ */}
          {currentStep === 1 && (
            <div>
              {/* Card 1: Thông tin cơ bản */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <User size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">1. Thông tin cá nhân cơ bản</h2>
                      <p className="eq-card-subtitle">
                        Họ tên, ngày sinh và thông tin hộ tịch theo giấy khai sinh
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "birthName",
                    "Họ và tên khai sinh",
                    "Ví dụ: Nguyễn Văn An",
                  )}
                  {renderField(
                    "alternateName",
                    "Tên gọi khác (nếu có)",
                    "Biệt danh, tên thường gọi",
                  )}
                </div>

                <div className="eq-grid-3" style={{ marginTop: 16 }}>
                  {renderField("birthDate", "Ngày sinh")}
                  {renderField("gender", "Giới tính")}
                  {renderField("maritalStatus", "Tình trạng hôn nhân")}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField("birthPlace", "Nơi sinh (tỉnh/thành phố)")}
                  {renderField(
                    "hometown",
                    "Quê quán",
                    "Xã/Phường, Huyện/Quận, Tỉnh/Thành",
                  )}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField("ethnicity", "Dân tộc")}
                  {renderField("religion", "Tôn giáo")}
                </div>
              </div>

              {/* Card 2: Giấy tờ tuỳ thân */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <FileText size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">2. Giấy tờ tuỳ thân</h2>
                      <p className="eq-card-subtitle">
                        Số CCCD / CMND hoặc Hộ chiếu còn hiệu lực của bạn
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "identityNumber",
                    "Số CCCD / CMND / Hộ chiếu",
                    "12 chữ số CCCD gắn chip",
                  )}
                  {renderField("identityIssuedOn", "Ngày cấp")}
                </div>
              </div>

              {/* Card 3: Thông tin liên lạc */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <Phone size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">3. Thông tin liên hệ & Cư trú</h2>
                      <p className="eq-card-subtitle">
                        Điện thoại, email và địa chỉ để công ty liên hệ và gửi hồ sơ
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "personalPhone",
                    "Số điện thoại cá nhân",
                    "Ví dụ: 0912345678",
                  )}
                  {renderField("personalEmail", "Email cá nhân", "name@example.com")}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "permanentAddress",
                    "Địa chỉ đăng ký thường trú (theo CCCD)",
                    "Ghi rõ số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố",
                    "eq-col-full",
                  )}
                  {renderField(
                    "currentAddress",
                    "Nơi ở hiện tại (chỗ ở thực tế hiện nay)",
                    "Ghi rõ số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố",
                    "eq-col-full",
                  )}
                </div>
              </div>

              {/* Card 4: Ngân hàng & Thuế / BHXH */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <CreditCard size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">
                        4. Tài khoản ngân hàng & Thuế / BHXH
                      </h2>
                      <p className="eq-card-subtitle">
                        Tài khoản phục vụ chi trả lương và thông tin nghĩa vụ bảo hiểm
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "personalTaxNumber",
                    "Mã số thuế cá nhân (nếu có)",
                    "10 chữ số mã số thuế",
                  )}
                  {renderField(
                    "socialInsuranceNumber",
                    "Số sổ BHXH (nếu có)",
                    "10 chữ số mã số BHXH",
                  )}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField("bankName", "Tên ngân hàng")}
                  {renderField(
                    "bankBranch",
                    "Chi nhánh ngân hàng",
                    "Ví dụ: Chi nhánh Thăng Long",
                  )}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "bankAccountNumber",
                    "Số tài khoản ngân hàng",
                    "Nhập số tài khoản",
                  )}
                  {renderField(
                    "bankAccountOwner",
                    "Tên chủ tài khoản (in hoa không dấu)",
                    "NGUYEN VAN AN",
                  )}
                </div>
              </div>

              {/* Card 5: Người liên hệ khẩn cấp */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <HelpCircle size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">5. Người liên hệ khi cần khẩn cấp</h2>
                      <p className="eq-card-subtitle">
                        Thông tin người thân để liên lạc trong các tình huống cần thiết
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "emergencyContact",
                    "Họ tên & Số điện thoại người liên hệ",
                    "Ví dụ: Nguyễn Văn Hùng (0988776655)",
                  )}
                  {renderField(
                    "emergencyRelationship",
                    "Mối quan hệ với người báo tin",
                    "Bố, Mẹ, Vợ, Chồng, Anh/Chị...",
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Học vấn & Chứng chỉ */}
          {currentStep === 2 && (
            <div>
              {/* Card 1: Học vấn */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <GraduationCap size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">
                        1. Trình độ đào tạo & Bằng cấp cao nhất
                      </h2>
                      <p className="eq-card-subtitle">
                        Thông tin văn hóa và bằng cấp chuyên môn cao nhất bạn đã tốt
                        nghiệp
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField("generalEducation", "Trình độ văn hóa")}
                  {renderField("highestTrainingLevel", "Trình độ đào tạo cao nhất")}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "trainingSchool",
                    "Nơi đào tạo (Trường cấp bằng)",
                    "Tên trường Đại học / Cao đẳng",
                  )}
                  {renderField(
                    "trainingSpecialty",
                    "Chuyên ngành đào tạo",
                    "Ví dụ: Kỹ thuật phần mềm, Quản trị kinh doanh...",
                  )}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField("degreeClassification", "Xếp loại bằng cấp")}
                  {renderField("graduationYear", "Năm tốt nghiệp", "Ví dụ: 2023")}
                </div>
              </div>

              {/* Card 2: Chứng chỉ */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <Sparkles size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">
                        2. Chứng chỉ chuyên môn, Tin học & Ngoại ngữ
                      </h2>
                      <p className="eq-card-subtitle">
                        Khai báo các chứng chỉ đã được cấp để cập nhật vào hồ sơ năng lực
                        nhân viên
                      </p>
                    </div>
                  </div>
                </div>

                {renderCertificateSection(
                  "professionalCertificate",
                  "Bạn có chứng chỉ chuyên môn liên quan đến công việc không?",
                  "professionalCertificateDetails",
                  "Tên chứng chỉ chuyên môn & Đơn vị cấp:",
                  "Ví dụ: Chứng chỉ AWS Solutions Architect, Chứng chỉ Google Cloud, PMP, CPA...",
                )}

                {renderCertificateSection(
                  "itCertificate",
                  "Bạn có chứng chỉ Tin học / Công nghệ không?",
                  "itCertificateDetails",
                  "Tên chứng chỉ Tin học & Chi tiết:",
                  "Ví dụ: MOS (Word, Excel, PowerPoint), IC3, CNTT cơ bản/nâng cao...",
                )}

                {renderCertificateSection(
                  "languageCertificate",
                  "Bạn có chứng chỉ Ngoại ngữ không?",
                  "languageCertificateDetails",
                  "Loại ngoại ngữ, tên chứng chỉ, điểm số & Level:",
                  "Ví dụ: IELTS 7.5, TOEIC 850, JLPT N2, HSK 5...",
                )}

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "otherCertificates",
                    "Các chứng chỉ hoặc giải thưởng khác (nếu có)",
                    "Ghi rõ tên chứng chỉ, đơn vị đào tạo, năm cấp...",
                    "eq-col-full",
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Kinh nghiệm làm việc & Xác nhận */}
          {currentStep === 3 && (
            <div>
              {/* Công ty 1 */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <Building size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">
                        1. Đơn vị công tác gần nhất (Công ty 1)
                      </h2>
                      <p className="eq-card-subtitle">
                        Nơi làm việc gần đây nhất của bạn
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "company1Name",
                    "Tên Công ty / Cơ quan",
                    "Ví dụ: Công ty TNHH ABC",
                  )}
                  {renderField("company1Duration", "Thời gian làm việc")}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "company1Title",
                    "Chức danh / Vị trí đảm nhiệm",
                    undefined,
                    "eq-col-full",
                  )}
                  {renderField(
                    "company1MainTasks",
                    "Công việc và nhiệm vụ chính",
                    "Mô tả tóm tắt trách nhiệm và thành tích chính...",
                    "eq-col-full",
                  )}
                  {renderField(
                    "company1LeavingReason",
                    "Lý do chuyển việc / Nghỉ việc",
                    undefined,
                    "eq-col-full",
                  )}
                </div>
              </div>

              {/* Công ty 2 */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <Briefcase size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">
                        2. Đơn vị công tác trước đó (Công ty 2)
                      </h2>
                      <p className="eq-card-subtitle">
                        Nơi làm việc trước đây (nếu có, không bắt buộc)
                      </p>
                    </div>
                  </div>
                </div>

                <div className="eq-grid-2">
                  {renderField(
                    "company2Name",
                    "Tên Công ty / Cơ quan",
                    "Ví dụ: Công ty Cổ phần XYZ",
                  )}
                  {renderField("company2Duration", "Thời gian làm việc")}
                </div>

                <div className="eq-grid-2" style={{ marginTop: 16 }}>
                  {renderField(
                    "company2Title",
                    "Chức danh / Vị trí đảm nhiệm",
                    undefined,
                    "eq-col-full",
                  )}
                  {renderField(
                    "company2MainTasks",
                    "Công việc và nhiệm vụ chính",
                    "Mô tả tóm tắt trách nhiệm chính...",
                    "eq-col-full",
                  )}
                  {renderField(
                    "company2LeavingReason",
                    "Lý do chuyển việc / Nghỉ việc",
                    undefined,
                    "eq-col-full",
                  )}
                </div>
              </div>

              {/* Card 3: Cam kết & Xác nhận gửi */}
              <div className="eq-card">
                <div className="eq-card-head">
                  <div className="eq-card-title-group">
                    <div className="eq-card-icon">
                      <CheckCircle2 size={20} />
                    </div>
                    <div>
                      <h2 className="eq-card-title">3. Cam đoan & Xác nhận nộp hồ sơ</h2>
                      <p className="eq-card-subtitle">
                        Xác nhận tính xác thực của thông tin trước khi chuyển cho HR
                      </p>
                    </div>
                  </div>
                </div>

                {/* Warning if essentials missing */}
                {(!answers.birthName ||
                  !answers.identityNumber ||
                  !answers.personalPhone ||
                  !answers.personalEmail) && (
                  <div className="eq-alert eq-alert-warning">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <b>Lưu ý quan trọng:</b> Bạn còn thiếu một số thông tin cơ bản thiết
                      yếu (Họ tên, CCCD, Số điện thoại hoặc Email). Vui lòng kiểm tra lại{" "}
                      <b>Bước 1</b> trước khi gửi.
                    </div>
                  </div>
                )}

                {/* Consent checkbox */}
                <div className="eq-consent-box">
                  <label className="eq-checkbox-label">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                    />
                    <span>
                      <b>Cam đoan tính chính xác:</b> Tôi xin cam đoan toàn bộ các thông
                      tin đã kê khai trong biểu mẫu này là đúng sự thật, đầy đủ và chính
                      xác theo các giấy tờ hợp pháp. Tôi hoàn toàn chịu trách nhiệm trước
                      Pháp luật và Công ty về tính trung thực của các thông tin này.
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Sticky Bottom Action Bar */}
          <div className="eq-bottom-bar">
            <div className="eq-bottom-inner">
              <div className="eq-bottom-meta">
                <span>
                  Bước <b>{currentStep}</b> / 3: {STEPS[currentStep - 1].shortTitle}
                </span>
                {draftSaved && (
                  <span className="eq-draft-indicator">
                    <Check size={14} /> Đã lưu nháp
                  </span>
                )}
              </div>

              <div className="eq-bottom-actions">
                <button
                  type="button"
                  className="eq-btn eq-btn-secondary"
                  disabled={currentStep === 1 || busy}
                  onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                >
                  <ChevronLeft size={16} /> Quay lại
                </button>

                {currentStep < 3 ? (
                  <button
                    type="button"
                    className="eq-btn eq-btn-primary"
                    disabled={busy}
                    onClick={() => setCurrentStep((s) => Math.min(3, s + 1))}
                  >
                    Tiếp tục <ChevronRight size={16} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="eq-btn eq-btn-submit"
                    disabled={busy || !agreed}
                  >
                    <Send size={16} />
                    {busy ? "Đang gửi hồ sơ..." : "Xác nhận & Gửi thông tin cho HR"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
