import { useEffect, useState, useMemo } from "react";
import { employeeQuestionnaireFields } from "../../../shared/modules/employee-questionnaire";
import { api } from "../../../lib/api";
import {
  Cloud,
  AlertCircle,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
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
  agreed: "Tôi cam đoan",
};

interface StepConfig {
  id: number;
  title: string;
  description: string;
  keys: string[];
}

const STEPS: StepConfig[] = [
  {
    id: 1,
    title: "Thông tin cá nhân & Liên hệ",
    description:
      "Họ và tên, CCCD, thông tin cư trú, tài khoản nhận lương và người liên hệ khẩn cấp.",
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
    description:
      "Trình độ văn hóa, chuyên môn cao nhất và các chứng chỉ tin học, ngoại ngữ.",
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
    title: "Kinh nghiệm làm việc & Cam đoan",
    description:
      "Quá trình công tác tại các đơn vị trước đây và cam kết tính xác thực của thông tin khai báo.",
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
      "agreed",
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
  const [showHelper, setShowHelper] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [version, setVersion] = useState<number>(1);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const [answers, setAnswers] = useState<Record<string, any>>(() => {
    const draftKey = `vcs_eq_draft_${token || "demo"}`;
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return !token ? DEMO_DATA : {};
  });

  const [errorNotice, setErrorNotice] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(token));
  const [draftSaved, setDraftSaved] = useState(true);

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
    setErrorNotice("");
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
        setErrorNotice(e.message);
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
    } catch {}
  }, [answers, token]);

  const updateAnswer = (key: string, val: any) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: false }));
    }
  };

  // Validate current step fields
  const validateStep = (stepNumber: number) => {
    const step = STEPS[stepNumber - 1];
    const newErrors: Record<string, boolean> = {};
    let firstInvalidKey: string | null = null;

    for (const key of step.keys) {
      if (REQUIRED_KEYS.has(key)) {
        const v = answers[key];
        const isEmpty =
          v === undefined ||
          v === null ||
          String(v).trim() === "";
        if (isEmpty) {
          newErrors[key] = true;
          if (!firstInvalidKey) firstInvalidKey = key;
        }
      }
    }

    if (stepNumber === 3) {
      const agreedVal = String(answers.agreed || "").trim();
      if (!agreedVal) {
        newErrors["agreed"] = true;
        if (!firstInvalidKey) firstInvalidKey = "agreed";
      }
    }

    setErrors(newErrors);

    if (firstInvalidKey) {
      const el = document.getElementById(`gf-card-${firstInvalidKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }
    return true;
  };

  // Step navigation
  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    setCurrentStep((s) => Math.min(3, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Submit action
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(3)) return;

    if (isDemoMode) {
      setDone(true);
      return;
    }

    setBusy(true);
    setErrorNotice("");
    try {
      await request("submit", { version, answers });
      setDone(true);
      try {
        sessionStorage.removeItem("vcs_eq_token");
        localStorage.removeItem(`vcs_eq_draft_${token}`);
      } catch {}
    } catch (e) {
      setErrorNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Clear Form handler
  const handleClearForm = () => {
    if (
      window.confirm(
        "Xóa hết câu trả lời? Thao tác này sẽ xóa toàn bộ nội dung bạn đã điền trong biểu mẫu.",
      )
    ) {
      setAnswers({});
      setErrors({});
      try {
        localStorage.removeItem(`vcs_eq_draft_${token || "demo"}`);
      } catch {}
    }
  };

  // Render question card as Google Form Input
  const renderQuestionCard = (
    key: string,
    labelOverride?: string,
    hintOverride?: string,
    type: "text" | "textarea" | "date" | "number" = "text",
    placeholderOverride?: string,
  ) => {
    const field = fieldMap.get(key);
    const label = labelOverride || field?.label || key;
    const isRequired = REQUIRED_KEYS.has(key);
    const isInvalid = Boolean(errors[key]);
    const isActive = activeField === key;
    const placeholder = placeholderOverride || "Câu trả lời của bạn";

    return (
      <div
        id={`gf-card-${key}`}
        key={key}
        className={`gf-card ${isActive ? "gf-card-active" : ""} ${
          isInvalid ? "gf-card-error" : ""
        }`}
        onClick={() => setActiveField(key)}
      >
        <div className="gf-q-title">
          <span>{label}</span>
          {isRequired && <span className="gf-req">*</span>}
        </div>

        {hintOverride && <div className="gf-q-hint">{hintOverride}</div>}

        <div className="gf-input-wrap">
          {field?.type === "select" && !field.allowCustom ? (
            <select
              className="gf-text-input"
              aria-label={label}
              value={answers[key] ?? ""}
              onFocus={() => setActiveField(key)}
              onChange={(e) => updateAnswer(key, e.target.value)}
            >
              <option value="">Chọn câu trả lời</option>
              {field.options?.map(option => <option key={option} value={option}>{option}</option>)}
              {answers[key] && !field.options?.includes(answers[key]) && (
                <option value={answers[key]}>{answers[key]}</option>
              )}
            </select>
          ) : type === "textarea" ? (
            <textarea
              className="gf-textarea-input"
              placeholder={placeholder}
              rows={1}
              value={answers[key] ?? ""}
              onFocus={() => setActiveField(key)}
              onChange={(e) => updateAnswer(key, e.target.value)}
            />
          ) : type === "date" ? (
            <input
              type="date"
              className="gf-date-input"
              value={answers[key] ?? ""}
              onFocus={() => setActiveField(key)}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {}
              }}
              onChange={(e) => updateAnswer(key, e.target.value)}
            />
          ) : (
            <input
              type={type === "number" ? "number" : "text"}
              className="gf-text-input"
              placeholder={placeholder}
              value={answers[key] ?? ""}
              onFocus={() => setActiveField(key)}
              onChange={(e) =>
                updateAnswer(
                  key,
                  type === "number"
                    ? e.target.value === ""
                      ? null
                      : Number(e.target.value)
                    : e.target.value,
                )
              }
            />
          )}
        </div>

        {isInvalid && (
          <div className="gf-error-text">
            <AlertCircle size={15} /> Đây là một câu hỏi bắt buộc
          </div>
        )}
      </div>
    );
  };

  // Loading state
  if (loading) {
    return (
      <div
        className="gf-page"
        style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            className="gf-progress-track"
            style={{ width: 180, margin: "0 auto 16px" }}
          >
            <div className="gf-progress-fill" style={{ width: "70%" }} />
          </div>
          <div style={{ fontSize: 14, color: "#5f6368" }}>Đang tải biểu mẫu...</div>
        </div>
      </div>
    );
  }

  // Submission Successful (Google Form Style Confirmation)
  if (done) {
    return (
      <div className="gf-page">
        <main className="gf-main">
          <div className="gf-header-card">
            <div className="gf-header-stripe" />
            <div className="gf-header-body">
              <h1 className="gf-form-title">Phiếu Thông Tin Nhân Viên Mới</h1>
              <p className="gf-success-msg">
                Câu trả lời của bạn đã được ghi lại. Bộ phận Nhân sự VCS đã tiếp nhận hồ
                sơ thông tin tiếp nhận nhân sự mới của bạn.
              </p>

              <button
                type="button"
                className="gf-success-link"
                style={{ background: "none", border: "none", padding: 0 }}
                onClick={() => {
                  setDone(false);
                  setCurrentStep(1);
                }}
              >
                Chỉnh sửa câu trả lời của bạn
              </button>

              <div className="gf-next-steps-box">
                <div className="gf-next-steps-title">
                  Các bước tiếp theo cần chuẩn bị:
                </div>
                <ol className="gf-next-steps-list">
                  <li>
                    <b>Giấy tờ đối chiếu:</b> Vui lòng mang theo bản sao công chứng CCCD,
                    bằng đại học/cao đẳng và chứng chỉ liên quan vào ngày làm việc đầu
                    tiên để HR đối chiếu.
                  </li>
                  <li>
                    <b>Kiểm tra email Onboarding:</b> Bộ phận Tuyển dụng & Đào tạo VCS sẽ
                    gửi email thông báo kế hoạch tiếp nhận, bàn giao trang thiết bị làm
                    việc và liên hệ người hướng dẫn (Mentor).
                  </li>
                  <li>
                    <b>Hỗ trợ nhân sự:</b> Nếu cần cập nhật thông tin bổ sung, bạn có thể
                    liên hệ trực tiếp chuyên viên tuyển dụng phụ trách.
                  </li>
                </ol>
              </div>
            </div>
          </div>

          <footer className="gf-footer">
            <div className="gf-footer-warning">
              Không bao giờ gửi mật khẩu qua Google Biểu mẫu.
            </div>
            <div className="gf-footer-links">
              Nội dung này không phải do Google tạo ra hay xác nhận.
              <a href="#report">Báo cáo lạm dụng</a> -
              <a href="#terms">Điều khoản dịch vụ</a> -
              <a href="#privacy">Chính sách quyền riêng tư</a>
            </div>
            <div className="gf-brand-watermark">
              <span className="gf-google-text">Google</span> Biểu mẫu
            </div>
          </footer>
        </main>
      </div>
    );
  }

  return (
    <div className="gf-page">
      {/* Main Form Body */}
      <main className="gf-main">
        {/* Error Notice if any */}
        {errorNotice && (
          <div className="gf-alert gf-alert-danger" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <b>Lỗi hệ thống:</b> {errorNotice}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* Header Card (First card on Step 1) */}
          {currentStep === 1 && (
            <div className="gf-header-card">
              <div className="gf-header-stripe" />
              <div className="gf-header-body">
                <h1 className="gf-form-title">Phiếu Thông Tin Nhân Viên Mới</h1>
                <p className="gf-form-desc">
                  Vui lòng điền và hoàn thiện các mục dưới đây để Bộ phận Nhân sự (HR)
                  chuẩn bị hồ sơ tiếp nhận, hợp đồng lao động và trang thiết bị làm việc
                  trước ngày làm việc đầu tiên của bạn tại VCS.
                </p>

                <hr className="gf-divider" />

                <div className="gf-account-row">
                  <div className="gf-account-info">
                    <div className="gf-avatar-circle">
                      {(answers.personalEmail || "M")[0].toUpperCase()}
                    </div>
                    <div>
                      <span className="gf-account-email">
                        {answers.personalEmail || "minhanh.nguyen@example.com"}
                      </span>
                      <span
                        className="gf-account-switch"
                        onClick={() => setShowHelper(true)}
                      >
                        Chuyển đổi tài khoản
                      </span>
                    </div>
                  </div>

                  <div className="gf-autosave-badge">
                    <Cloud size={16} />
                    <span>{draftSaved ? "Đã lưu" : "Đang lưu..."}</span>
                  </div>
                </div>

                <div className="gf-account-subtext">
                  Không được chia sẻ với bất kỳ ai bên ngoài VCS.
                </div>

                <div className="gf-required-notice">* Biểu thị câu hỏi bắt buộc</div>
              </div>
            </div>
          )}

          {/* Section Banner Card for Step 2 and Step 3 */}
          {currentStep > 1 && (
            <div className="gf-section-card">
              <span className="gf-section-badge">Mục {currentStep} trên 3</span>
              <h2 className="gf-section-title">{STEPS[currentStep - 1].title}</h2>
              <p className="gf-section-desc">{STEPS[currentStep - 1].description}</p>
            </div>
          )}

          {/* STEP 1: Thông tin cá nhân & Liên hệ */}
          {currentStep === 1 && (
            <div>
              {renderQuestionCard(
                "birthName",
                "Họ và tên khai sinh",
                "Ghi đầy đủ họ tên bằng chữ in hoa hoặc có dấu theo giấy khai sinh / CCCD",
                "text",
                "Ví dụ: NGUYỄN VĂN AN",
              )}

              {renderQuestionCard(
                "alternateName",
                "Tên gọi khác (nếu có)",
                "Biệt danh hoặc tên thường gọi khác",
                "text",
                "Ví dụ: Minh Anh",
              )}

              {renderQuestionCard(
                "birthDate",
                "Ngày sinh",
                "Chọn ngày, tháng, năm sinh theo CCCD",
                "date",
              )}

              {renderQuestionCard(
                "gender",
                "Giới tính",
                "Nhập giới tính của bạn (Nam / Nữ)",
                "text",
                "Ví dụ: Nam, Nữ",
              )}

              {renderQuestionCard(
                "maritalStatus",
                "Tình trạng hôn nhân",
                "Độc thân, Đã kết hôn hoặc tình trạng khác",
                "text",
                "Ví dụ: Độc thân, Đã kết hôn...",
              )}

              {renderQuestionCard(
                "birthPlace",
                "Nơi sinh (tỉnh/thành phố)",
                "Tỉnh hoặc thành phố nơi đăng ký khai sinh",
                "text",
                "Ví dụ: Hà Nội, Hải Phòng...",
              )}

              {renderQuestionCard(
                "hometown",
                "Quê quán",
                "Ghi rõ Xã/Phường, Huyện/Quận, Tỉnh/Thành phố theo quê quán trên CCCD",
                "text",
                "Ví dụ: Xã Đông Hưng, Huyện Tiền Hải, Tỉnh Thái Bình",
              )}

              {renderQuestionCard(
                "ethnicity",
                "Dân tộc",
                undefined,
                "text",
                "Ví dụ: Kinh, Tày, Nùng...",
              )}

              {renderQuestionCard(
                "religion",
                "Tôn giáo",
                undefined,
                "text",
                "Ví dụ: Không, Phật giáo, Công giáo...",
              )}

              {renderQuestionCard(
                "identityNumber",
                "Số CCCD / CMND / Hộ chiếu",
                "12 chữ số CCCD gắn chip còn hiệu lực",
                "text",
                "Nhập 12 chữ số CCCD",
              )}

              {renderQuestionCard(
                "identityIssuedOn",
                "Ngày cấp CCCD / CMND / Hộ chiếu",
                undefined,
                "date",
              )}

              {renderQuestionCard(
                "personalPhone",
                "Số điện thoại cá nhân",
                "Số điện thoại đang sử dụng để nhận thông báo và liên hệ công việc",
                "text",
                "Ví dụ: 0912345678",
              )}

              {renderQuestionCard(
                "personalEmail",
                "Email cá nhân",
                "Địa chỉ email chính thức để HR gửi tài liệu onboarding và hợp đồng",
                "text",
                "name@example.com",
              )}

              {renderQuestionCard(
                "permanentAddress",
                "Địa chỉ đăng ký thường trú (theo CCCD)",
                "Ghi rõ số nhà, ngõ/đường, phường/xã, quận/huyện, tỉnh/thành phố",
                "textarea",
                "Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố",
              )}

              {renderQuestionCard(
                "currentAddress",
                "Nơi ở hiện tại (chỗ ở thực tế)",
                "Địa chỉ bạn đang cư trú để nhận thư từ / trang thiết bị nếu cần",
                "textarea",
                "Địa chỉ cư trú thực tế hiện nay",
              )}

              {renderQuestionCard(
                "personalTaxNumber",
                "Mã số thuế cá nhân (nếu có)",
                "10 chữ số mã số thuế thu nhập cá nhân",
                "text",
                "10 chữ số mã số thuế",
              )}

              {renderQuestionCard(
                "socialInsuranceNumber",
                "Số sổ BHXH (nếu có)",
                "10 chữ số mã số bảo hiểm xã hội đã được cấp",
                "text",
                "10 chữ số mã số BHXH",
              )}

              {renderQuestionCard(
                "bankName",
                "Tên ngân hàng nhận lương",
                "Ngân hàng bạn đang sở hữu tài khoản",
                "text",
                "Ví dụ: Techcombank, Vietcombank, MB Bank, BIDV...",
              )}

              {renderQuestionCard(
                "bankBranch",
                "Chi nhánh ngân hàng",
                "Ví dụ: Chi nhánh Thăng Long, Chi nhánh Cầu Giấy...",
                "text",
                "Chi nhánh mở tài khoản",
              )}

              {renderQuestionCard(
                "bankAccountNumber",
                "Số tài khoản ngân hàng",
                "Số tài khoản chính xác để phòng Tài chính chi trả lương hàng tháng",
                "text",
                "Nhập số tài khoản ngân hàng",
              )}

              {renderQuestionCard(
                "bankAccountOwner",
                "Tên chủ tài khoản (in hoa không dấu)",
                "Ví dụ: NGUYEN MINH ANH",
                "text",
                "NGUYEN MINH ANH",
              )}

              {renderQuestionCard(
                "emergencyContact",
                "Người liên hệ khi cần khẩn cấp (Họ tên & SĐT)",
                "Ví dụ: Nguyễn Văn Hùng (Bố) - 0988776655",
                "text",
                "Họ tên và số điện thoại người liên hệ",
              )}

              {renderQuestionCard(
                "emergencyRelationship",
                "Mối quan hệ với người báo tin",
                "Ví dụ: Bố, Mẹ, Vợ, Chồng, Anh/Chị...",
                "text",
                "Mối quan hệ",
              )}
            </div>
          )}

          {/* STEP 2: Bằng cấp & Chứng chỉ */}
          {currentStep === 2 && (
            <div>
              {renderQuestionCard(
                "generalEducation",
                "Trình độ văn hóa",
                "Ví dụ: 12/12, 11/12, 10/12...",
                "text",
                "Ví dụ: 12/12",
              )}

              {renderQuestionCard(
                "highestTrainingLevel",
                "Trình độ đào tạo cao nhất",
                "Trình độ đào tạo chuyên môn bạn đã tốt nghiệp",
                "text",
                "Ví dụ: Đại học, Cao đẳng, Thạc sĩ...",
              )}

              {renderQuestionCard(
                "trainingSchool",
                "Nơi đào tạo (Trường cấp bằng)",
                "Tên trường Đại học / Cao đẳng / Học viện đã tốt nghiệp",
                "text",
                "Ví dụ: Đại học Quốc gia Hà Nội, ĐH Bách Khoa...",
              )}

              {renderQuestionCard(
                "trainingSpecialty",
                "Chuyên ngành đào tạo",
                "Ví dụ: An toàn thông tin, Kỹ thuật phần mềm, Quản trị kinh doanh...",
                "text",
                "Chuyên ngành đào tạo",
              )}

              {renderQuestionCard(
                "degreeClassification",
                "Xếp loại bằng cấp",
                "Ví dụ: Xuất sắc, Giỏi, Khá, Trung bình - Khá...",
                "text",
                "Ví dụ: Giỏi, Khá...",
              )}

              {renderQuestionCard(
                "graduationYear",
                "Năm tốt nghiệp",
                "Năm được cấp bằng tốt nghiệp",
                "number",
                "Ví dụ: 2023",
              )}

              {renderQuestionCard(
                "professionalCertificate",
                "Chứng chỉ chuyên môn liên quan đến công việc (nếu có)",
                "Chọn Có hoặc Không; ghi tên chứng chỉ và đơn vị cấp ở phần chi tiết bên dưới",
                "text",
                "Ví dụ: Có - AWS Certified Solutions Architect (hoặc ghi Không)",
              )}

              {renderQuestionCard(
                "professionalCertificateDetails",
                "Chi tiết chứng chỉ chuyên môn & Đơn vị cấp",
                "Ghi rõ số hiệu chứng chỉ, năm cấp, đơn vị cấp...",
                "textarea",
                "Chi tiết chứng chỉ chuyên môn...",
              )}

              {renderQuestionCard(
                "itCertificate",
                "Chứng chỉ Tin học / Công nghệ (nếu có)",
                "Chọn Có hoặc Không; ghi loại chứng chỉ ở phần chi tiết bên dưới",
                "text",
                "Ví dụ: MOS (Word, Excel, PowerPoint Expert), IC3...",
              )}

              {renderQuestionCard(
                "itCertificateDetails",
                "Chi tiết chứng chỉ Tin học",
                undefined,
                "textarea",
                "Chi tiết chứng chỉ tin học...",
              )}

              {renderQuestionCard(
                "languageCertificate",
                "Chứng chỉ Ngoại ngữ (nếu có)",
                "Chọn Có hoặc Không; ghi ngoại ngữ, tên chứng chỉ và điểm số ở phần chi tiết bên dưới",
                "text",
                "Ví dụ: IELTS Academic 7.5, TOEIC 850, JLPT N2...",
              )}

              {renderQuestionCard(
                "languageCertificateDetails",
                "Chi tiết chứng chỉ Ngoại ngữ",
                undefined,
                "textarea",
                "Điểm các kỹ năng hoặc cấp độ...",
              )}

              {renderQuestionCard(
                "otherCertificates",
                "Các chứng chỉ hoặc giải thưởng khác (nếu có)",
                "Ghi rõ tên chứng chỉ, giải thưởng, đơn vị đào tạo, năm cấp...",
                "textarea",
                "Chứng chỉ khác...",
              )}
            </div>
          )}

          {/* STEP 3: Kinh nghiệm làm việc & Cam đoan */}
          {currentStep === 3 && (
            <div>
              {/* Công ty 1 */}
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 500,
                  color: "#202124",
                  margin: "16px 0 12px",
                }}
              >
                1. Đơn vị công tác gần nhất (Công ty 1)
              </div>

              {renderQuestionCard(
                "company1Name",
                "Tên Công ty / Cơ quan gần nhất",
                "Nơi làm việc gần đây nhất của bạn",
                "text",
                "Ví dụ: Công ty Cổ phần Công nghệ...",
              )}

              {renderQuestionCard(
                "company1Duration",
                "Thời gian làm việc tại Công ty 1",
                "Khoảng thời gian công tác",
                "text",
                "Ví dụ: 1 - 2 năm, Dưới 6 tháng...",
              )}

              {renderQuestionCard(
                "company1Title",
                "Chức danh / Vị trí đảm nhiệm tại Công ty 1",
                "Vị trí hoặc chức danh chuyên môn",
                "text",
                "Ví dụ: Nhân viên / Chuyên viên, Trưởng nhóm...",
              )}

              {renderQuestionCard(
                "company1MainTasks",
                "Công việc và nhiệm vụ chính tại Công ty 1",
                "Mô tả tóm tắt trách nhiệm, dự án đã tham gia và thành tích nổi bật...",
                "textarea",
                "Mô tả tóm tắt công việc chính...",
              )}

              {renderQuestionCard(
                "company1LeavingReason",
                "Lý do chuyển việc / Nghỉ việc tại Công ty 1",
                "Lý do bạn kết thúc công tác tại đơn vị này",
                "text",
                "Ví dụ: Thay đổi định hướng cá nhân, Tìm kiếm cơ hội mới...",
              )}

              {/* Công ty 2 */}
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 500,
                  color: "#202124",
                  margin: "24px 0 12px",
                }}
              >
                2. Đơn vị công tác trước đó (Công ty 2 - không bắt buộc)
              </div>

              {renderQuestionCard(
                "company2Name",
                "Tên Công ty / Cơ quan thứ 2 (nếu có)",
                undefined,
                "text",
                "Tên công ty trước đây",
              )}

              {renderQuestionCard(
                "company2Duration",
                "Thời gian làm việc tại Công ty 2",
                undefined,
                "text",
                "Thời gian công tác",
              )}

              {renderQuestionCard(
                "company2Title",
                "Chức danh / Vị trí đảm nhiệm tại Công ty 2",
                undefined,
                "text",
                "Vị trí công việc",
              )}

              {renderQuestionCard(
                "company2MainTasks",
                "Công việc và nhiệm vụ chính tại Công ty 2",
                undefined,
                "textarea",
                "Nhiệm vụ chính đã thực hiện...",
              )}

              {renderQuestionCard(
                "company2LeavingReason",
                "Lý do chuyển việc tại Công ty 2",
                undefined,
                "text",
                "Lý do kết thúc công tác",
              )}

              {/* Consent Card as Text Input */}
              <div
                id="gf-card-agreed"
                className={`gf-card ${activeField === "agreed" ? "gf-card-active" : ""} ${
                  errors["agreed"] ? "gf-card-error" : ""
                }`}
                onClick={() => setActiveField("agreed")}
              >
                <div className="gf-q-title">
                  <span>Cam đoan & Xác nhận tính chính xác của thông tin</span>
                  <span className="gf-req">*</span>
                </div>
                <div className="gf-q-hint">
                  Tôi xin cam đoan toàn bộ các thông tin đã kê khai trong biểu mẫu này là đúng sự thật, đầy đủ và chính xác theo các giấy tờ hợp pháp. Tôi hoàn toàn chịu trách nhiệm trước Pháp luật và Công ty về tính trung thực của các thông tin này.
                </div>

                <div className="gf-input-wrap">
                  <input
                    type="text"
                    className="gf-text-input"
                    placeholder="Nhập 'Tôi cam đoan' hoặc 'Đồng ý' để xác nhận..."
                    value={answers.agreed ?? ""}
                    onFocus={() => setActiveField("agreed")}
                    onChange={(e) => updateAnswer("agreed", e.target.value)}
                  />
                </div>

                {errors["agreed"] && (
                  <div className="gf-error-text">
                    <AlertCircle size={15} /> Bạn phải xác nhận cam đoan trước khi gửi
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation & Progress Bar */}
          <div className="gf-nav-container">
            <div className="gf-nav-buttons">
              <div className="gf-nav-left">
                {currentStep > 1 && (
                  <button
                    type="button"
                    className="gf-btn-secondary"
                    disabled={busy}
                    onClick={handleBack}
                  >
                    Quay lại
                  </button>
                )}

                {currentStep < 3 ? (
                  <button
                    type="button"
                    className="gf-btn-primary"
                    disabled={busy}
                    onClick={handleNext}
                  >
                    Tiếp
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="gf-btn-primary"
                    disabled={busy}
                  >
                    {busy ? "Đang gửi..." : "Gửi"}
                  </button>
                )}
              </div>

              <button
                type="button"
                className="gf-btn-clear"
                onClick={handleClearForm}
              >
                Xóa hết câu trả lời
              </button>
            </div>

            {/* Google Forms Progress Bar */}
            <div className="gf-progress-row">
              <div className="gf-progress-track">
                <div
                  className="gf-progress-fill"
                  style={{ width: `${(currentStep / 3) * 100}%` }}
                />
              </div>
              <span>Trang {currentStep} trong 3</span>
            </div>
          </div>
        </form>

        {/* Google Forms Signature Footer */}
        <footer className="gf-footer">
          <div className="gf-footer-warning">
            Không bao giờ gửi mật khẩu qua Google Biểu mẫu.
          </div>
          <div className="gf-footer-links">
            Nội dung này không phải do Google tạo ra hay xác nhận.
            <a href="#report">Báo cáo lạm dụng</a> -
            <a href="#terms">Điều khoản dịch vụ</a> -
            <a href="#privacy">Chính sách quyền riêng tư</a>
          </div>
          <div className="gf-brand-watermark">
            <span className="gf-google-text">Google</span> Biểu mẫu
          </div>
        </footer>
      </main>

      {/* Discreet Floating Helper for Demo Data & Token */}
      <div className="gf-floating-helper">
        <button
          type="button"
          className="gf-floating-trigger"
          onClick={() => setShowHelper(!showHelper)}
        >
          <SlidersHorizontal size={14} />
          <span>{isDemoMode ? "Tùy chọn bản xem trước" : "Token Options"}</span>
        </button>

        {showHelper && (
          <div className="gf-floating-menu">
            <div className="gf-floating-header">Tùy chọn bản xem trước</div>
            <button
              type="button"
              className="gf-floating-item"
              onClick={() => {
                setAnswers(DEMO_DATA);
                setErrors({});
                setShowHelper(false);
              }}
            >
              <RotateCcw size={14} /> Nạp dữ liệu mẫu
            </button>
            <button
              type="button"
              className="gf-floating-item"
              onClick={() => {
                setAnswers({});
                setErrors({});
                setShowHelper(false);
              }}
            >
              <Trash2 size={14} /> Làm trống biểu mẫu
            </button>
            <div className="gf-floating-divider" />
            <div className="gf-floating-header">Nhập Token cá nhân (HR cấp)</div>
            <div className="gf-floating-token-row">
              <input
                type="text"
                className="gf-floating-input"
                placeholder="Dán mã 64 hex..."
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value.trim())}
              />
              <button
                type="button"
                className="gf-floating-token-btn"
                disabled={!/^[a-f0-9]{64}$/.test(manualToken)}
                onClick={() => {
                  sessionStorage.setItem("vcs_eq_token", manualToken);
                  setToken(manualToken);
                  setShowHelper(false);
                }}
              >
                Tải
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
