import { useState } from "react";
import { api } from "../../lib/api";
export function CandidatePortalPage() {
  const [token] = useState(() => {
    const value = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    return value;
  });
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="panel" style={{ maxWidth: 900, margin: "32px auto", padding: 24 }}>
      <h1>Cổng thông tin ứng viên</h1>
      <p>
        Liên kết riêng tư, không chia sẻ cho người khác. Liên hệ HR để cấp lại khi hết
        hạn.
      </p>
      {!data && (
        <button
          className="btn primary"
          disabled={busy || !/^[a-f0-9]{64}$/.test(token)}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              setData(
                await api("/public/candidate-portal", {
                  method: "POST",
                  body: JSON.stringify({ token }),
                }),
              );
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Xem hồ sơ của tôi
        </button>
      )}
      {!token && <p>Thiếu liên kết truy cập. Vui lòng mở link trong email HR gửi.</p>}
      {data && (
        <>
          <h2>
            {data.name} ? {data.code}
          </h2>
          <p>
            {data.position} ? {data.status}
          </p>
          <h3>Lịch phỏng vấn</h3>
          {data.interviews.map((r: any) => (
            <div className="notice" key={r.code}>
              {r.code} ? {r.scheduledAt} ? {r.format} ? {r.status}
              <p>Phản hồi: {r.response}</p>
            </div>
          ))}
          <h3>Thư mời nhận việc</h3>
          {data.offers.map((r: any) => (
            <div className="notice" key={r.code}>
              {r.code} ? {r.startDate} ? {r.response}
            </div>
          ))}
          <h3>Hội nhập</h3>
          {data.onboarding.map((r: any) => (
            <div className="notice" key={r.code}>
              {r.planName || r.code} ? {r.status} ? {r.progress}%
            </div>
          ))}
          <p>Phản hồi lịch/Offer và nộp tài liệu qua link riêng trong email tương ứng.</p>
        </>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </main>
  );
}
