import { FieldHelp } from "../../../components/ui/FieldHelp";
import { displayRecordStatus } from "../lib/display-status";
import { AiReviewPanel } from "../../ai/AiReviewPanel";
import { ProbationPanel } from "../../probation/components/ProbationPanel";
import { HandoverPanel } from "../../handover/components/HandoverPanel";
import { EmployeeDocumentsPanel } from "../../employee-documents/components/EmployeeDocumentsPanel";
import { OfferResponseDetails } from "../../offers/components/OfferResponseDetails";
import { InterviewSummary } from "../../interviews/components/InterviewSummary";
import { EvaluationHrReviewModal } from "../../interviews/components/EvaluationHrReviewModal";
import { EvaluationHrConclusion } from "../../interviews/components/EvaluationHrConclusion";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  Download,
  Printer,
  Mail,
  MapPin,
  ExternalLink,
  Send,
  Pencil,
  AlertTriangle,
} from "lucide-react";
import { api } from "../../../lib/api";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import {
  moduleMap,
  recruitmentProgress,
  isAcceptedOffer,
  interviewDecisionPositionCurrent,
  location,
  type Module,
  type RecordItem,
  type Data,
} from "../../../shared/domain";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
import { Empty } from "../../../components/ui/Empty";
import { useData } from "../../dashboard/stores/dashboard.store";
import { RecordForm } from "./RecordForm";
import { PrintPreview } from "../../reports/components/PrintPreview";
import {
  planPrintDocument,
  offerPrintDocument,
  type PrintDocument,
} from "../../reports/lib/print-document";

export function RecordDetail({
  record,
  config,
  onClose,
  onChanged,
  onEdit,
  onRecordUpdated,
}: {
  record: RecordItem;
  config: Module;
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
  onRecordUpdated?: (record: RecordItem) => void;
}) {
  const records = useData((s) => s.records);
  const progress = config.key === "plans" ? recruitmentProgress(record, records) : null;
  const { user, permissions } = useAuth();
  const show = useToast((s) => s.show);
  const [reasonAction, setReasonAction] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("info");
  const [history, setHistory] = useState<any[]>([]);
  const [linked, setLinked] = useState<RecordItem[]>([]);
  const [createRelated, setCreateRelated] = useState("");
  const [mail, setMail] = useState<{ subject: string; body: string } | null>(null);
  const [mailKind, setMailKind] = useState("");
  const [print, setPrint] = useState<PrintDocument | null>(null);
  const [hrReviewOpen, setHrReviewOpen] = useState(false);
  const [employeeFormLink, setEmployeeFormLink] = useState<{
    url: string;
    expiresAt: string;
  } | null>(null);
  const [employeeLinkVersion, setEmployeeLinkVersion] = useState(record.version);
  const evaluationTable = config.key === "evaluations";
  const DetailLayout = evaluationTable ? "table" : "div";
  const DetailBody = evaluationTable ? "tbody" : "div";
  const DetailRow = evaluationTable ? "tr" : "div";
  const DetailLabel = evaluationTable ? "th" : "small";
  const DetailValue = evaluationTable ? "td" : "div";
  const has = (a: string) => user!.role === "ADMIN" || permissions[config.key]?.[a];
  const creator = user!.role === "ADMIN" || user!.role === config.creator;
  const approver =
    has("approve") && (user!.role === "ADMIN" || user!.role === config.approval);
  useEffect(() => {
    if (config.key !== "users")
      api(`/records/${config.key}/${record.id}/history`)
        .then(setHistory)
        .catch(() => {});
    if (config.key === "candidates") {
      api("/dashboard")
        .then((result) =>
          setLinked(
            result.records.filter((r: RecordItem) => r.data.candidateId === record.id),
          ),
        )
        .catch(() => {});
    }
  }, [record.id, record.version]);
  const transition = async (action: string) => {
    try {
      setBusy(true);
      await api(`/records/${config.key}/${record.id}/transition`, {
        method: "POST",
        body: JSON.stringify({ action, reason, version: record.version }),
      });
      show("Đã cập nhật trạng thái.");
      onChanged();
    } catch (e) {
      show((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const previewMail = async (kind: string) => {
    try {
      setMail(await api(`/records/${config.key}/${record.id}/mail?kind=${kind}`));
      setMailKind(kind);
    } catch (e) {
      show((e as Error).message, "error");
    }
  };
  const detailTabs =
    config.key === "candidates"
      ? [
          ["info", "Thông tin hồ sơ"],
          ["ai", "AI sàng lọc hồ sơ"],
          ["interviews", "Lịch phỏng vấn"],
          ["evaluations", "Đánh giá"],
          ["offers", "Offer"],
          ["onboarding", "Hội nhập"],
          ["history", "Lịch sử"],
        ]
      : config.key === "onboarding"
        ? [
            ["info", "Thông tin kế hoạch"],
            ["handover", "Bàn giao hội nhập"],
            ["probation", "Đánh giá hội nhập (Trưởng phòng / HR)"],
            ["history", "Lịch sử xử lý"],
          ]
        : config.key === "employeeFiles"
          ? [
              ["info", "Thông tin nhân sự mới"],
              ["documents", "Checklist tài liệu"],
              ["history", "Lịch sử xử lý"],
            ]
          : [
              ["info", "Thông tin chi tiết"],
              ["history", "Lịch sử xử lý"],
            ];
  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={record.data.name || record.code}
        description={`${record.code} · ${config.label}`}
        wide
      >
        <div className="detail-status">
          <Badge status={displayRecordStatus(record)} />
          <span>Tạo ngày {date(record.createdAt)}</span>
          {record.duplicate && (
            <span className="duplicate-label">
              <AlertTriangle size={14} />
              Trùng hồ sơ
            </span>
          )}
        </div>
        <div className="detail-tabs">
          {detailTabs.map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "selected" : ""}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {config.key === "candidates" && tab === "info" && (
          <section className="notice">
            <h3>Jev AI — sàng lọc CV theo JD</h3>
            <p>
              {record.data.aiReview
                ? "Đã có kết quả đối chiếu CV. Mở AI sàng lọc hồ sơ để xem từng tiêu chí và xác nhận quyết định của HR."
                : ["pending", "processing", "retry_wait"].includes(
                      record.data.automaticAiReview?.status,
                    )
                  ? "CV đang chờ Jev đối chiếu tự động với JD của tin tuyển dụng."
                  : "Hồ sơ chưa có kết quả Jev. Mở AI sàng lọc hồ sơ để kiểm tra JD và thực hiện đối chiếu."}
            </p>
            <button className="btn primary" onClick={() => setTab("ai")}>
              Mở Jev AI sàng lọc CV
            </button>
          </section>
        )}
        <div className="modal-body">
          {config.key === "candidates" && tab === "evaluations" && (
            <InterviewSummary
              candidate={record}
              canConclude={has("edit") && ["HR", "ADMIN"].includes(user!.role)}
              onChanged={onChanged}
            />
          )}
          {config.key === "interviews" && tab === "info" && (
            <div className="notice">
              Phản hồi ứng viên:{" "}
              {record.data.candidateResponse?.answer === "accepted"
                ? "\u0110\u00e3 x\u00e1c nh\u1eadn tham gia"
                : record.data.candidateResponse?.answer === "declined"
                  ? "T\u1eeb ch\u1ed1i tham gia"
                  : "Ch\u01b0a ph\u1ea3n h\u1ed3i"}
              {record.data.candidateResponse?.note && (
                <p>{record.data.candidateResponse.note}</p>
              )}
            </div>
          )}
          {config.key === "offers" && tab === "info" && (
            <OfferResponseDetails record={record} onChanged={onChanged} />
          )}
          {config.key === "employeeFiles" && tab === "documents" && (
            <EmployeeDocumentsPanel
              record={record}
              canManage={has("edit") && ["HR", "ADMIN"].includes(user!.role)}
              onUpdated={onRecordUpdated || onChanged}
            />
          )}
          {config.key === "onboarding" && tab === "handover" && (
            <HandoverPanel
              record={record}
              canManage={has("edit") && ["HR", "ADMIN"].includes(user!.role)}
              onUpdated={onRecordUpdated || onChanged}
            />
          )}
          {config.key === "onboarding" && tab === "probation" && (
            <ProbationPanel
              record={record}
              canHR={has("edit") && ["HR", "ADMIN"].includes(user!.role)}
              canEvaluate={has("edit") && ["DEPT_MANAGER", "ADMIN"].includes(user!.role)}
              onUpdated={onRecordUpdated || onChanged}
            />
          )}
          {tab === "info" &&
            config.key === "candidates" &&
            has("edit") &&
            ["HR", "ADMIN"].includes(user!.role) && (
              <button
                className="btn"
                disabled={busy}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Gửi email truy cập portal 7 ngày cho ứng viên? Link cũ sẽ bị thu hồi.",
                    )
                  )
                    return;
                  setBusy(true);
                  try {
                    const result = await api(
                      `/candidates/${record.id}/portal-invitation`,
                      {
                        method: "POST",
                        body: JSON.stringify({
                          version: record.version,
                          confirmed: true,
                        }),
                      },
                    );
                    show("Đã gửi link portal.");
                    (onRecordUpdated || onChanged)(result.record);
                  } catch (e) {
                    show((e as Error).message, "error");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Gửi link theo dõi hồ sơ
              </button>
            )}
          {tab === "info" &&
            config.key === "candidates" &&
            has("edit") &&
            ["HR", "ADMIN"].includes(user!.role) && (
              <button
                className="btn danger"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm("Thu hồi quyền truy cập portal của hồ sơ này?"))
                    return;
                  setBusy(true);
                  try {
                    const result = await api(`/candidates/${record.id}/portal-revoke`, {
                      method: "POST",
                      body: JSON.stringify({ version: record.version, confirmed: true }),
                    });
                    show("Đã thu hồi link portal.");
                    (onRecordUpdated || onChanged)(result.record);
                  } catch (e) {
                    show((e as Error).message, "error");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Thu hồi link portal
              </button>
            )}
          {tab === "info" && progress && (
            <section className="linked-card">
              <h3>Tiến độ tuyển dụng</h3>
              <p>
                {progress.jobs} tin ? {progress.candidates} hồ sơ ? {progress.interviewed}{" "}
                ứng viên phỏng vấn ? {progress.offers} ứng viên có Offer
              </p>
              <p>
                Đồng ý nhận việc: {progress.accepted}/{progress.target} ? Còn thiếu:{" "}
                {progress.remaining} ? {progress.percent}%
              </p>
              <small>
                Chỉ thống kê hồ sơ liên kết đúng kế hoạch/tin/JD, trong phạm vi dữ liệu
                được xem. Offer được duyệt chưa tính là đồng ý nhận việc.
              </small>
            </section>
          )}
          {tab === "info" ? (
            <>
              <DetailLayout
                className={evaluationTable ? "evaluation-detail-table" : undefined}
              >
                {evaluationTable && (
                  <thead>
                    <tr>
                      <th scope="col">Thông tin</th>
                      <th scope="col">Nội dung</th>
                      <th scope="col">Ghi chú</th>
                    </tr>
                  </thead>
                )}
                <DetailBody className={evaluationTable ? undefined : "detail-grid"}>
                  {config.fields
                    .filter(
                      (f) =>
                        f.type !== "password" &&
                        !(evaluationTable && /^criterionNote\d+$/.test(f.key)) &&
                        !(config.key === "candidates" && f.key === "department") &&
                        record.data[f.key] !== undefined &&
                        record.data[f.key] !== "",
                    )
                    .map((field) => (
                      <DetailRow
                        className={field.type === "textarea" ? "detail-wide" : ""}
                        key={field.key}
                      >
                        <DetailLabel scope={evaluationTable ? "row" : undefined}>
                          {field.label}
                        </DetailLabel>
                        <DetailValue>
                          {field.type === "file" ? (
                            <a
                              className="text-link"
                              href={`/api/files/${record.data[field.key]}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Download size={14} />
                              Tải file đính kèm
                            </a>
                          ) : field.type === "checkbox" ? (
                            record.data[field.key] ? (
                              "Đã hoàn thành"
                            ) : (
                              "Chưa thực hiện"
                            )
                          ) : field.type === "multiselect" ? (
                            record.data[`${field.key}Name`] ||
                            record.data[field.key].join(" · ")
                          ) : field.ref ? (
                            (field.key === "positionId"
                              ? record.data.position
                              : field.key === "proposalId"
                                ? record.data.proposalName
                                : record.data.name) || record.data[field.key]
                          ) : ["date", "datetime-local"].includes(field.type || "") ? (
                            date(record.data[field.key], field.type === "datetime-local")
                          ) : (
                            String(
                              record.data[`${field.key}Name`] || record.data[field.key],
                            )
                          )}
                        </DetailValue>
                        {evaluationTable && (
                          <td>
                            {/^score\d+$/.test(field.key)
                              ? record.data[`criterionNote${field.key.slice(5)}`] || "—"
                              : "—"}
                          </td>
                        )}
                      </DetailRow>
                    ))}
                </DetailBody>
              </DetailLayout>
              {config.key === "evaluations" && (
                <EvaluationHrConclusion decision={record.data.hrReviewDecision} />
              )}
              {config.key === "evaluations" && (
                <div className="score-summary">
                  Tổng điểm: <b>{record.data.totalScore} / 75</b>
                </div>
              )}
              {record.data.approvedBy && (
                <div className="notice">
                  Người xử lý: <b>{record.data.approvedBy}</b> ·{" "}
                  {date(record.data.approvedAt, true)}
                  {record.data.approvalReason && (
                    <p>Lý do: {record.data.approvalReason}</p>
                  )}
                </div>
              )}
              {["proposals", "plans", "offers", "jobs", "jobDescriptions"].includes(
                config.key,
              ) && (
                <div className="location-note">
                  <MapPin size={16} />
                  {location}
                </div>
              )}

              {config.key === "offers" && (
                <div className="notice">
                  BHXH theo quy định công ty · Thứ 2 – sáng thứ 7, 8:00–17:30. Lương thử
                  việc bằng{" "}
                  {record.data.salary
                    ? Math.round((record.data.probationSalary / record.data.salary) * 100)
                    : 0}
                  % lương chính thức.
                </div>
              )}
            </>
          ) : tab === "history" ? (
            history.length ? (
              <div className="timeline">
                {history.map((h) => (
                  <div key={h.id}>
                    <span className="timeline-dot" />
                    <div>
                      <b>{h.actor}</b>
                      <p>
                        {(
                          {
                            create: "Tạo mới",
                            update: "Chỉnh sửa",
                            submit: "Gửi phê duyệt",
                            withdraw: "Thu hồi",
                            approve: "Chấp nhận",
                            reject: "Từ chối",
                            revision: "Yêu cầu chỉnh sửa",
                            request_probation_report: "Gửi yêu cầu báo cáo",
                            submit_probation_report: "HR ghi nhận báo cáo",
                            evaluate_probation: "Đánh giá cuối thử việc",
                            decide_probation: "Quyết định thử việc",
                            handover_enable: "Chuyển quy trình bàn giao",
                            handover_plan: "Lập nội dung bàn giao",
                            handover_deliver: "Ghi nhận đã bàn giao",
                            handover_receive: "Ghi nhận đã nhận bàn giao",
                            request_documents: "Gửi yêu cầu hồ sơ",
                            upgrade_document_checklist:
                              "Cập nhật checklist tài liệu",
                            upload_employee_document: "Nộp tài liệu nhân viên",
                            review_employee_document: "Kiểm tra tài liệu nhân viên",
                            send_mail: "Gửi email",
                          } as Data
                        )[h.action] || h.action}
                        {h.details.to && ` · ${h.details.to}`}
                      </p>
                      {h.details.reason && <p>{h.details.reason}</p>}
                      <small>{date(h.created_at, true)}</small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                message="Chưa có lịch sử xử lý"
                hint="Các thao tác mới được lưu tại đây."
              />
            )
          ) : tab === "ai" ? (
            <AiReviewPanel
              record={record}
              canReview={has("edit") && ["HR", "ADMIN"].includes(user!.role)}
              onUpdated={onRecordUpdated || onChanged}
            />
          ) : (config.key === "onboarding" && ["handover", "probation"].includes(tab)) ||
            (config.key === "employeeFiles" && tab === "documents") ? null : (
            <>
              {linked.filter((r) => r.module === tab).length ? (
                linked
                  .filter((r) => r.module === tab)
                  .map((r) => (
                    <div className="linked-card" key={r.id}>
                      <b>{r.code}</b>
                      <Badge status={r.status} />
                      <p>
                        {r.data.scheduledAt
                          ? date(r.data.scheduledAt, true)
                          : r.data.notes || r.data.description || r.data.position}
                      </p>
                      <Link to={`/${r.module}`} className="text-link">
                        Mở danh sách <ExternalLink size={14} />
                      </Link>
                    </div>
                  ))
              ) : (
                <Empty
                  message="Chưa có thông tin"
                  hint="Tạo hồ sơ liên quan để theo dõi hành trình ứng viên."
                />
              )}
            </>
          )}
          {reasonAction && (
            <div className="reason-box">
              <label>
                Lý do {reasonAction === "revision" ? "yêu cầu chỉnh sửa" : "từ chối"}{" "}
                <em>*</em>
                <>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    maxLength={3000}
                  />
                  <FieldHelp field={{ type: "textarea", label: "Lý do" }} />
                </>
              </label>
              <button
                className="btn primary"
                disabled={!reason.trim() || busy}
                onClick={() => transition(reasonAction)}
              >
                Xác nhận
              </button>
            </div>
          )}
        </div>
        <div className="modal-footer detail-footer">
          <div>
            {has("edit") &&
              !(config.key === "onboarding" && user!.role === "DEPT_MANAGER") &&
              !(
                config.key === "onboarding" &&
                record.data.handoverWorkflowVersion === 1 &&
                record.status !== "Đang hội nhập"
              ) &&
              (!config.approval ||
                ["Bản nháp", "Yêu cầu chỉnh sửa"].includes(record.status)) && (
                <button className="btn" onClick={onEdit}>
                  <Pencil size={15} />
                  Chỉnh sửa
                </button>
              )}
          </div>
          <div>
            {config.approval &&
              creator &&
              ["Bản nháp", "Yêu cầu chỉnh sửa"].includes(record.status) && (
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => transition("submit")}
                >
                  <Send size={15} />
                  Gửi phê duyệt
                </button>
              )}
            {config.approval && creator && record.status === "Chờ phê duyệt" && (
              <button
                className="btn"
                disabled={busy}
                onClick={() => transition("withdraw")}
              >
                Thu hồi
              </button>
            )}
            {config.approval && approver && record.status === "Chờ phê duyệt" && (
              <>
                <button className="btn" onClick={() => setReasonAction("revision")}>
                  Yêu cầu chỉnh sửa
                </button>
                <button
                  className="btn danger-text"
                  onClick={() => setReasonAction("reject")}
                >
                  Từ chối
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => transition("approve")}
                >
                  <CheckCircle2 size={15} />
                  Chấp nhận
                </button>
              </>
            )}
            {config.key === "proposals" &&
              record.status === "Được chấp nhận" &&
              (permissions.plans?.create || user!.role === "ADMIN") && (
                <button className="btn primary" onClick={() => setCreateRelated("plans")}>
                  Tạo kế hoạch tuyển dụng
                </button>
              )}
            {config.key === "candidates" &&
              record.status === "Lên lịch phỏng vấn" &&
              (permissions.interviews?.create || user!.role === "ADMIN") && (
                <button
                  className="btn primary"
                  onClick={() => setCreateRelated("interviews")}
                >
                  <CalendarDays size={15} />
                  Tạo lịch phỏng vấn
                </button>
              )}
            {config.key === "candidates" &&
              [
                "Không phù hợp",
                "Không phù hợp - Vòng CV",
                "Không phù hợp - Vòng PV",
              ].includes(record.status) &&
              has("edit") && (
                <button className="btn" onClick={() => previewMail("rejection")}>
                  <Mail size={15} />
                  Thư từ chối
                </button>
              )}
            {config.key === "candidates" &&
              interviewDecisionPositionCurrent(record.data) &&
              record.data.interviewDecision?.result ===
                "Ph\u00f9 h\u1ee3p \u2013 \u0110\u1ec1 xu\u1ea5t tuy\u1ec3n d\u1ee5ng" &&
              (permissions.offers?.create || user!.role === "ADMIN") && (
                <button
                  className="btn primary"
                  onClick={() => setCreateRelated("offers")}
                >
                  Tạo Offer
                </button>
              )}
            {config.key === "offers" &&
              record.status === "Được chấp nhận" &&
              has("edit") && (
                <button
                  className="btn primary"
                  disabled={!!record.data.offerSentAt}
                  onClick={() => previewMail("offer")}
                >
                  <Mail size={15} />
                  Thư mời nhận việc
                </button>
              )}
            {isAcceptedOffer(record) &&
              (permissions.employeeFiles?.create || user!.role === "ADMIN") && (
                <button
                  className="btn"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      setBusy(true);
                      const result = await api(
                        `/offers/${record.id}/employee-questionnaire-link`,
                        {
                          method: "POST",
                          body: JSON.stringify({ version: employeeLinkVersion }),
                        },
                      );
                      const source = new URL(result.url);
                      setEmployeeFormLink({
                        url: `${window.location.origin}${source.pathname}${source.hash}`,
                        expiresAt: result.expiresAt,
                      });
                      setEmployeeLinkVersion(result.record.version);
                    } catch (e) {
                      show((e as Error).message, "error");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Tạo hồ sơ nhân viên
                </button>
              )}
            {isAcceptedOffer(record) &&
              (permissions.onboarding?.create || user!.role === "ADMIN") && (
                <button
                  className="btn primary"
                  onClick={() => setCreateRelated("onboarding")}
                >
                  Tạo kế hoạch hội nhập
                </button>
              )}
            {config.key === "interviews" && has("edit") && (
              <button className="btn primary" onClick={() => previewMail("interview")}>
                <Mail size={15} />
                Thư mời phỏng vấn
              </button>
            )}
            {config.key === "documents" &&
              (record.data.fileId ? (
                <a
                  className="btn"
                  href={`/api/files/${record.data.fileId}`}
                  download
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download size={14} /> Tải xuống tài liệu
                </a>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled
                  title="Chưa có file đính kèm"
                >
                  <Download size={14} /> Tải xuống tài liệu
                </button>
              ))}
            {config.key === "tests" && record.data.fileId && (
              <>
                <a
                  className="btn"
                  href={`/api/files/${record.data.fileId}`}
                  download
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download size={14} />
                  Tải xuống bài test
                </a>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    const win = window.open(
                      `/api/files/${record.data.fileId}?inline=1`,
                      "_blank",
                    );
                    if (win) {
                      win.focus();
                      win.addEventListener?.("load", () => {
                        try {
                          win.print();
                        } catch {}
                      });
                    }
                  }}
                >
                  <Printer size={14} />
                  In bài test
                </button>
              </>
            )}
            {["plans", "offers"].includes(config.key) && has("view") && (
              <button
                className="btn"
                onClick={() =>
                  setPrint(
                    config.key === "plans"
                      ? planPrintDocument(record, records)
                      : offerPrintDocument(record),
                  )
                }
              >
                <Printer size={15} />
                {config.key === "plans"
                  ? "Xem trước & in kế hoạch"
                  : "Xem trước & in offer"}
              </button>
            )}
            {config.key === "evaluations" && user?.role === "HR" && !record.data.hrReviewDecision && (
              <button
                type="button"
                className="btn btn-sm primary hr-review-button"
                onClick={() => setHrReviewOpen(true)}
              >
                Kết luận
              </button>
            )}
            <button className="btn" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </Modal>
      {print && <PrintPreview document={print} onClose={() => setPrint(null)} />}
      <Modal
        open={!!employeeFormLink}
        onClose={() => setEmployeeFormLink(null)}
        title="Link nhập thông tin nhân viên"
      >
        <div className="modal-body">
          <p>
            Gửi link này cho nhân viên. Khi nhân viên hoàn tất và gửi form, hệ thống tự
            tạo hồ sơ và lưu vào database.
          </p>
          <label className="form-field">
            <span>Link form thông tin nhân viên</span>
            <input
              aria-label="Link form thông tin nhân viên"
              readOnly
              value={employeeFormLink?.url || ""}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <p>Hạn sử dụng: {date(employeeFormLink?.expiresAt, true)}</p>
        </div>
        <div className="modal-footer">
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(employeeFormLink?.url || "");
                show("Đã sao chép link.");
              } catch {
                show("Vui lòng chọn và sao chép link trong ô.", "error");
              }
            }}
          >
            Sao chép link
          </button>
          <a
            className="btn primary"
            href={employeeFormLink?.url}
            target="_blank"
            rel="noreferrer"
          >
            Mở form
          </a>
        </div>
      </Modal>
      {hrReviewOpen && user?.role === "HR" && (
        <EvaluationHrReviewModal
          record={record}
          onClose={() => setHrReviewOpen(false)}
          onSaved={(decision) => {
            setHrReviewOpen(false);
            if (onRecordUpdated) onRecordUpdated({
              ...record, data: {
                ...record.data,
                hrReviewDecision: decision,
                hrReviewStatus: decision.result.split(" – ")[0],
              },
            });
            else onChanged();
          }}
        />
      )}
      {createRelated && (
        <RecordForm
          config={moduleMap[createRelated]}
          prefill={{
            ...Object.fromEntries(
              moduleMap[createRelated].fields
                .filter((field) => record.data[field.key] !== undefined)
                .map((field) => [field.key, record.data[field.key]]),
            ),
            [createRelated === "plans" ? "proposalId" : "candidateId"]:
              config.key === "offers" ? record.data.candidateId : record.id,
            name:
              createRelated === "plans"
                ? `Kế hoạch ${record.data.position}`
                : record.data.name,
          }}
          onClose={() => setCreateRelated("")}
          onSaved={() => {
            setCreateRelated("");
            onChanged();
          }}
        />
      )}
      <Modal open={!!mail} onClose={() => setMail(null)} title="Xem trước email" wide>
        <div className="modal-body">
          <b>{mail?.subject}</b>
          <pre className="mail-preview">{mail?.body}</pre>
          <div className="notice">
            Chỉ gửi khi đã cấu hình SMTP. Không cấu hình sẽ không gửi email hoặc thay đổi
            trạng thái.
          </div>
        </div>
        <div className="modal-footer">
          <button
            className="btn"
            onClick={() =>
              navigator.clipboard
                .writeText(`${mail?.subject}\n\n${mail?.body}`)
                .then(() => show("Đã sao chép mẫu thư."))
                .catch(() => show("Không thể sao chép.", "error"))
            }
          >
            Sao chép
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              try {
                setBusy(true);
                await api(`/records/${config.key}/${record.id}/mail`, {
                  method: "POST",
                  body: JSON.stringify({ kind: mailKind }),
                });
                show("Đã gửi email.");
                setMail(null);
                onChanged();
              } catch (e) {
                show((e as Error).message, "error");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Send size={15} />
            Gửi email
          </button>
        </div>
      </Modal>
    </>
  );
}
