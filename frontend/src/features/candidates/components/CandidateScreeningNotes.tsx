import { useEffect, useId, useState } from "react";
import { api } from "../../../lib/api";
import type { RecordItem } from "../../../shared/domain";

export function CandidateScreeningNotes({
  record,
  canEdit,
  onUpdated,
}: {
  record: RecordItem;
  canEdit: boolean;
  onUpdated: (record: RecordItem) => void;
}) {
  const inputId = useId();
  const savedNotes = String(record.data.notes || "");
  const [notes, setNotes] = useState(savedNotes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setNotes(savedNotes);
    setError("");
  }, [record.id, savedNotes]);

  useEffect(() => setSaved(false), [record.id]);

  return (
    <section className="hr-decision-form-card">
      <form
        className="candidate-screening-notes-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!canEdit || busy) return;
          setBusy(true);
          setError("");
          setSaved(false);
          try {
            const updated = await api<RecordItem>(`/records/candidates/${record.id}`, {
              method: "PUT",
              body: JSON.stringify({
                data: { ...record.data, notes: notes.trim() },
                status: record.status,
                version: record.version,
              }),
            });
            onUpdated(updated);
            setSaved(true);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="hr-form-title-group">
          <h4>
            <label htmlFor={inputId}>Nhận xét / Ghi chú sàng lọc ban đầu</label>
          </h4>
        </div>
        <textarea
          id={inputId}
          className="decision-textarea"
          rows={4}
          placeholder="Ghi nhận nhận xét sau khi kiểm tra sơ bộ hồ sơ ứng viên..."
          value={notes}
          readOnly={!canEdit}
          disabled={busy}
          onChange={(event) => {
            setNotes(event.target.value);
            setSaved(false);
          }}
        />
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        {saved && <p role="status">Đã lưu ghi chú sàng lọc.</p>}
        {canEdit && (
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || notes === savedNotes}
          >
            {busy ? "Đang lưu..." : "Lưu ghi chú sàng lọc"}
          </button>
        )}
      </form>
    </section>
  );
}
