import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import type { RecordItem } from "../../../shared/domain";
import { employeeFiles } from "../../../shared/modules/employeeFiles";
import { candidateStatuses } from "../../../shared/policies/candidate-workflow";
import { useAuth } from "../../auth/stores/auth.store";
import { RecordForm } from "../../records/components/RecordForm";

export function CandidateOnboardingInfo({ candidate }: { candidate: RecordItem }) {
  const { user, permissions } = useAuth();
  const allowedRole = user?.role === "ADMIN" || user?.role === "HR";
  const canView =
    allowedRole && Boolean(user?.role === "ADMIN" || permissions.employeeFiles?.view);
  const canEdit =
    allowedRole && Boolean(user?.role === "ADMIN" || permissions.employeeFiles?.edit);
  const canCreate =
    allowedRole && Boolean(user?.role === "ADMIN" || permissions.employeeFiles?.create);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!canView) return;
    const controller = new AbortController();
    setLoading(true);
    setLoaded(false);
    setError("");
    setUrl("");
    api<RecordItem[]>("/records/employeeFiles", { signal: controller.signal })
      .then((items) => {
        if (controller.signal.aborted) return;
        const linked = items.filter((item) => item.data.candidateId === candidate.id);
        setRecords(linked);
        setSelectedId(linked.length === 1 ? linked[0].id : "");
        setLoaded(true);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError((e as Error).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [candidate.id, canView, revision]);

  if (!canView) return null;
  const selected = records.find((item) => item.id === selectedId);
  return (
    <section className="sidebar-section-card portal-card">
      <h3 className="section-hdr">Thông tin ứng viên chuẩn bị onboard</h3>
      <p className="portal-desc">
        Gửi phiếu để ứng viên tự điền thông tin cá nhân, học vấn, gia đình và kinh nghiệm.
        Thông tin được lưu vào hồ sơ nhân viên mới để HR kiểm tra trước ngày nhận việc.
      </p>
      {loading && <p role="status">Đang tải hồ sơ…</p>}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {!loading && !loaded && (
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setRevision((n) => n + 1)}
        >
          Thử lại
        </button>
      )}
      {!loading && loaded && records.length === 0 && (
        <>
          <p>Chưa có hồ sơ nhân viên mới.</p>
          {canCreate && candidate.status === candidateStatuses.onboardingReady ? (
            <button
              type="button"
              className="btn btn-sm primary"
              onClick={() => setCreating(true)}
            >
              Tạo hồ sơ để gửi phiếu
            </button>
          ) : (
            <p className="portal-desc">
              HR tạo hồ sơ sau khi ứng viên chấp nhận offer và chuyển sang “Chuẩn bị hội
              nhập”.
            </p>
          )}
        </>
      )}
      {!loading && loaded && records.length > 1 && (
        <label>
          Hồ sơ nhận thông tin
          <select
            value={selectedId}
            disabled={busy}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setUrl("");
              setCopied(false);
              setError("");
            }}
          >
            <option value="">Chọn hồ sơ nhân viên mới</option>
            {records.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.status}
              </option>
            ))}
          </select>
        </label>
      )}
      {!loading && loaded && selected && (
        <>
          <p>
            <strong>{selected.code}</strong> · {selected.status}
          </p>
          {canEdit && (
            <button
              type="button"
              className="btn btn-sm primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                setUrl("");
                setCopied(false);
                try {
                  const result = await api<{ url: string; record: RecordItem }>(
                    `/records/employeeFiles/${selected.id}/questionnaire-link`,
                    {
                      method: "POST",
                      body: JSON.stringify({ version: selected.version }),
                    },
                  );
                  setRecords((items) =>
                    items.map((item) =>
                      item.id === result.record.id ? result.record : item,
                    ),
                  );
                  setUrl(result.url);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Đang tạo liên kết…" : "Tạo / thay thế link điền thông tin"}
            </button>
          )}
          <p className="portal-desc">
            Link riêng có hiệu lực 7 ngày, gửi thông tin một lần. Tạo lại sẽ thu hồi link
            cũ. HR sao chép và gửi riêng cho ứng viên.
          </p>
        </>
      )}
      {url && (
        <div>
          <label>
            Liên kết gửi ứng viên
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
              } catch {
                setError("Hãy chọn và sao chép liên kết trong ô bên trên.");
              }
            }}
          >
            {copied ? "Đã sao chép" : "Sao chép liên kết"}
          </button>
        </div>
      )}
      {creating && (
        <RecordForm
          config={employeeFiles}
          prefill={{ candidateId: candidate.id }}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setRevision((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}
