import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useState } from "react";
import { api } from "../../../lib/api";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
import {
  employeeDocumentSlots,
  employeeDocumentLabels,
  legacyEmployeeDocumentSlots,
  type RecordItem,
} from "../../../shared/domain";
export function EmployeeDocumentsPanel({
  record,
  canManage,
  onUpdated,
}: {
  record: RecordItem;
  canManage: boolean;
  onUpdated: (record: RecordItem) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [questionnaireUrl, setQuestionnaireUrl] = useState("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [confirmSend, setConfirmSend] = useState(false);
  async function act(path: string, body: object | FormData) {
    try {
      setBusy(true);
      setError("");
      const updated = await api<RecordItem>(
        `/records/employeeFiles/${record.id}/${path}`,
        { method: "POST", body: body instanceof FormData ? body : JSON.stringify(body) },
      );
      onUpdated(updated);
      setConfirmSend(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="employee-documents">
      <h3>Ứng viên tự khai thông tin · HR tải tài liệu</h3>
      {canManage && (
        <div className="notice">
          <p>
            Tạo liên kết phiếu thông tin và gửi riêng cho ứng viên. Liên kết có hiệu lực 7
            ngày, gửi một lần; tạo lại sẽ thu hồi liên kết trước. Tài liệu do HR tải tại
            checklist bên dưới.
          </p>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              setQuestionnaireUrl("");
              try {
                const result = await api<{ url: string; record: RecordItem }>(
                  `/records/employeeFiles/${record.id}/questionnaire-link`,
                  { method: "POST", body: JSON.stringify({ version: record.version }) },
                );
                setQuestionnaireUrl(result.url);
                onUpdated(result.record);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Tạo / thay thế liên kết phiếu thông tin
          </button>
          {questionnaireUrl && (
            <div>
              <label>
                Liên kết gửi ứng viên
                <input
                  readOnly
                  value={questionnaireUrl}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(questionnaireUrl);
                  } catch {
                    setError("Hãy chọn và sao chép liên kết trong ô bên trên.");
                  }
                }}
              >
                Sao chép liên kết
              </button>
            </div>
          )}
        </div>
      )}
      <h3>Checklist tài liệu nhân viên mới</h3>
      <p>
        Mã ứng viên: <b>{record.data.candidateCode || "—"}</b> · Họ và tên:{" "}
        <b>{record.data.name}</b>
      </p>
      <p role="status">
        Đã nộp:{" "}
        <b>
          {employeeDocumentSlots(record.data).filter((slot) => slot.document).length}/
          {employeeDocumentSlots(record.data).length}
        </b>{" "}
        nhóm tài liệu
      </p>
      {record.data.documentChecklistVersion !== 2 && (
        <div className="notice">
          <p>
            Checklist cũ gồm 4 nhóm. Chuyển sang 8 nhóm để quản lý đầy đủ CCCD, sơ yếu lý
            lịch, giấy khám sức khỏe, bằng cấp / chứng chỉ, BHXH và các hợp đồng thử việc,
            bảo mật, lao động. File cũ được giữ nguyên nhãn và không tự động tính vào
            checklist mới.
          </p>
          {canManage && (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                act("document-checklist/enable", { version: record.version })
              }
            >
              Chuyển sang checklist 8 nhóm tài liệu
            </button>
          )}
          <p>
            Thao tác này không gửi email. HR có thể tải và kiểm tra tài liệu ngay sau khi
            chuyển.
          </p>
        </div>
      )}
      {record.data.documentChecklistVersion === 2 &&
        legacyEmployeeDocumentSlots(record.data).some((slot) => slot.document) && (
          <section aria-label="Tài liệu checklist cũ">
            <h4>Tài liệu checklist cũ (không tính vào 8 nhóm mới)</h4>
            {legacyEmployeeDocumentSlots(record.data)
              .filter((slot) => slot.document)
              .map(({ index, label, document }) => (
                <p key={index}>
                  {label}:{" "}
                  {canManage ? (
                    <a
                      className="text-link"
                      href={`/api/files/${document!.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {document!.name}
                    </a>
                  ) : (
                    document!.name
                  )}{" "}
                  · {employeeDocumentLabels[document!.status]}
                </p>
              ))}
          </section>
        )}
      {record.data.documentWorkflowVersion !== 1 && (
        <div className="notice">
          Hồ sơ cũ đang dùng checklist thủ công. Chuyển sang checklist 8 nhóm hoặc gửi yêu
          cầu nộp hồ sơ để kiểm tra từng file; checklist cũ không được coi là tài liệu đã
          xác nhận.
        </div>
      )}
      <p className="muted">
        Chỉ tài liệu được HR xác nhận mới tính vào tiến độ. File nộp lại phải được kiểm
        tra lại.
      </p>
      {record.data.documentRequestSentAt && (
        <p>
          Yêu cầu gần nhất: {date(record.data.documentRequestSentAt, true)} · Hạn:{" "}
          {date(record.data.documentRequestExpiresAt, true)}
        </p>
      )}
      {canManage && (
        <>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => setConfirmSend(!confirmSend)}
          >
            Gửi yêu cầu nộp / bổ sung hồ sơ
          </button>
          {confirmSend && (
            <div className="notice">
              <p>
                Email sẽ được gửi đến ứng viên. Liên kết có hiệu lực 14 ngày và thay thế
                liên kết cũ. Cần cấu hình SMTP.
              </p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => act("document-request", { version: record.version })}
              >
                Xác nhận gửi yêu cầu
              </button>
            </div>
          )}
        </>
      )}
      <div className="employee-document-list">
        {employeeDocumentSlots(record.data).map(({ index, label, document }) => (
          <article className="employee-document-card" key={index}>
            <div className="employee-document-heading">
              <h4>{label}</h4>
              <Badge
                status={document ? employeeDocumentLabels[document.status] : "Chưa nộp"}
              />
            </div>
            {document && (
              <>
                {canManage ? (
                  <a
                    className="text-link document-filename"
                    href={`/api/files/${document.fileId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {document.name}
                  </a>
                ) : (
                  <span className="document-filename">{document.name}</span>
                )}
                <p>
                  Nộp lúc {date(document.submittedAt, true)} · Lần {document.revision}
                </p>
                {document.reviewedBy && (
                  <p>
                    Kiểm tra: {document.reviewedBy} · {date(document.reviewedAt, true)}
                  </p>
                )}
                {document.note && <div className="notice">{document.note}</div>}
              </>
            )}
            {canManage && record.data.documentWorkflowVersion === 1 && (
              <>
                {document?.status !== "approved" && (
                  <label className="document-upload">
                    {document
                      ? "Nộp lại tài liệu (HR hỗ trợ)"
                      : "Tải tài liệu lên (HR hỗ trợ)"}
                    <>
                      <input
                        aria-label={`Tải ${label}`}
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const body = new FormData();
                            body.append("file", file);
                            body.append("version", String(record.version));
                            act(`documents/${index}/upload`, body);
                          }
                          e.target.value = "";
                        }}
                      />
                      <FieldHelp field={{ type: "file", label: `Tải ${label}` }} />
                    </>
                  </label>
                )}
                {document && (
                  <>
                    <label>
                      Nhận xét / yêu cầu bổ sung cho {label}
                      <>
                        <textarea
                          rows={2}
                          maxLength={2000}
                          disabled={busy}
                          value={notes[index] || ""}
                          onChange={(e) =>
                            setNotes((value) => ({ ...value, [index]: e.target.value }))
                          }
                        />
                        <FieldHelp
                          field={{
                            type: "textarea",
                            label: "Nhận xét / yêu cầu bổ sung cho",
                          }}
                        />
                      </>
                    </label>
                    <div className="document-actions">
                      {document.status === "pending" && (
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() =>
                            act(`documents/${index}/review`, {
                              version: record.version,
                              status: "approved",
                              note: notes[index] || "",
                            })
                          }
                        >
                          Xác nhận {label}
                        </button>
                      )}
                      <button
                        className="btn"
                        disabled={busy || !notes[index]?.trim()}
                        onClick={() =>
                          act(`documents/${index}/review`, {
                            version: record.version,
                            status: "revision",
                            note: notes[index],
                          })
                        }
                      >
                        Yêu cầu bổ sung {label}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </article>
        ))}
      </div>
      <p className="muted">
        PDF, DOC, DOCX, JPG, PNG, WebP · Tối đa 10 MB/file. Không gửi hồ sơ cá nhân qua
        liên kết không tin cậy.
      </p>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
