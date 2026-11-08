import { query, toRecord } from "../../database/mysql.js";
import { hashResponseToken } from "../responses/response-token.js";
import { fail } from "../../utils/http-error.js";
import {
  deriveHandover,
  handoverComplete,
  type RecordItem,
} from "../../shared/domain.js";
import { assertVerifiedEmployeeFile } from "../handover/handover.service.js";
import type { PoolConnection } from "mysql2/promise";
export function assertProbationOpen(record: RecordItem) {
  if (record.data.probationWorkflowVersion !== 1)
    throw fail("Cần kích hoạt quy trình thử việc cho kế hoạch cũ.");
  if (record.status !== "Đang hội nhập" || record.data.probationDecision)
    throw fail("Kế hoạch đã kết thúc hoặc đã có quyết định thử việc.", 409);
}
export async function assertProbationReady(conn: PoolConnection, record: RecordItem) {
  if (
    record.data.handoverWorkflowVersion !== 1 ||
    !handoverComplete(record.data) ||
    deriveHandover(record.data).progress !== 100
  )
    throw fail(
      "Cần hoàn tất 4 hoạt động và nhận cả thiết bị/tài khoản trước đánh giá cuối thử việc.",
    );
  await assertVerifiedEmployeeFile(conn, record);
}
export async function findProbationRequest(token: string) {
  const rows = await query<any[]>(
    "SELECT * FROM records WHERE module='onboarding' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.probationReportTokenHash'))=?",
    [hashResponseToken(token)],
  );
  if (!rows.length)
    throw fail("Liên kết báo cáo không hợp lệ hoặc đã được thay thế.", 410);
  const record = toRecord(rows[0]);
  validateProbationToken(record, token);
  return record;
}
export function validateProbationToken(record: RecordItem, token: string) {
  const expiry = Date.parse(record.data.probationReportExpiresAt || "");
  if (
    record.data.probationReportTokenHash !== hashResponseToken(token) ||
    !Number.isFinite(expiry) ||
    expiry <= Date.now()
  )
    throw fail("Liên kết báo cáo đã hết hạn hoặc bị thay thế.", 410);
}
