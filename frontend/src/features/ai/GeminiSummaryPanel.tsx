import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { RecordItem } from "../../shared/domain";
import { aiSourceIsStale } from "../../shared/policies/ai-screening";
export function GeminiSummaryPanel({
  record,
  canReview,
  onUpdated,
}: {
  record: RecordItem;
  canReview: boolean;
  onUpdated: (record: RecordItem) => void;
}) {
  const [configured, setConfigured] = useState(false);
  const [evidence, setEvidence] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/ai/gemini/config")
      .then((result) => setConfigured(result.configured))
      .catch((e) => setError(e.message));
  }, [record.id]);
  const saved = record.data.geminiSummary;
  return (
    <section className="linked-card">
      <h3>Gemini – Tóm tắt thông tin nghề nghiệp trong CV</h3>
      <p>
        AI chỉ trích xuất thông tin đã ghi trong CV; không chấm mức phù hợp, phân loại
        đạt/không đạt hay quyết định tuyển dụng. HR cần đối chiếu lại với tài liệu gốc.
      </p>
      {!configured && (
        <div className="notice">Chưa bật hoặc cấu hình Gemini trên máy chủ.</div>
      )}
      {saved && (
        <>
          <p>
            {saved.model} · {saved.by} · {saved.at}
          </p>
          {aiSourceIsStale(saved, record) && (
            <div className="notice">
              Hồ sơ đã thay đổi; bản tóm tắt này có thể không còn cập nhật.
            </div>
          )}
          {(
            [
              ["education", "Học vấn"],
              ["skills", "Kỹ năng"],
              ["certifications", "Chứng chỉ"],
              ["missingInformation", "Thông tin nghề nghiệp chưa được ghi rõ"],
            ] as const
          ).map(([key, title]) => (
            <div key={key}>
              <h4>{title}</h4>
              <ul>
                {(saved.summary[key] || []).map((text: string, i: number) => (
                  <li key={i}>{text}</li>
                ))}
              </ul>
              {!saved.summary[key]?.length && <p>Không có thông tin được trích xuất.</p>}
            </div>
          ))}
          <h4>Kinh nghiệm đã ghi trong CV</h4>
          {(saved.summary.experience || []).map(
            (item: { role: string; description: string }, i: number) => (
              <p key={i}>
                <b>{item.role}</b>: {item.description}
              </p>
            ),
          )}
        </>
      )}
      {canReview && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            try {
              const result = await api<RecordItem>(
                `/candidates/${record.id}/gemini-summary`,
                {
                  method: "POST",
                  body: JSON.stringify({ version: record.version, evidence, consent }),
                },
              );
              onUpdated(result);
              setEvidence("");
              setConsent(false);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Nội dung nghề nghiệp từ CV đã kiểm tra
            <textarea
              required
              rows={6}
              minLength={20}
              maxLength={16000}
              value={evidence}
              disabled={busy}
              onChange={(event) => setEvidence(event.target.value)}
            />
            <small className="field-help">
              Dán phần học vấn, kỹ năng, kinh nghiệm và chứng chỉ. Xóa tên, email, số điện
              thoại, ngày sinh, giới tính và thông tin nhạy cảm trước khi gửi. Chưa tự đọc
              tệp PDF/DOC/DOCX.
            </small>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              required
              checked={consent}
              disabled={busy}
              onChange={(event) => setConsent(event.target.checked)}
            />
            Tôi có quyền gửi phần nội dung đã loại bỏ thông tin cá nhân đến Google Gemini.
            Yêu cầu có thể phát sinh phí.
          </label>
          <button className="btn primary" disabled={!configured || !consent || busy}>
            {busy ? "Đang tóm tắt…" : "Tóm tắt bằng Gemini"}
          </button>
        </form>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
