import { useEffect, useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { Brand } from "../../../components/Brand";
import { Loading } from "../../../components/ui/Loading";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
import { ProbationReportForm } from "../components/ProbationReportForm";
import type { PublicProbation, ProbationReportDraft } from "../../../shared/domain";
export function ProbationReportPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [record, setRecord] = useState<PublicProbation | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    window.history.replaceState(null, "", window.location.pathname);
    setLoaded(false);
    setError("");
    api<PublicProbation>("/public/probation-report", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((data) => {
        if (active) setRecord(data);
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setInvalid(e instanceof ApiError && [400, 410].includes(e.status));
        }
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [token, retry]);
  async function submit(data: ProbationReportDraft) {
    if (!record) return false;
    try {
      setBusy(true);
      setError("");
      setMessage("");
      setRecord(
        await api<PublicProbation>("/public/probation-report/submit", {
          method: "POST",
          body: JSON.stringify({
            token,
            reportCount: record.reportCount,
            data,
            consent: true,
          }),
        }),
      );
      setMessage("Đã nộp báo cáo. Phòng ban và HR sẽ xem xét.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 410) setInvalid(true);
      return false;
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
            <h1>Báo cáo kết quả hội nhập</h1>
            {!loaded ? (
              <Loading />
            ) : (
              record && (
                <>
                  <p>
                    Chào <b>{record.name}</b> · {record.position} · {record.code}
                  </p>
                  <Badge status={record.state} />
                  <p>
                    Hạn liên kết:{" "}
                    {new Date(record.expiresAt).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}{" "}
                    (giờ Việt Nam). Không chia sẻ liên kết.
                  </p>
                  <div className="notice">
                    Báo cáo kết quả công việc, khó khăn và đề xuất; không nhập mật khẩu
                    hoặc dữ liệu khách hàng nhạy cảm. Nội dung đã gửi được giữ trong lịch
                    sử; có thể gửi bổ sung trước khi Trưởng phòng gửi đánh giá HR, không
                    sửa/xóa báo cáo cũ.
                  </div>
                  <button
                    className="btn"
                    disabled={busy || invalid}
                    onClick={() => setRetry((v) => v + 1)}
                  >
                    Cập nhật trạng thái thử việc
                  </button>
                  {record.decision ? (
                    <div className="notice">
                      Đã có quyết định:{" "}
                      {record.decision.outcome === "official"
                        ? "Chuyển nhân viên chính thức"
                        : "Chấm dứt sau thử việc"}{" "}
                      · Hiệu lực {date(record.decision.effectiveDate)}. Vui lòng liên hệ
                      HR về thủ tục tiếp theo.
                    </div>
                  ) : record.reportLocked ? (
                    <p className="notice">Đánh giá đã gửi HR; báo cáo đợt này đã khóa.</p>
                  ) : (
                    !invalid && <ProbationReportForm busy={busy} onSubmit={submit} />
                  )}
                  <div className="employee-document-list">
                    {record.reports.map((report, index) => (
                      <article className="employee-document-card" key={index}>
                        <h2>Báo cáo #{index + 1}</h2>
                        <p>{date(report.at, true)}</p>
                        <p className="probation-text">{report.results}</p>
                        {report.difficulties && (
                          <p className="probation-text">
                            Khó khăn: {report.difficulties}
                          </p>
                        )}
                        {report.proposals && (
                          <p className="probation-text">Đề xuất: {report.proposals}</p>
                        )}
                      </article>
                    ))}
                  </div>
                </>
              )
            )}
            {error && (
              <div role="alert" className="error-box">
                {error}
              </div>
            )}
            {message && (
              <div role="status" className="notice">
                {message}
              </div>
            )}
            {loaded && !record && !invalid && error && (
              <button className="btn" onClick={() => setRetry((v) => v + 1)}>
                Thử lại
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
