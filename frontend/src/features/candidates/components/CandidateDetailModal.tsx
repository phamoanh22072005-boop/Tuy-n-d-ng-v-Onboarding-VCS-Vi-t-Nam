import { CandidateHistory } from "./CandidateHistory";
import { useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  X,
  Download,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  Sparkles,
  Clock,
  AlertTriangle,
  Pencil,
  Copy,
  Check,
  Send,
  FileText,
  Award,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ShieldCheck,
  ExternalLink,
  Share2,
} from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { Avatar } from "../../../components/ui/Avatar";
import { Badge } from "../../../components/ui/Badge";
import { date, money } from "../../../lib/format";
import { api } from "../../../lib/api";
import { useToast } from "../../../stores/toast.store";
import { useAuth } from "../../auth/stores/auth.store";
import { AiReviewPanel } from "../../ai/AiReviewPanel";
import { InterviewSummary } from "../../interviews/components/InterviewSummary";
import { getAiReviewStatus } from "../lib/candidate-helpers";
import { candidateStatusOptions } from "../../../shared/policies/candidate-workflow";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { CandidateOnboardingInfo } from "./CandidateOnboardingInfo";
import { CandidateInitialAssessment } from "./CandidateInitialAssessment";

export function CandidateDetailModal({
  record,
  onClose,
  onRecordUpdated,
  onEdit,
}: {
  record: RecordItem;
  onClose: () => void;
  onRecordUpdated: (updated: RecordItem) => void;
  onEdit: () => void;
}) {
  const { user, permissions } = useAuth();
  const showToast = useToast((s) => s.show);

  const [activeTab, setActiveTab] = useState<
    "ai" | "interviews" | "evaluations" | "offers" | "history"
  >("ai");
  const [linkedRecords, setLinkedRecords] = useState<RecordItem[]>([]);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mailModal, setMailModal] = useState<{
    subject: string;
    body: string;
    kind: string;
  } | null>(null);

  const canEdit = Boolean(user?.role === "ADMIN" || permissions.candidates?.edit);
  const statuses = candidateStatusOptions(record.status);

  // Load history & linked records
  useEffect(() => {
    api("/dashboard")
      .then((res) => {
        if (res.records) {
          setLinkedRecords(
            res.records.filter((r: RecordItem) => r.data.candidateId === record.id),
          );
        }
      })
      .catch(() => {});
  }, [record.id, record.version]);

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  };

  // Quick status update
  const handleStatusChange = async (newStatus: string) => {
    if (newStatus === record.status) return;
    try {
      setBusy(true);
      const res = await api<RecordItem>(`/records/candidates/${record.id}`, {
        method: "PUT",
        body: JSON.stringify({
          data: record.data,
          status: newStatus,
          version: record.version,
        }),
      });
      showToast(`Đã chuyển trạng thái sang "${newStatus}"`);
      onRecordUpdated(res);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  // Portal link invite
  const handleSendPortalLink = async () => {
    if (
      !window.confirm(
        "Gửi email link tra cứu hồ sơ (hạn 7 ngày) cho ứng viên? Link cũ sẽ bị thu hồi.",
      )
    )
      return;
    try {
      setBusy(true);
      const res = await api<{ message: string; record: RecordItem }>(
        `/candidates/${record.id}/portal-invitation`,
        {
          method: "POST",
          body: JSON.stringify({
            version: record.version,
            confirmed: true,
          }),
        },
      );
      showToast("Đã gửi email link theo dõi hồ sơ cho ứng viên.");
      onRecordUpdated(res.record);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  // Portal link revoke
  const handleRevokePortalLink = async () => {
    if (!window.confirm("Thu hồi quyền truy cập portal của hồ sơ này?")) return;
    try {
      setBusy(true);
      const res = await api<{ message: string; record: RecordItem }>(
        `/candidates/${record.id}/portal-revoke`,
        {
          method: "POST",
          body: JSON.stringify({
            version: record.version,
            confirmed: true,
          }),
        },
      );
      showToast("Đã thu hồi link portal của ứng viên.");
      onRecordUpdated(res.record);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  // Preview mail for rejection
  const handlePreviewMail = async (kind: string) => {
    try {
      setBusy(true);
      const data = await api<{ subject: string; body: string }>(
        `/records/candidates/${record.id}/mail?kind=${kind}`,
      );
      setMailModal({ ...data, kind });
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const ai = getAiReviewStatus(record);

  const linkedInterviews = linkedRecords.filter((r) => r.module === "interviews");
  const linkedOffers = linkedRecords.filter((r) => r.module === "offers");

  return (
    <Dialog.Root open onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay custom-blur-overlay" />
        <Dialog.Content
          className="modal candidate-split-modal"
          aria-describedby={undefined}
        >
          {/* Top Thin Modal Bar */}
          <div className="split-modal-top-bar">
            <div className="top-bar-breadcrumb">
              <span className="bc-section">VCS Talent</span>
              <span className="bc-sep">/</span>
              <span className="bc-sub">Hồ sơ ứng viên</span>
              <span className="bc-sep">/</span>
              <span className="bc-code">{record.code}</span>
            </div>

            <div className="top-bar-actions">
              {record.data.cvFile && (
                <a
                  href={`/api/files/${record.data.cvFile}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm"
                  title="Tải CV ứng viên"
                >
                  <Download size={13} />
                  <span>Tải CV</span>
                </a>
              )}

              {canEdit && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={onEdit}
                  title="Chỉnh sửa hồ sơ"
                >
                  <Pencil size={13} />
                  <span>Sửa</span>
                </button>
              )}

              <Dialog.Close className="icon-btn split-close-btn" aria-label="Đóng cửa sổ">
                <X size={18} />
              </Dialog.Close>
            </div>
          </div>

          {/* Master-Detail 2-Column Split Body */}
          <div className="split-modal-container">
            {/* ============================================================
                LEFT PANE: CANDIDATE PROFILE SIDEBAR (~340px)
                ============================================================ */}
            <aside className="split-left-sidebar">
              {/* Profile Card Header */}
              <div className="sidebar-profile-header">
                <Avatar name={record.data.name || "VCS"} />
                <div className="sidebar-identity">
                  <Dialog.Title className="candidate-full-name">
                    {record.data.name || record.code}
                  </Dialog.Title>
                  <div className="code-and-duplicate">
                    <span className="code-tag">{record.code}</span>
                    {record.duplicate && (
                      <span className="dup-tag" title="Phát hiện trùng dữ liệu hồ sơ">
                        <AlertTriangle size={11} />
                        Trùng hồ sơ
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Position & Department */}
              <div className="sidebar-position-block">
                <span className="sidebar-pos-badge">
                  <BriefcaseBusiness size={13} />
                  {record.data.position || "Chưa xác định vị trí"}
                </span>
                {record.data.department && (
                  <span className="sidebar-dept-badge">
                    <Building2 size={13} />
                    {record.data.department}
                  </span>
                )}
              </div>

              {/* Status & Quick Changer */}
              <div className="sidebar-status-box">
                <div className="status-header-row">
                  <span className="lbl">Trạng thái:</span>
                  <Badge status={record.status} />
                </div>

                {canEdit && (
                  <div className="status-changer-row">
                    <span className="sub-lbl">Chuyển:</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <CustomSelect
                        ariaLabel="Chuyển trạng thái tuyển dụng"
                        className="sidebar-status-custom-select"
                        value={record.status}
                        disabled={busy}
                        onChange={handleStatusChange}
                        options={statuses.map((s) => ({ value: s, label: s }))}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Fit Score HR Meter */}
              {record.data.fit !== "" && record.data.fit !== undefined && (
                <div className="sidebar-fit-box">
                  <div className="fit-top-row">
                    <span className="lbl">Mức độ phù hợp HR:</span>
                    <span className="score-num">{record.data.fit}%</span>
                  </div>
                  <div className="fit-track-bar">
                    <div
                      className="fit-fill-bar"
                      style={{
                        width: `${record.data.fit}%`,
                        backgroundColor:
                          Number(record.data.fit) >= 80
                            ? "#10b981"
                            : Number(record.data.fit) >= 60
                              ? "#f59e0b"
                              : "#ef4444",
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Contact Information List */}
              <div className="sidebar-section-card">
                <span className="section-hdr">Thông tin liên lạc</span>

                <div className="contact-item">
                  <Mail size={13} className="item-icon" />
                  <div className="item-content">
                    <span className="item-label">Email:</span>
                    <div className="item-val-row">
                      <a href={`mailto:${record.data.email}`} className="text-link">
                        {record.data.email || "—"}
                      </a>
                      {record.data.email && (
                        <button
                          type="button"
                          className="copy-btn-mini"
                          onClick={() => copyToClipboard(record.data.email, "email")}
                          title="Sao chép"
                        >
                          {copiedField === "email" ? (
                            <Check size={12} className="text-success" />
                          ) : (
                            <Copy size={12} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="contact-item">
                  <Phone size={13} className="item-icon" />
                  <div className="item-content">
                    <span className="item-label">Điện thoại:</span>
                    <div className="item-val-row">
                      <a href={`tel:${record.data.phone}`} className="text-link">
                        {record.data.phone || "—"}
                      </a>
                      {record.data.phone && (
                        <button
                          type="button"
                          className="copy-btn-mini"
                          onClick={() => copyToClipboard(record.data.phone, "phone")}
                          title="Sao chép"
                        >
                          {copiedField === "phone" ? (
                            <Check size={12} className="text-success" />
                          ) : (
                            <Copy size={12} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="contact-item">
                  <MapPin size={13} className="item-icon" />
                  <div className="item-content">
                    <span className="item-label">Nơi ở:</span>
                    <span className="item-val">{record.data.address || "—"}</span>
                  </div>
                </div>

                <div className="contact-item">
                  <Clock size={13} className="item-icon" />
                  <div className="item-content">
                    <span className="item-label">Ngày sinh & Giới tính:</span>
                    <span className="item-val">
                      {record.data.birthDate ? date(record.data.birthDate) : "—"} (
                      {record.data.gender || "—"})
                    </span>
                  </div>
                </div>

                <div className="contact-item">
                  <Share2 size={13} className="item-icon" />
                  <div className="item-content">
                    <span className="item-label">Nguồn hồ sơ:</span>
                    <span className="item-val source-badge">
                      {record.data.source || "Website VCS"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Education Block */}
              <div className="sidebar-section-card">
                <span className="section-hdr">Học vấn & Chuyên môn</span>
                <div className="education-box">
                  <GraduationCap size={15} className="edu-icon" />
                  <div className="edu-meta">
                    <strong>{record.data.school || "Chưa cập nhật trường"}</strong>
                    <p>{record.data.specialty || "Chưa cập nhật chuyên ngành"}</p>
                  </div>
                </div>
              </div>

              {/* Attached CV File Box */}
              <div className="sidebar-section-card">
                <span className="section-hdr">Hồ sơ CV đính kèm</span>
                {record.data.cvFile ? (
                  <div className="sidebar-cv-card">
                    <div className="cv-icon-box">
                      <FileText size={18} />
                    </div>
                    <div className="cv-info">
                      <span className="cv-filename">
                        CV_{record.data.name || record.code}.pdf
                      </span>
                      <span className="cv-filesize">Tệp đính kèm trên hệ thống</span>
                    </div>
                    <div className="cv-actions-row">
                      <a
                        href={`/api/files/${record.data.cvFile}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-primary-cv"
                      >
                        <ExternalLink size={12} />
                        <span>Mở CV</span>
                      </a>
                      <a
                        href={`/api/files/${record.data.cvFile}`}
                        download
                        className="btn btn-sm btn-ghost-cv"
                        title="Tải tệp"
                      >
                        <Download size={12} />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="no-cv-box">
                    <span>Chưa có tệp CV được đính kèm</span>
                  </div>
                )}
              </div>

              {/* Candidate Portal Access */}
              <CandidateOnboardingInfo key={record.id} candidate={record} />
              {canEdit && (user?.role === "ADMIN" || user?.role === "HR") && (
                <div className="sidebar-section-card portal-card">
                  <div className="portal-hdr-row">
                    <span className="section-hdr">Portal Ứng viên</span>
                    <span className="portal-sub">Hạn 7 ngày</span>
                  </div>
                  <p className="portal-desc">
                    Gửi liên kết tra cứu tiến trình ứng tuyển riêng tư cho ứng viên.
                  </p>
                  <div className="portal-btns">
                    <button
                      type="button"
                      className="btn btn-sm btn-portal-send"
                      disabled={busy}
                      onClick={handleSendPortalLink}
                    >
                      <Send size={12} />
                      <span>Gửi link Portal</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-portal-revoke"
                      disabled={busy}
                      onClick={handleRevokePortalLink}
                    >
                      Thu hồi
                    </button>
                  </div>
                </div>
              )}

              {/* Rejection Mail button if applicable */}
              {["Không phù hợp - Vòng CV", "Không phù hợp - Vòng PV"].includes(
                record.status,
              ) &&
                canEdit && (
                  <div className="sidebar-section-card rejection-box">
                    <span className="section-hdr">Xử lý không phù hợp</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-full"
                      onClick={() => handlePreviewMail("rejection")}
                    >
                      <Mail size={13} />
                      <span>Gửi thư từ chối cho ứng viên</span>
                    </button>
                  </div>
                )}
            </aside>

            {/* ============================================================
                RIGHT PANE: INTERACTIVE WORKSPACE TABS & PANELS
                ============================================================ */}
            <main className="split-right-workspace">
              {/* Workspace Navigation Bar */}
              <nav className="workspace-nav-bar" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "ai"}
                  className={`ws-tab-item ${activeTab === "ai" ? "active" : ""}`}
                  onClick={() => setActiveTab("ai")}
                >
                  <Sparkles size={14} />
                  <span>AI &amp; Sàng lọc</span>
                  {ai.status === "documented" ? (
                    <span className="ws-pill-badge green">{ai.coverage}% Khớp JD</span>
                  ) : ai.status === "needs_review" ? (
                    <span className="ws-pill-badge amber">Cần duyệt</span>
                  ) : ai.status === "propose_rejection" ? (
                    <span className="ws-pill-badge red">Đề xuất loại</span>
                  ) : null}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "interviews"}
                  className={`ws-tab-item ${activeTab === "interviews" ? "active" : ""}`}
                  onClick={() => setActiveTab("interviews")}
                >
                  <CalendarDays size={14} />
                  <span>Phỏng vấn ({linkedInterviews.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "evaluations"}
                  className={`ws-tab-item ${activeTab === "evaluations" ? "active" : ""}`}
                  onClick={() => setActiveTab("evaluations")}
                >
                  <Award size={14} />
                  <span>Đánh giá hội đồng</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "offers"}
                  className={`ws-tab-item ${activeTab === "offers" ? "active" : ""}`}
                  onClick={() => setActiveTab("offers")}
                >
                  <ShieldCheck size={14} />
                  <span>Offer ({linkedOffers.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "history"}
                  className={`ws-tab-item ${activeTab === "history" ? "active" : ""}`}
                  onClick={() => setActiveTab("history")}
                >
                  <Clock size={14} />
                  <span>Nhật ký</span>
                </button>
              </nav>

              {/* Workspace Content Viewport */}
              <div className="workspace-viewport">
                {/* 1. JEV AI SCREENING RADAR */}
                {activeTab === "ai" && (
                  <div className="workspace-panel-body">
                    <CandidateInitialAssessment
                      record={record}
                      canEdit={canEdit}
                      onUpdated={onRecordUpdated}
                    />
                    <AiReviewPanel
                      record={record}
                      canReview={canEdit}
                      onUpdated={(updated) => onRecordUpdated(updated)}
                    />
                  </div>
                )}

                {/* 3. INTERVIEWS */}
                {activeTab === "interviews" && (
                  <div className="workspace-panel-body">
                    <div className="ws-section-header">
                      <h4>Danh sách vòng phỏng vấn ({linkedInterviews.length})</h4>
                    </div>

                    {linkedInterviews.length === 0 ? (
                      <div className="ws-empty-card">
                        <CalendarDays size={36} className="empty-icon" />
                        <p>Chưa có lịch phỏng vấn nào được lên cho ứng viên này.</p>
                      </div>
                    ) : (
                      <div className="interviews-stack">
                        {linkedInterviews.map((iv) => (
                          <div key={iv.id} className="interview-row-card">
                            <div className="row-top">
                              <span className="code">{iv.code}</span>
                              <Badge status={iv.status} />
                            </div>
                            <div className="row-meta-grid">
                              <div>
                                <strong>Thời gian:</strong>{" "}
                                {iv.data.scheduledAt
                                  ? date(iv.data.scheduledAt, true)
                                  : "Chưa đặt giờ"}
                              </div>
                              <div>
                                <strong>Hình thức:</strong>{" "}
                                {iv.data.format || "Trực tiếp"}
                              </div>
                              <div>
                                <strong>Phòng họp / Link:</strong>{" "}
                                {iv.data.room || "Tòa B, 101 Láng Hạ"}
                              </div>
                              <div>
                                <strong>Hội đồng:</strong>{" "}
                                {Array.isArray(iv.data.interviewers)
                                  ? iv.data.interviewers.join(", ")
                                  : iv.data.interviewers || "Chưa phân công"}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 4. EVALUATIONS */}
                {activeTab === "evaluations" && (
                  <div className="workspace-panel-body">
                    <InterviewSummary
                      candidate={record}
                      canConclude={canEdit}
                      onChanged={() => onRecordUpdated(record)}
                    />
                  </div>
                )}

                {/* 5. OFFERS */}
                {activeTab === "offers" && (
                  <div className="workspace-panel-body">
                    <div className="ws-section-header">
                      <h4>Đề xuất tuyển dụng (Offer)</h4>
                    </div>

                    {linkedOffers.length === 0 ? (
                      <div className="ws-empty-card">
                        <Award size={36} className="empty-icon" />
                        <p>Chưa có Offer nào được lập cho hồ sơ này.</p>
                      </div>
                    ) : (
                      <div className="offers-stack">
                        {linkedOffers.map((of) => (
                          <div key={of.id} className="offer-row-card">
                            <div className="row-top">
                              <span className="code">{of.code}</span>
                              <Badge status={of.status} />
                            </div>
                            <div className="row-meta-grid">
                              <div>
                                <strong>Vị trí:</strong>{" "}
                                {of.data.position || record.data.position}
                              </div>
                              <div>
                                <strong>Mức lương chính thức:</strong>{" "}
                                {of.data.salary ? money(of.data.salary) : "Thỏa thuận"}
                              </div>
                              <div>
                                <strong>Lương thử việc (85%):</strong>{" "}
                                {of.data.probationSalary
                                  ? money(of.data.probationSalary)
                                  : "—"}
                              </div>
                              <div>
                                <strong>Ngày đi làm:</strong>{" "}
                                {of.data.startDate
                                  ? date(of.data.startDate)
                                  : "Chưa xác định"}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "history" && (
                  <div className="workspace-panel-body">
                    <CandidateHistory id={record.id} version={record.version} />
                  </div>
                )}
              </div>
            </main>
          </div>
        </Dialog.Content>
      </Dialog.Portal>

      {/* Nested Mail Preview Modal */}
      {mailModal && (
        <Dialog.Root open onOpenChange={() => setMailModal(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="modal-overlay" />
            <Dialog.Content className="modal nested-mail-modal">
              <div className="modal-head">
                <div>
                  <Dialog.Title>Xem trước thư gửi ứng viên</Dialog.Title>
                  <Dialog.Description>
                    Kiểm tra nội dung trước khi gửi email tự động tới {record.data.email}
                  </Dialog.Description>
                </div>
                <Dialog.Close className="icon-btn">
                  <X size={18} />
                </Dialog.Close>
              </div>

              <div className="modal-body">
                <div className="mail-preview-field">
                  <label>Tiêu đề email:</label>
                  <input type="text" readOnly value={mailModal.subject} />
                </div>
                <div className="mail-preview-field">
                  <label>Nội dung email:</label>
                  <textarea readOnly rows={10} value={mailModal.body} />
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn" onClick={() => setMailModal(null)}>
                  Hủy bỏ
                </button>
                <button
                  className="btn primary"
                  onClick={async () => {
                    try {
                      await api(`/records/candidates/${record.id}/mail`, {
                        method: "POST",
                        body: JSON.stringify({
                          kind: mailModal.kind,
                          subject: mailModal.subject,
                          body: mailModal.body,
                        }),
                      });
                      showToast("Đã gửi email thành công!");
                      setMailModal(null);
                    } catch (e) {
                      showToast((e as Error).message, "error");
                    }
                  }}
                >
                  <Send size={14} />
                  <span>Xác nhận gửi email</span>
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </Dialog.Root>
  );
}
