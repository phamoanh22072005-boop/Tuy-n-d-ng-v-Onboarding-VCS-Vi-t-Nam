import { HrAssessmentForm } from "./HrAssessmentForm";
import {
  TemplateEvaluationForm as EvaluationForm,
  TemplateAssessmentDetails,
} from "./TemplateEvaluationForm";
import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useId, useState } from "react";
import { api } from "../../../lib/api";
import { Badge } from "../../../components/ui/Badge";
import { date, money } from "../../../lib/format";
import {
  probationCriteria,
  probationKpiSummary,
  probationEvaluationCurrent,
  probationHrAssessmentCurrent,
  probationState,
  vietnamToday,
  type ProbationReportDraft,
  type RecordItem,
  type ProbationReport,
} from "../../../shared/domain";
import { exportProbationCsv } from "../lib/export-probation";
import { ProbationReportForm } from "./ProbationReportForm";
export function ProbationPanel({
  record,
  canHR,
  canEvaluate,
  onUpdated,
}: {
  record: RecordItem;
  canHR: boolean;
  canEvaluate: boolean;
  onUpdated: (record: RecordItem) => void;
}) {
  const tabId = useId();
  const [activeTab, setActiveTab] = useState("department");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmSend, setConfirmSend] = useState(false);
  const [reason, setReason] = useState("");
  const [extensionEnd, setExtensionEnd] = useState("");
  const [employeeInfo, setEmployeeInfo] = useState<Record<string, any>>({});
  const [infoError, setInfoError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setEmployeeInfo({});
    setInfoError("");
    api<Record<string, any>>(`/records/onboarding/${record.id}/probation/employee-info`, {
      signal: controller.signal,
    })
      .then((info) => {
        if (!controller.signal.aborted) setEmployeeInfo(info);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setInfoError(e.message);
      });
    setConfirmed(false);
    setExtensionEnd("");
    return () => controller.abort();
  }, [record.id, record.version]);
  const [effectiveDate, setEffectiveDate] = useState(vietnamToday());
  const [confirmed, setConfirmed] = useState(false);
  const open = record.status === "Đang hội nhập" && !record.data.probationDecision;
  async function act(action: string, body: object = {}) {
    try {
      setBusy(true);
      setError("");
      const updated = await api<RecordItem>(
        `/records/onboarding/${record.id}/probation/${action}`,
        { method: "POST", body: JSON.stringify({ version: record.version, ...body }) },
      );
      onUpdated(updated);
      setConfirmSend(false);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const evaluation = record.data.probationEvaluation;
  const decision = record.data.probationDecision;
  const hrAssessment = record.data.probationHrAssessment;
  return (
    <section className="probation-panel">
      <h3>Báo cáo và đánh giá cuối thử việc</h3>
      {!record.data.probationEvaluation && (
        <p>
          Đánh giá Trưởng phòng: <Badge status="Nháp" /> · Lưu nháp để tiếp tục chỉnh sửa.
          Gửi HR sẽ khóa đánh giá.
        </p>
      )}
      <Badge status={probationState(record.data)} />
      <div className="notice">
        <h4>Thông tin nhân viên</h4>
        <p>
          Họ và tên: {record.data.name} · Vị trí: {record.data.position}
        </p>
        <p>
          Đơn vị công tác: {record.data.department} · Người hướng dẫn / Quản lý trực tiếp:{" "}
          {record.data.managerName || record.data.manager}
        </p>
        <p>
          Ngày bắt đầu: {date(record.data.startDate)} · Ngày kết thúc:{" "}
          {date(record.data.probationDueOn)}
        </p>
        <p>Ngày sinh: {date(employeeInfo.birthDate)}</p>
        <p>
          Thời gian thử việc: {employeeInfo.probationMonths ?? "—"} tháng · Từ{" "}
          {date(employeeInfo.probationStart)} đến {date(employeeInfo.probationEnd)}
        </p>
        <p>
          Mức lương thử việc:{" "}
          {employeeInfo.probationSalary == null
            ? "—"
            : money(employeeInfo.probationSalary)}
        </p>
        {infoError && <p role="alert">Không tải được thông tin nhân viên: {infoError}</p>}
      </div>
      {(record.data.probationExtensions || []).map((extension: any, i: number) => (
        <details key={i}>
          <summary>
            Gia hạn thử việc #{i + 1} · Đến {date(extension.extensionEnd)}
          </summary>
          <p>
            Hiệu lực: {date(extension.effectiveDate)} · {extension.by}
          </p>
          <p className="probation-text">{extension.reason}</p>
          {extension.evaluation?.formVersion === 2 && (
            <TemplateAssessmentDetails assessment={extension.evaluation} />
          )}
          {extension.hrAssessment?.formVersion === 2 && (
            <TemplateAssessmentDetails assessment={extension.hrAssessment} hr />
          )}
        </details>
      ))}
      <div
        className="probation-assessment-tabs"
        role="tablist"
        aria-label="Đánh giá hội nhập"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? "department"
              : event.key === "End"
                ? "hr"
                : activeTab === "department"
                  ? "hr"
                  : "department";
          setActiveTab(next);
          document.getElementById(`${tabId}-${next}-tab`)?.focus();
        }}
      >
        {[
          ["department", "Đánh giá Trưởng phòng"],
          ["hr", "Đánh giá Phòng nhân sự"],
        ].map(([key, label]) => (
          <button
            type="button"
            key={key}
            role="tab"
            id={`${tabId}-${key}-tab`}
            aria-controls={`${tabId}-${key}-panel`}
            aria-selected={activeTab === key}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${tabId}-department-panel`}
        aria-labelledby={`${tabId}-department-tab`}
        hidden={activeTab !== "department"}
      >
        <p>
          Phòng ban đánh giá, HR đánh giá độc lập rồi ghi nhận quyết định cuối. Kết thúc
          hoạt động hội nhập không tự coi là nhân viên chính thức.
        </p>
        {record.data.probationDueOn && (
          <p>
            Ngày kết thúc thử việc theo offer: <b>{date(record.data.probationDueOn)}</b>{" "}
            (giờ Việt Nam).
          </p>
        )}
        {record.data.probationWorkflowVersion !== 1 && (
          <div className="notice">
            Kế hoạch cũ chưa dùng quy trình này. HR gửi yêu cầu báo cáo để kích hoạt khi
            đang hội nhập và đã chuyển quy trình bàn giao; không tự chuyển kết quả cũ
            thành đánh giá thử việc.
          </div>
        )}
        {record.data.probationReportSentAt && (
          <p>
            Yêu cầu báo cáo: {date(record.data.probationReportSentAt, true)} · Hạn liên
            kết: {date(record.data.probationReportExpiresAt, true)}
          </p>
        )}
        {canHR && open && !evaluation && (
          <>
            <button
              className="btn"
              disabled={busy}
              onClick={() => setConfirmSend(!confirmSend)}
            >
              Gửi yêu cầu báo cáo hội nhập
            </button>
            {confirmSend && (
              <div className="notice">
                <p>
                  Email có liên kết 30 ngày. Gửi lại sẽ thay thế liên kết cũ. Cần SMTP.
                </p>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => act("request")}
                >
                  Xác nhận gửi yêu cầu báo cáo
                </button>
              </div>
            )}
          </>
        )}
        <div className="employee-document-list">
          {(record.data.probationReports || []).map(
            (r: ProbationReport, index: number) => (
              <article className="employee-document-card" key={r.id}>
                <h4>Báo cáo #{index + 1}</h4>
                <p>
                  {date(r.at, true)} ·{" "}
                  {r.source === "employee-link"
                    ? "Nộp qua liên kết nhân viên"
                    : `HR ghi nhận hỗ trợ: ${r.recordedBy}`}
                </p>
                <p className="probation-text">{r.results}</p>
                {r.difficulties && (
                  <p className="probation-text">Khó khăn: {r.difficulties}</p>
                )}
                {r.proposals && <p className="probation-text">Đề xuất: {r.proposals}</p>}
              </article>
            ),
          )}
        </div>
        {canHR && open && !evaluation && record.data.probationWorkflowVersion === 1 && (
          <details>
            <summary>HR ghi nhận báo cáo hỗ trợ nhân viên</summary>
            <p>Cần đối chiếu nội dung từ nhân viên; không giả báo cáo tự nộp.</p>
            <ProbationReportForm
              busy={busy}
              onSubmit={(data: ProbationReportDraft) =>
                act("report", { data, consent: true })
              }
            />
          </details>
        )}
        {evaluation && (
          <div className="notice">
            <h4>Kết quả phòng ban</h4>
            <button
              className="btn"
              type="button"
              onClick={() =>
                exportProbationCsv({
                  ...record,
                  data: { ...record.data, probationEmployeeInfo: employeeInfo },
                })
              }
            >
              Xuất phiếu CSV (Excel)
            </button>
            {evaluation.formVersion === 2 ? (
              <TemplateAssessmentDetails assessment={evaluation} />
            ) : (
              <>
                {(evaluation.kpis || []).map((item: any, i: number) => (
                  <article key={i}>
                    <b>
                      {item.task} ? {item.weight}%
                    </b>
                    <p>Chỉ tiêu: {item.target}</p>
                    <p>
                      Kết quả: {item.result} ? {item.completion}%
                    </p>
                    <p>{item.notes}</p>
                  </article>
                ))}
                {!!evaluation.kpis?.length && (
                  <p>
                    Hoàn thành có trọng số:{" "}
                    {probationKpiSummary(evaluation.kpis).weightedCompletion}%
                  </p>
                )}
                <p>
                  {evaluation.by} · {date(evaluation.at, true)} · {evaluation.total}/20 ·
                  Dựa trên {evaluation.reportCount} báo cáo
                </p>
                <p>
                  {evaluation.recommendation === "extend"
                    ? "Gia hạn thử việc"
                    : evaluation.recommendation === "pass"
                      ? "Đạt – Đề xuất chính thức"
                      : "Không đạt – Đề xuất chấm dứt"}
                </p>
                <p className="probation-text">Điểm mạnh: {evaluation.strengths}</p>
                <p className="probation-text">Cải thiện: {evaluation.improvements}</p>
              </>
            )}
            {!probationEvaluationCurrent(record.data) && (
              <p>Có báo cáo mới, cần đánh giá lại trước khi HR quyết định.</p>
            )}
          </div>
        )}
        {evaluation && (
          <p className="notice">
            Đã gửi HR. Đánh giá Trưởng phòng và báo cáo đợt này đã khóa sửa.
          </p>
        )}
        {!canEvaluate && !evaluation && record.data.probationEvaluationDraft && (
          <EvaluationForm
            record={record}
            busy={busy}
            readOnly
            onSave={async () => false}
          />
        )}
        {canEvaluate &&
          open &&
          !evaluation &&
          record.data.probationWorkflowVersion === 1 && (
            <EvaluationForm
              record={record}
              busy={busy}
              onSaveDraft={(data) => act("draft", { data })}
              onSave={(data) => act("evaluate", { data })}
            />
          )}
      </div>
      <div
        role="tabpanel"
        id={`${tabId}-hr-panel`}
        aria-labelledby={`${tabId}-hr-tab`}
        hidden={activeTab !== "hr"}
      >
        {!hrAssessment && (!canHR || !probationEvaluationCurrent(record.data)) && (
          <p className="notice">
            {evaluation
              ? "Chưa có đánh giá của Phòng nhân sự."
              : "Chờ Trưởng phòng gửi đánh giá để Phòng nhân sự đối chiếu và đánh giá."}
          </p>
        )}
        {hrAssessment && !(canHR && open && probationEvaluationCurrent(record.data)) && (
          <div className="notice">
            <h4>Kết quả đánh giá HR (độc lập với phòng ban)</h4>
            {hrAssessment.formVersion === 2 ? (
              <TemplateAssessmentDetails assessment={hrAssessment} hr />
            ) : (
              <>
                <p>
                  {hrAssessment.by} · {date(hrAssessment.at, true)} · {hrAssessment.total}
                  /20 · Dựa trên {hrAssessment.reportCount} báo cáo
                </p>
                <p>
                  Đánh giá phòng ban: {date(hrAssessment.departmentEvaluatedAt, true)} ·
                  phiên bản {hrAssessment.departmentEvaluationVersion}
                </p>
                {probationCriteria.map((label, index) => (
                  <p key={label}>
                    {label}: {hrAssessment[`score${index}`]}/5
                  </p>
                ))}
                <p>
                  Đề xuất HR:{" "}
                  {hrAssessment.recommendation === "pass" ? "Đạt" : "Không đạt"}
                </p>
                <p className="probation-text">Điểm mạnh: {hrAssessment.strengths}</p>
                <p className="probation-text">Cải thiện: {hrAssessment.improvements}</p>
              </>
            )}
            {!probationHrAssessmentCurrent(record.data) && (
              <p>
                Đánh giá HR đã lỗi thời. Báo cáo mới hoặc phòng ban đánh giá lại cần HR
                đánh giá lại trước quyết định mới.
              </p>
            )}
          </div>
        )}
        {canHR && open && probationEvaluationCurrent(record.data) && (
          <>
            <p>
              Cần lưu đánh giá HR còn hiệu lực trước quyết định mới. Đề xuất HR là nhận
              xét độc lập; quyết định vẫn phải phù hợp đề xuất phòng ban.
            </p>
            <HrAssessmentForm
              record={record}
              busy={busy}
              onSave={(data) => act("hr-assess", { data })}
            />
          </>
        )}
        {canHR && open && probationHrAssessmentCurrent(record.data) && (
          <form
            className="probation-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (confirmed)
                act("decide", {
                  data: {
                    outcome:
                      evaluation.recommendation === "extend"
                        ? "extended"
                        : evaluation.recommendation === "pass"
                          ? "official"
                          : "terminated",
                    ...(evaluation.recommendation === "extend" ? { extensionEnd } : {}),
                    reason,
                    effectiveDate,
                    confirmed: true,
                  },
                });
            }}
          >
            <h4>Quyết định của HR</h4>
            <p>
              {evaluation.recommendation === "extend"
                ? "Gia hạn thử việc"
                : evaluation.recommendation === "pass"
                  ? "Chuyển nhân viên chính thức"
                  : "Chấm dứt sau thử việc"}{" "}
              theo đề xuất phòng ban.
            </p>
            {evaluation.recommendation === "extend" && (
              <label>
                Ngày kết thúc gia hạn
                <input
                  type="date"
                  required
                  aria-label="Ngày kết thúc gia hạn"
                  min={effectiveDate}
                  value={extensionEnd}
                  onChange={(e) => setExtensionEnd(e.target.value)}
                  disabled={busy}
                />
              </label>
            )}
            <label>
              Căn cứ quyết định
              <>
                <textarea
                  aria-label="Căn cứ quyết định"
                  required
                  maxLength={3000}
                  rows={3}
                  value={reason}
                  disabled={busy}
                  onChange={(e) => setReason(e.target.value)}
                />
                <FieldHelp field={{ type: "textarea", label: "Căn cứ quyết định" }} />
              </>
            </label>
            <label>
              Ngày hiệu lực quyết định
              <>
                <input
                  aria-label="Ngày hiệu lực quyết định"
                  type="date"
                  required
                  min={vietnamToday()}
                  disabled={busy}
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                />
                <FieldHelp
                  field={{
                    type: "date",
                    label: "Ngày hiệu lực quyết định",
                    min: Number(vietnamToday()),
                  }}
                />
              </>
            </label>
            <label className="checkbox-label">
              <>
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  disabled={busy}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
              </>
              Tôi đã kiểm tra đánh giá, hồ sơ và căn cứ quyết định.
              {evaluation.recommendation === "extend"
                ? " Gia hạn sẽ lưu đánh giá đợt này và mở đợt tiếp theo."
                : " Quyết định sẽ khóa kết quả thử việc."}
            </label>
            <button
              className="btn primary"
              disabled={busy || !confirmed || !reason.trim()}
            >
              Ghi nhận quyết định thử việc
            </button>
          </form>
        )}
        {decision && (
          <div className="notice">
            <h4>Quyết định đã ghi nhận</h4>
            <p>
              {decision.outcome === "official"
                ? "Nhân viên chính thức"
                : "Chấm dứt sau thử việc"}{" "}
              · Hiệu lực {date(decision.effectiveDate)}
            </p>
            <p>
              {decision.by} · {date(decision.at, true)}
            </p>
            <p className="probation-text">{decision.reason}</p>
            <p>
              Quyết định không tự tạo hợp đồng, chạy bảng lương, thu hồi thiết bị hoặc
              khóa tài khoản ngoài hệ thống.
            </p>
          </div>
        )}
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
