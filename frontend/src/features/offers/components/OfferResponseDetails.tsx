import { offerResponseState, type RecordItem } from "../../../shared/domain";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
export function OfferResponseDetails({ record }: { record: RecordItem }) {
  const response = record.data.offerResponse;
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
    </section>
  );
}
