import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { Brand } from "../../../components/Brand";
import { Loading } from "../../../components/ui/Loading";
import { interviewTimestamp } from "../../../shared/domain";

export function InterviewResponsePage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [invitation, setInvitation] = useState<{
    name: string;
    position: string;
    scheduledAt: string;
    format: string;
    round: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
    api("/public/interview-invitation", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then(setInvitation)
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, [token]);
  async function reply(answer: string) {
    try {
      setBusy(true);
      setError("");
      const result = await api("/public/interview-response", {
        method: "POST",
        body: JSON.stringify({ token, answer, note }),
      });
      setSuccess(result.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="careers">
      <header className="careers-header">
        <Brand />
      </header>
      <main className="careers-main">
        <section className="panel">
          <div className="modal-body">
            <h1>Phản hồi lời mời phỏng vấn</h1>
            {!loaded ? (
              <Loading />
            ) : success ? (
              <div className="notice" role="status">
                {success} Bộ phận HR sẽ tiếp nhận phản hồi của bạn.
              </div>
            ) : invitation ? (
              <>
                <p>
                  Chào {invitation.name}, bạn được mời phỏng vấn vị trí{" "}
                  <b>{invitation.position}</b>.
                </p>
                <div className="notice">
                  {new Date(interviewTimestamp(invitation.scheduledAt)).toLocaleString(
                    "vi-VN",
                    { timeZone: "Asia/Ho_Chi_Minh" },
                  )}{" "}
                  · {invitation.format} · {invitation.round}
                </div>
                <label>
                  Ghi chú cho HR (không bắt buộc)
                  <>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <FieldHelp
                      field={{
                        type: "textarea",
                        label: "Ghi chú cho HR (không bắt buộc)",
                      }}
                    />
                  </>
                </label>
                <div className="modal-footer">
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => reply("declined")}
                  >
                    Không thể tham gia
                  </button>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => reply("accepted")}
                  >
                    Xác nhận tham gia
                  </button>
                </div>
              </>
            ) : null}
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
