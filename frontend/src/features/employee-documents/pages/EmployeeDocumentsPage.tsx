import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { Brand } from "../../../components/Brand";
import { Loading } from "../../../components/ui/Loading";
import { Badge } from "../../../components/ui/Badge";
import {
  employeeDocumentLabels,
  type PublicEmployeeDocuments,
} from "../../../shared/domain";
export function EmployeeDocumentsPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [record, setRecord] = useState<PublicEmployeeDocuments | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    window.history.replaceState(null, "", window.location.pathname);
    setLoaded(false);
    setError("");
    api<PublicEmployeeDocuments>("/public/employee-documents", {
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
  async function upload(index: number, file: File, revision: number) {
    try {
      setBusy(true);
      setError("");
      setMessage("");
      const body = new FormData();
      body.append("file", file);
      body.append("version", String(revision + 1));
      const result = await api<PublicEmployeeDocuments>(
        `/public/employee-documents/${index}/upload`,
        { method: "POST", headers: { "X-VCS-Document-Token": token }, body },
      );
      setRecord(result);
      setMessage("Đã nộp tài liệu. Vui lòng chờ HR kiểm tra.");
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 410) setInvalid(true);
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
            <h1>Hoàn thiện hồ sơ nhân viên</h1>
            {!loaded ? (
              <Loading />
            ) : (
              record && (
                <>
                  <p>
                    Chào <b>{record.name}</b> · {record.position} · {record.code}
                  </p>
                  <Badge status={record.status} />
                  <p role="status">Đã nộp: <b>{record.submittedCount}/{record.documents.length}</b> nhóm tài liệu</p>
                  <p>
                    Đã xác nhận: <b>{record.progress}%</b>. Tài liệu đã nộp chưa đồng
                    nghĩa đã được xác nhận.
                  </p>
                  <p>
                    Hạn liên kết:{" "}
                    {new Date(record.expiresAt).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}{" "}
                    (giờ Việt Nam). Không chia sẻ liên kết hồ sơ.
                  </p>
                  <button
                    className="btn"
                    disabled={busy || invalid}
                    onClick={() => setRetry((value) => value + 1)}
                  >
                    Cập nhật kết quả kiểm tra
                  </button>
                  <div className="employee-document-list">
                    {record.documents.map(({ index, label, document }) => (
                      <article className="employee-document-card" key={index}>
                        <div className="employee-document-heading">
                          <h2>{label}</h2>
                          <Badge
                            status={
                              document
                                ? employeeDocumentLabels[document.status]
                                : "Chưa nộp"
                            }
                          />
                        </div>
                        {document && (
                          <>
                            <p className="document-filename">{document.name}</p>
                            {document.note && (
                              <div className="notice">HR: {document.note}</div>
                            )}
                          </>
                        )}
                        {!invalid && document?.status !== "approved" && (
                          <label className="document-upload">
                            {document ? "Chọn file nộp lại" : "Chọn tài liệu"}
                            <>
                              <input
                                aria-label={`Nộp ${label}`}
                                type="file"
                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                disabled={busy}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) upload(index, file, document?.revision || 0);
                                  e.target.value = "";
                                }}
                              />
                              <FieldHelp
                                field={{ type: "file", label: `Nộp ${label}` }}
                              />
                            </>
                          </label>
                        )}
                      </article>
                    ))}
                  </div>
                  <p>
                    Chấp nhận PDF, DOC, DOCX, JPG, PNG, WebP · Tối đa 10 MB/file. Chỉ nộp tài liệu theo
                    yêu cầu của HR; không nộp mật khẩu hoặc thông tin không liên quan.
                  </p>
                </>
              )
            )}
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="notice" role="status">
                {message}
              </div>
            )}
            {loaded && !record && !invalid && error && (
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
