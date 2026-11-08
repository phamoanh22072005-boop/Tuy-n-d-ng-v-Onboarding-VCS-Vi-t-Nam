import type { PoolConnection } from "mysql2/promise";
import { fail } from "../../utils/http-error.js";
import { toRecord } from "../../database/mysql.js";
import type { Data } from "../../shared/domain.js";

export async function guardEvaluationMutation(conn: PoolConnection, data: Data) {
  const [interviews] = await conn.execute<any[]>(
    "SELECT * FROM interviews WHERE id=? AND module='interviews' FOR UPDATE",
    [data.interviewId],
  );
  if (!interviews.length) throw fail("Không tìm thấy lịch phỏng vấn.", 404);
  const interview = toRecord(interviews[0]);
  if (
    interview.status !== "Đã hoàn thành" ||
    interview.data.candidateId !== data.candidateId
  )
    throw fail("Cần đúng lịch phỏng vấn đã hoàn thành.");
  const [offers] = await conn.execute<any[]>(
    "SELECT id FROM records WHERE module='offers' AND status IN ('Chờ phê duyệt','Được chấp nhận') AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [data.candidateId],
  );
  if (offers.length)
    throw fail(
      "Offer đang phê duyệt hoặc đã được chấp nhận. Không thay đổi phiếu đánh giá.",
    );
}
