import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { Modal } from "../../../components/ui/Modal";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { Loading } from "../../../components/ui/Loading";
import { useToast } from "../../../stores/toast.store";
import {
  interviewDecisions,
  type EvaluationSummary,
  type RecordItem,
} from "../../../shared/domain";
import {
  EvaluationHrConclusion,
  type HrInterviewConclusion,
} from "./EvaluationHrConclusion";

type Review = EvaluationSummary & {
  candidate: RecordItem;
  decision: HrInterviewConclusion | null;
};

export function EvaluationHrReviewModal({
  record,
  onClose,
  onSaved,
}: {
  record: RecordItem;
  onClose: () => void;
  onSaved: (decision: HrInterviewConclusion) => void;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [result, setResult] = useState<string>(interviewDecisions[0]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const show = useToast((s) => s.show);
  useEffect(() => {
    let active = true;
    api<Review>(`/evaluations/${record.id}/hr-review`)
      .then((value) => {
        if (!active) return;
        setReview(value);
        setResult(value.decision?.result || interviewDecisions[0]);
        setNotes(value.decision?.notes || "");
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [record.id]);
  return (
    <Modal
      open
      onClose={onClose}
      title="Nhận xét và kết luận của HR"
      description={`${record.code} · ${record.data.name || "Phiếu đánh giá"}`}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!review || busy || review.decision) return;
          try {
            setBusy(true);
            setError("");
            const saved = await api<{ decision: HrInterviewConclusion }>(
              `/evaluations/${record.id}/hr-review`,
              {
                method: "POST",
                body: JSON.stringify({
                  version: review.candidate.version,
                  result,
                  notes,
                }),
              },
            );
            show("Đã lưu nhận xét và kết luận của HR.");
            onSaved(saved.decision);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="modal-body">
          {!review && !error && <Loading />}
          {review && (
            <>
              <h3>Nhận xét của người phỏng vấn</h3>
              {review.items.map((item) => (
                <section className="notice" key={item.id}>
                  <b>{item.interviewer}</b> · {item.round} · {item.score}/75
                  <p style={{ whiteSpace: "pre-wrap" }}>{item.notes}</p>
                  <p>{item.result}</p>
                </section>
              ))}
              {!review.count && (
                <p className="notice">
                  Chưa có phiếu đánh giá hoàn thành để HR kết luận.
                </p>
              )}
              {review.decision ? (
                <EvaluationHrConclusion decision={review.decision} />
              ) : (
                <div className="form-grid">
                  <label className="form-field">
                    <span>
                      Trạng thái đánh giá <em>*</em>
                    </span>
                    <CustomSelect
                      ariaLabel="Trạng thái đánh giá"
                      value={result}
                      onChange={setResult}
                      options={interviewDecisions.map((value, i) => ({
                        value,
                        label: ["Phù hợp", "Cân nhắc", "Chưa phù hợp"][i],
                      }))}
                    />
                  </label>
                  <label className="form-field section-start">
                    <span>
                      Nhận xét tổng hợp của HR <em>*</em>
                    </span>
                    <textarea
                      aria-label="Nhận xét tổng hợp của HR"
                      rows={4}
                      required
                      maxLength={3000}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                </div>
              )}
            </>
          )}
          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Đóng
          </button>
          {!review?.decision && (
            <button
              type="submit"
              className="btn primary"
              disabled={busy || !review?.count || !notes.trim()}
            >
              {busy ? "Đang lưu…" : "Lưu kết luận"}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
