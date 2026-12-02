import { date } from "../../../lib/format";

export type HrInterviewConclusion = {
  result: string;
  notes: string;
  by: string;
  at?: string;
  current?: boolean;
};

export function EvaluationHrConclusion({
  decision,
  compact = false,
}: {
  decision?: HrInterviewConclusion | null;
  compact?: boolean;
}) {
  if (!decision) return null;
  return (
    <section className="notice" aria-label="Kết luận của HR">
      {compact ? <strong>Kết luận HR</strong> : <h3>Kết luận của HR</h3>}
      <p>
        <b>{decision.result}</b>
      </p>
      <p
        style={
          compact
            ? {
                whiteSpace: "pre-wrap",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }
            : { whiteSpace: "pre-wrap" }
        }
        title={compact ? decision.notes : undefined}
      >
        {decision.notes}
      </p>
      {!compact && (
        <p>
          HR: {decision.by}
          {decision.at && <> · {date(decision.at, true)}</>}
        </p>
      )}
      {decision.current === false && (
        <p className="danger-text">
          Phiếu đánh giá hoặc vị trí ứng tuyển đã thay đổi sau kết luận này.
        </p>
      )}
    </section>
  );
}
