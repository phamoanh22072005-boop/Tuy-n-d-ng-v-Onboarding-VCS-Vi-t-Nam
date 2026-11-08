import { useEffect, useState } from "react";
import { Clock, RotateCw } from "lucide-react";
import { api } from "../../../lib/api";

type HistoryEntry = {
  id: number;
  actor?: string;
  action: string;
  created_at: string;
  details?: Record<string, unknown>;
};

const actions: Record<string, string> = {
  create: "Tạo hồ sơ ứng viên",
  update: "Cập nhật hồ sơ",
  submit: "Gửi phê duyệt",
  withdraw: "Thu hồi yêu cầu",
  approve: "Phê duyệt hồ sơ",
  reject: "Từ chối hồ sơ",
  revision: "Yêu cầu chỉnh sửa",
  send_mail: "Gửi email",
  send_evaluation: "Gửi phiếu đánh giá",
  ai_evidence_review: "AI nhận xét hồ sơ",
  ai_review_retry: "Yêu cầu AI nhận xét lại",
  hr_screening_decision: "HR xác nhận kết quả sàng lọc",
  interview_decision: "HR kết luận phỏng vấn",
  candidate_portal_invitation: "Gửi liên kết tra cứu hồ sơ",
  interview_response: "Ứng viên phản hồi lịch phỏng vấn",
};

const decisions: Record<string, string> = {
  continue: "Tiếp tục phỏng vấn",
  reject: "Không phù hợp",
  needs_review: "Cần kiểm tra thêm",
  accepted: "Xác nhận tham gia",
  declined: "Không tham gia",
};

function formatTime(value: string, withTime = false) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Chưa rõ thời gian";
  return parsed.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function CandidateHistory({ id, version }: { id: string; version: number }) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<HistoryEntry[]>(`/records/candidates/${id}/history`, {
      signal: controller.signal,
    })
      .then((rows) => {
        if (!controller.signal.aborted) setEntries(rows);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, version, reload]);

  return (
    <section className="candidate-history" aria-label="Nhật ký hồ sơ">
      <div className="candidate-history-header">
        <div>
          <h4>Nhật ký hồ sơ</h4>
          <p>Theo dõi các thao tác trên hồ sơ, mới nhất ở trên.</p>
        </div>
        {!loading && !error && <span>{entries.length} hoạt động</span>}
      </div>
      {loading ? (
        <p role="status">Đang tải nhật ký...</p>
      ) : error ? (
        <div className="ws-empty-card">
          <p role="alert">{error}</p>
          <button className="btn" onClick={() => setReload((n) => n + 1)}>
            <RotateCw size={14} /> Thử lại
          </button>
        </div>
      ) : !entries.length ? (
        <div className="ws-empty-card">
          <Clock size={32} className="empty-icon" />
          <p>Chưa có hoạt động nào được ghi nhận.</p>
          <span>Các thay đổi trên hồ sơ sẽ xuất hiện tại đây.</span>
        </div>
      ) : (
        <ol className="candidate-history-list">
          {entries.map((entry, index) => {
            const details = entry.details || {};
            const day = formatTime(entry.created_at);
            const showDay =
              index === 0 || day !== formatTime(entries[index - 1].created_at);
            const decision =
              typeof details.decision === "string"
                ? decisions[details.decision]
                : undefined;
            return (
              <li key={entry.id}>
                {showDay && <h5 className="candidate-history-day">{day}</h5>}
                <article className="candidate-history-event">
                  <span className="candidate-history-avatar" aria-hidden="true">
                    {(entry.actor || "Hệ thống").trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="candidate-history-content">
                    <div className="candidate-history-event-header">
                      <strong>{actions[entry.action] || "Cập nhật hồ sơ"}</strong>
                      <time dateTime={entry.created_at}>
                        {formatTime(entry.created_at, true)}
                      </time>
                    </div>
                    <p className="candidate-history-actor">{entry.actor || "Hệ thống"}</p>
                    {decision && <p className="candidate-history-result">{decision}</p>}
                    {typeof details.to === "string" && (
                      <p className="candidate-history-result">
                        {typeof details.from === "string" && <>{details.from} → </>}
                        {details.to}
                      </p>
                    )}
                    {["reason", "note", "notes"].map((key) =>
                      typeof details[key] === "string" && details[key] ? (
                        <p key={key} className="candidate-history-note">
                          {String(details[key])}
                        </p>
                      ) : null,
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
