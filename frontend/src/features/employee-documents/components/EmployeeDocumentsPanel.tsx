import { useState } from "react";
import { api } from "../../../lib/api";
import {
  employeeDocumentSlots,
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
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const slots = employeeDocumentSlots(record.data);
  const archived = legacyEmployeeDocumentSlots(record.data).filter(
    (slot) => slot.document?.fileId,
  );
  async function upload(index: number, file: File) {
    try {
      setBusy(true);
      setError("");
      setMessage("");
      const body = new FormData();
      body.append("file", file);
      body.append("version", String(record.version));
      const updated = await api<RecordItem>(
        `/records/employeeFiles/${record.id}/documents/${index}/upload`,
        { method: "POST", body },
      );
      onUpdated(updated);
      setMessage("Đã tải tài liệu lên.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="employee-documents" aria-label="Checklist tài liệu">
      <h3>Checklist tài liệu</h3>
      <p role="status">
        Đã tải lên:{" "}
        <b>
          {slots.filter((slot) => slot.document?.fileId).length}/{slots.length}
        </b>{" "}
        tài liệu
      </p>
      <div className="employee-document-list">
        {slots.map(({ index, label, document, required }) => (
          <article className="employee-document-card" key={index}>
            <div className="employee-document-heading">
              <h4>{label} {required && <em aria-label="Bắt buộc">*</em>}</h4>
            </div>
            {document?.fileId ? (
              canManage ? (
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
              )
            ) : (
              <p className="muted">Chưa tải file</p>
            )}
            {canManage && (
              <label className="document-upload">
                {document?.fileId ? "Tải file thay thế" : "Tải file lên"}
                <input
                  aria-label={`Tải ${label}`}
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload(index, file);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </article>
        ))}
      </div>
      <p className="muted">* Bắt buộc. Hồ sơ BHXH chỉ nộp nếu có. PDF, DOC, DOCX, JPG, PNG, WebP · Tối đa 10 MB/file.</p>
      {!!archived.length && (
        <details>
          <summary>Tài liệu đã lưu trước đây ({archived.length})</summary>
          {archived.map(({ index, label, document }) => (
            <p key={index}>
              {label}:{" "}
              {canManage ? (
                <a
                  className="text-link document-filename"
                  href={`/api/files/${document!.fileId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {document!.name}
                </a>
              ) : (
                document!.name
              )}
            </p>
          ))}
        </details>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
    </section>
  );
}
