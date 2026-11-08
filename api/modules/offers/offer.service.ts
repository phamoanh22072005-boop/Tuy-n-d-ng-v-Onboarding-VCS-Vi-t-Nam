import type { PoolConnection } from "mysql2/promise";
import { query, toRecord } from "../../database/mysql.js";
import { fail } from "../../utils/http-error.js";
import {
  isAcceptedOffer,
  offerReplyDeadline,
  offerResponseState,
  publicOffer,
  type RecordItem,
} from "../../shared/domain.js";
import { createResponseLink, hashResponseToken } from "../responses/response-token.js";

/** Call only while holding the candidate lock: one active invitation/acceptance per candidate. */
export async function prepareOfferInvitation(record: RecordItem, conn: PoolConnection) {
  if (record.status !== "Được chấp nhận")
    throw fail("Offer chưa được giám đốc phê duyệt.");
  if (record.data.offerSentAt || record.data.offerResponse)
    throw fail("Thư mời đã gửi hoặc đã được phản hồi. Không gửi trùng.", 409);
  const deadline = offerReplyDeadline(record.data);
  if (!Number.isFinite(deadline) || deadline <= Date.now())
    throw fail(
      "Cần nhập hạn phản hồi hợp lệ và ngày nhận việc còn hiệu lực trước khi gửi thư mời.",
    );
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM records WHERE module='offers' AND id<>? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [record.id, record.data.candidateId],
  );
  if (
    rows
      .map(toRecord)
      .some(
        (other) =>
          isAcceptedOffer(other) ||
          (other.status === "Được chấp nhận" &&
            offerResponseState(other.data) === "Chờ phản hồi"),
      )
  )
    throw fail("Ứng viên đã có thư mời đang chờ phản hồi hoặc đã đồng ý nhận việc.", 409);
  return {
    ...createResponseLink("/offer-response"),
    expiresAt: new Date(deadline).toISOString(),
  };
}

export async function findOfferInvitation(token: string, conn?: PoolConnection) {
  const sql =
    "SELECT * FROM records WHERE module='offers' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.offerResponseTokenHash'))=?";
  const rows = conn
    ? (await conn.execute<any[]>(sql, [hashResponseToken(token)]))[0]
    : await query<any[]>(sql, [hashResponseToken(token)]);
  if (!rows.length)
    throw fail("Liên kết thư mời không hợp lệ hoặc đã được sử dụng.", 410);
  const record = toRecord(rows[0]);
  if (
    record.status !== "Được chấp nhận" ||
    !record.data.offerSentAt ||
    record.data.offerResponse
  )
    throw fail("Thư mời không còn hiệu lực.", 410);
  if (offerResponseState(record.data) === "Hết hạn phản hồi")
    throw fail("Đã hết hạn phản hồi thư mời nhận việc.", 410);
  return record;
}

/** Existing approval is insufficient: onboarding requires an actual accepted offer. */
export async function assertOnboardingEligible(
  candidateId: string,
  conn: PoolConnection,
  expectedOfferId?: string,
) {
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM records WHERE module='offers' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [candidateId],
  );
  const accepted = rows.map(toRecord).filter(isAcceptedOffer);
  const offer = expectedOfferId
    ? accepted.find((item) => item.id === expectedOfferId)
    : accepted[0];
  if (!offer)
    throw fail(
      "Ứng viên cần đồng ý thư mời nhận việc đã được phê duyệt trước khi tạo hồ sơ hoặc kế hoạch hội nhập.",
    );
  return offer;
}
export { publicOffer };
