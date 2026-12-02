import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { useToast } from "../../../stores/toast.store";
import { Loading } from "../../../components/ui/Loading";
import {
  interviewDecisions,
  type RecordItem,
  type EvaluationSummary,
} from "../../../shared/domain";
export function InterviewSummary({
  candidate,
  canConclude,
  onChanged,
}: {
  candidate: RecordItem;
  canConclude: boolean;
  onChanged: () => void;
}) {
  const [summary, setSummary] = useState<
    (EvaluationSummary & { decision: any; decisionCurrent: boolean }) | null
  >(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<string>(interviewDecisions[0]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const show = useToast((s) => s.show);
  useEffect(() => {
    let active = true;
    setSummary(null);
    setError("");
    api(`/candidates/${candidate.id}/interview-summary`)
      .then((value) => { if (active) setSummary(value); })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [candidate.id, candidate.version, candidate.data.position, candidate.data.positionId]);
  return (
    <section className="linked-card">
      <h3>Tổng hợp phỏng vấn</h3>
      {!summary && !error ? (
        <Loading />
      ) : summary ? (
        <>
          <div className="score-summary">
            {summary.count} phiếu hoàn thành · Điểm trung bình:{" "}
            <b>{summary.average === null ? "—" : `${summary.average} / 75`}</b>
          </div>
          <p>
            Điểm hỗ trợ tham khảo; kết luận tuyển dụng do HR quyết định, không tự động
            theo điểm.
          </p>
          {summary.items.map((item) => (
            <div className="notice" key={item.id}>
              <b>{item.interviewer}</b> · {item.round} · {item.score}/75
              <p>{item.result}</p>
              <p>{item.notes}</p>
            </div>
          ))}
          {summary.decision && (
            <div className="notice">
              <b>{summary.decision.result}</b>
              <p>{summary.decision.notes}</p>
              <p>HR: {summary.decision.by}</p>
              {!summary.decisionCurrent && (
                <p className="danger-text">
                  Phiếu đánh giá hoặc vị trí ứng tuyển đã thay đổi. Cần HR tổng hợp lại trước khi gửi offer.
                </p>
              )}
            </div>
          )}
          {canConclude && !summary.decision && (
            <>
              <label>
                Kết luận của HR
                <>
                  <select value={result} onChange={(e) => setResult(e.target.value)}>
                    {interviewDecisions.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </>
              </label>
              <label>
                Nhận xét tổng hợp
                <>
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <FieldHelp field={{ type: "textarea", label: "Nhận xét tổng hợp" }} />
                </>
              </label>
              <button
                className="btn primary"
                disabled={busy || !notes.trim() || !summary.count}
                onClick={async () => {
                  try {
                    setBusy(true);
                    setError("");
                    await api(`/candidates/${candidate.id}/interview-decision`, {
                      method: "POST",
                      body: JSON.stringify({ version: candidate.version, result, notes }),
                    });
                    show("Đã lưu kết luận phỏng vấn.");
                    onChanged();
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Lưu kết luận phỏng vấn
              </button>
            </>
          )}
        </>
      ) : null}
      {error && <div className="error-box">{error}</div>}
    </section>
  );
}
