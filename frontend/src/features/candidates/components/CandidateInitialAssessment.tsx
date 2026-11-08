import { useEffect, useId, useState } from "react";
import { Target, Save, Loader2, MessageSquareText } from "lucide-react";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { api } from "../../../lib/api";
import type { RecordItem } from "../../../shared/domain";
import { candidateStatusOptions } from "../../../shared/policies/candidate-workflow";
import { useToast } from "../../../stores/toast.store";

export function CandidateInitialAssessment({
  record,
  canEdit,
  onUpdated,
}: {
  record: RecordItem;
  canEdit: boolean;
  onUpdated: (updated: RecordItem) => void;
}) {
  const fitId = useId();
  const notesId = useId();
  const showToast = useToast((s) => s.show);
  const savedFit =
    record.data.fit !== undefined && record.data.fit !== ""
      ? Number(record.data.fit)
      : 80;
  const [fit, setFit] = useState(savedFit);
  const [status, setStatus] = useState(record.status);
  const savedNotes = String(record.data.notes || "");
  const [notes, setNotes] = useState(savedNotes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasChanges = fit !== savedFit || status !== record.status || notes !== savedNotes;

  useEffect(() => {
    setFit(savedFit);
    setStatus(record.status);
    setNotes(savedNotes);
    setError("");
  }, [record.id, record.version, record.status, savedFit, savedNotes]);

  return (
    <section className="initial-assessment-card" aria-labelledby={`${fitId}-title`}>
      <form
        className="initial-assessment-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!canEdit || busy) return;
          setBusy(true);
          setError("");
          try {
            const updated = await api<RecordItem>(`/records/candidates/${record.id}`, {
              method: "PUT",
              body: JSON.stringify({
                data: { ...record.data, fit, notes: notes.trim() },
                status,
                version: record.version,
              }),
            });
            onUpdated(updated);
            showToast("Đã lưu đánh giá ban đầu và trạng thái hồ sơ.");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <header className="initial-assessment-header">
          <span className="initial-assessment-icon">
            <Target size={20} />
          </span>
          <div>
            <h3 id={`${fitId}-title`}>Đánh giá ban đầu & Trạng thái hồ sơ</h3>
            <p>Ghi nhận đánh giá của HR sau khi xem xét hồ sơ ứng viên.</p>
          </div>
        </header>
        <div className="initial-assessment-body">
          <div className="initial-assessment-grid">
            <div className="form-ctrl-group initial-assessment-field">
              <label>Trạng thái tuyển dụng</label>
              <CustomSelect
                ariaLabel="Trạng thái tuyển dụng"
                value={status}
                onChange={setStatus}
                disabled={!canEdit || busy}
                options={candidateStatusOptions(record.status).map((s) => ({
                  value: s,
                  label: s,
                }))}
              />
              <p className="initial-assessment-help">
                Chọn bước tiếp theo trong quy trình tuyển dụng.
              </p>
            </div>
            <div className="form-ctrl-group initial-assessment-field">
              <div className="initial-assessment-fit-heading">
                <label htmlFor={fitId}>Mức độ phù hợp do HR đánh giá</label>
                <output
                  htmlFor={fitId}
                  className={`fit-display-badge ${fit >= 80 ? "high" : fit >= 60 ? "medium" : "low"}`}
                >
                  {fit}%
                </output>
              </div>
              <div className="fit-slider-group">
                <input
                  id={fitId}
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={fit}
                  onChange={(event) => setFit(Number(event.target.value))}
                  disabled={!canEdit || busy}
                  className="fit-range-input"
                />
              </div>
              <div className="initial-assessment-scale" aria-hidden="true">
                <span>0% · Thấp</span>
                <span>100% · Cao</span>
              </div>
            </div>
          </div>
          <div className="form-ctrl-group initial-assessment-notes">
            <label htmlFor={notesId}>
              <MessageSquareText size={15} aria-hidden="true" />
              Nhận xét / Ghi chú sàng lọc ban đầu
            </label>
            <textarea
              id={notesId}
              className="decision-textarea"
              rows={4}
              placeholder="Nhận xét về kinh nghiệm, kỹ năng, điểm phù hợp và nội dung cần làm rõ..."
              value={notes}
              readOnly={!canEdit}
              disabled={busy}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
        </div>
        {canEdit && (
          <footer className="initial-assessment-footer">
            <span role="status" className={hasChanges ? "has-changes" : ""}>
              {busy
                ? "Đang lưu đánh giá…"
                : hasChanges
                  ? "Có thay đổi chưa lưu"
                  : "Chưa có thay đổi mới"}
            </span>
            <button type="submit" className="btn primary" disabled={busy || !hasChanges}>
              {busy ? (
                <Loader2 size={15} className="spin-animation" />
              ) : (
                <Save size={15} />
              )}
              {busy ? "Đang lưu…" : "Lưu đánh giá"}
            </button>
          </footer>
        )}
      </form>
    </section>
  );
}
