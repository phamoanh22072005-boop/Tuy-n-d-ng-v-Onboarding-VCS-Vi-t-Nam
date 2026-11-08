import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { Brand } from "../../../components/Brand";
import { Loading } from "../../../components/ui/Loading";
import { date, money } from "../../../lib/format";
import { location, type PublicOffer } from "../../../shared/domain";
export function OfferResponsePage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [offer, setOffer] = useState<PublicOffer | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [answer, setAnswer] = useState<"accepted" | "declined">("accepted");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [success, setSuccess] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    window.history.replaceState(null, "", window.location.pathname);
    setLoaded(false);
    setError("");
    api<PublicOffer>("/public/offer-invitation", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((result) => {
        if (active) setOffer(result);
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setInvalid(e instanceof ApiError && [400, 409, 410].includes(e.status));
        }
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [token, retry]);
  async function reply() {
    try {
      setBusy(true);
      setError("");
      const result = await api<{ message: string }>("/public/offer-response", {
        method: "POST",
        body: JSON.stringify({ token, answer, note }),
      });
      setSuccess(result.message);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && [409, 410].includes(e.status)) setInvalid(true);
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
            <h1>Thư mời nhận việc</h1>
            {!loaded ? (
              <Loading />
            ) : success ? (
              <div className="notice" role="status">
                {success}
              </div>
            ) : (
              offer && (
                <>
                  <p>
                    Chào <b>{offer.name}</b>, VCS Việt Nam trân trọng mời bạn gia nhập vị
                    trí <b>{offer.position}</b>.
                  </p>
                  <div className="detail-grid">
                    <div>
                      <small>Phòng ban</small>
                      <div>{offer.department}</div>
                    </div>
                    <div>
                      <small>Ngày nhận việc</small>
                      <div>{date(offer.startDate)} · 08:00</div>
                    </div>
                    <div>
                      <small>Loại hợp đồng</small>
                      <div>{offer.contract}</div>
                    </div>
                    <div>
                      <small>Quản lý trực tiếp</small>
                      <div>{offer.manager}</div>
                    </div>
                    <div>
                      <small>Lương chính thức (Gross)</small>
                      <div>{money(offer.salary)}/tháng</div>
                    </div>
                    <div>
                      <small>Lương thử việc (Gross)</small>
                      <div>{money(offer.probationSalary)}/tháng</div>
                    </div>
                    <div>
                      <small>Thử việc</small>
                      <div>
                        {offer.probationMonths} tháng · {date(offer.probationStart)} –{" "}
                        {date(offer.probationEnd)}
                      </div>
                    </div>
                    <div>
                      <small>Phụ cấp ăn trưa/đi lại</small>
                      <div>{money(offer.mealAllowance)}/tháng</div>
                    </div>
                    <div>
                      <small>Phụ cấp điện thoại/thiết bị</small>
                      <div>{money(offer.phoneAllowance)}/tháng</div>
                    </div>
                    <div>
                      <small>Thưởng/KPI</small>
                      <div>{offer.bonus}</div>
                    </div>
                  </div>
                  <div className="notice">
                    <p>{location}</p>
                    <p>Thứ 2 – sáng thứ 7, 08:00–17:30 · BHXH theo quy định công ty.</p>
                    <p>
                      Hạn phản hồi:{" "}
                      {new Date(offer.responseExpiresAt).toLocaleString("vi-VN", {
                        timeZone: "Asia/Ho_Chi_Minh",
                      })}{" "}
                      (giờ Việt Nam).
                    </p>
                    <p>
                      Ngày đầu tiên, vui lòng chuẩn bị CCCD, hồ sơ lao động, bằng
                      cấp/chứng chỉ và tài liệu bảo hiểm. HR sẽ hướng dẫn nộp hồ sơ.
                    </p>
                  </div>
                  {!invalid && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (consent) reply();
                      }}
                    >
                      <fieldset className="offer-answer">
                        <legend>Phản hồi của bạn</legend>
                        <label className="checkbox-label">
                          <>
                            <input
                              type="radio"
                              name="offerAnswer"
                              checked={answer === "accepted"}
                              onChange={() => {
                                setAnswer("accepted");
                                setConsent(false);
                              }}
                            />
                            <FieldHelp
                              field={{ type: "radio", label: "Đồng ý nhận việc" }}
                            />
                          </>
                          Đồng ý nhận việc
                        </label>
                        <label className="checkbox-label">
                          <>
                            <input
                              type="radio"
                              name="offerAnswer"
                              checked={answer === "declined"}
                              onChange={() => {
                                setAnswer("declined");
                                setConsent(false);
                              }}
                            />
                            <FieldHelp
                              field={{ type: "radio", label: "Từ chối nhận việc" }}
                            />
                          </>
                          Từ chối nhận việc
                        </label>
                      </fieldset>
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
                      <label className="checkbox-label application-consent">
                        <>
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                          />
                        </>
                        Tôi đã đọc thông tin và xác nhận gửi lựa chọn trên. Phản hồi chỉ
                        được ghi một lần.
                      </label>
                      <div className="application-submit">
                        <button className="btn primary" disabled={!consent || busy}>
                          {busy ? "Đang gửi…" : "Gửi phản hồi nhận việc"}
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )
            )}
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            {loaded && !offer && !invalid && error && (
              <button className="btn" onClick={() => setRetry((value) => value + 1)}>
                Thử lại
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
