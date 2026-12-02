import { offerResponseState, type RecordItem } from "../../../shared/domain";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
import { useState } from "react";
import { useAuth } from "../../auth/stores/auth.store";
import { api } from "../../../lib/api";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { useToast } from "../../../stores/toast.store";
export function OfferResponseDetails({ record, onChanged }: { record: RecordItem; onChanged: () => void }) {
  const response = record.data.offerResponse;
  const { user, permissions } = useAuth();
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(response?.answer || "accepted");
  const [note, setNote] = useState(response?.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const show = useToast(s => s.show);
  return (
    <section className="notice">
      <h3>Phản hồi thư mời nhận việc</h3>
      <Badge status={offerResponseState(record.data)} />
      <p>
        Trạng thái phê duyệt và phản hồi nhận việc là hai bước độc lập. Giám đốc phê duyệt
        chưa đồng nghĩa ứng viên đồng ý.
      </p>
      {record.data.offerSentAt && (
        <p>
          Gửi thư: {date(record.data.offerSentAt, true)} · Hạn phản hồi:{" "}
          {date(record.data.offerResponseExpiresAt, true)}
        </p>
      )}
      {response && (
        <>
          <p>Phản hồi lúc {date(response.at, true)}</p>
          {response.note && <p>Ghi chú: {response.note}</p>}
        </>
      )}
      {response?.answer === "accepted" && (
        <p>HR có thể tạo hồ sơ nhân viên và kế hoạch hội nhập.</p>
      )}
      {response?.source === "hr" && <p>HR ghi nhận: {response.by}</p>}
      {user?.role === "HR" && permissions.offers?.edit && record.status === "Được chấp nhận" && (
        editing ? <div className="form-grid">
          <label className="form-field">
            <span>Phản hồi nhận việc</span>
            <CustomSelect ariaLabel="Phản hồi nhận việc" value={answer} onChange={setAnswer} options={[
              { value: "accepted", label: "Đồng ý nhận việc" },
              { value: "declined", label: "Từ chối nhận việc" },
            ]} />
          </label>
          <label className="form-field">
            <span>Ghi chú phản hồi</span>
            <textarea aria-label="Ghi chú phản hồi" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} />
          </label>
          {error && <div className="error-box" role="alert">{error}</div>}
          <div className="row-actions">
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setEditing(false)}>Hủy</button>
            <button type="button" className="btn btn-sm primary" disabled={busy} onClick={async () => {
              try {
                setBusy(true);
                setError("");
                await api(`/offers/${record.id}/response`, { method: "POST", body: JSON.stringify({ version: record.version, answer, note }) });
                show("Đã cập nhật phản hồi nhận việc.");
                onChanged();
              } catch (e) { setError((e as Error).message); }
              finally { setBusy(false); }
            }}>{busy ? "Đang lưu…" : "Lưu phản hồi"}</button>
          </div>
        </div> : <button type="button" className="btn btn-sm primary" onClick={() => setEditing(true)}>Cập nhật phản hồi nhận việc</button>
      )}
    </section>
  );
}
