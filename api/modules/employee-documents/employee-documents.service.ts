import type { PoolConnection } from "mysql2/promise";
import { query, toRecord } from "../../database/mysql.js";
import { fail } from "../../utils/http-error.js";
import { hashResponseToken } from "../responses/response-token.js";
import {
  deriveEmployeeDocuments,
  employeeDocumentSummary,
  type RecordItem,
} from "../../shared/domain.js";
import { assertOnboardingEligible } from "../offers/offer.service.js";

export async function findDocumentRequest(token: string) {
  const rows = await query<any[]>(
    "SELECT * FROM records WHERE module='employeeFiles' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.documentRequestTokenHash'))=?",
    [hashResponseToken(token)],
  );
  if (!rows.length) throw fail("Liên kết hồ sơ không hợp lệ hoặc đã được thay thế.", 410);
  const record = toRecord(rows[0]);
  validateDocumentRequest(record, token);
  return record;
}
export function validateDocumentRequest(record: RecordItem, token: string) {
  const expiry = Date.parse(record.data.documentRequestExpiresAt || "");
  if (
    record.data.documentRequestTokenHash !== hashResponseToken(token) ||
    !Number.isFinite(expiry) ||
    expiry <= Date.now()
  )
    throw fail("Liên kết hồ sơ đã hết hạn hoặc bị thay thế.", 410);
}
/** All writers use the same candidate -> employee file lock order. */
export async function lockEmployeeFile(conn: PoolConnection, initial: RecordItem) {
  const [candidates] = await conn.execute<any[]>(
    "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
    [initial.data.candidateId],
  );
  if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM employee_files WHERE id=? AND module='employeeFiles' FOR UPDATE",
    [initial.id],
  );
  if (!rows.length) throw fail("Không tìm thấy hồ sơ nhân viên.", 404);
  const record = toRecord(rows[0]);
  record.data.candidateCode = candidates[0].code;
  const offer = await assertOnboardingEligible(
    record.data.candidateId,
    conn,
    record.data.acceptedOfferId,
  );
  record.data.acceptedOfferId = offer.id;
  return record;
}
export async function saveEmployeeFile(
  conn: PoolConnection,
  record: RecordItem,
  data: Record<string, any>,
) {
  const derived = deriveEmployeeDocuments(data);
  await conn.execute("UPDATE employee_files SET data=?,status=?,version=version+1 WHERE id=?", [
    JSON.stringify(derived),
    employeeDocumentSummary(derived).status,
    record.id,
  ]);
}
export async function notifyDocumentSubmission(
  conn: PoolConnection,
  record: RecordItem,
  label: string,
) {
  const [hr] = await conn.execute<any[]>(
    "SELECT id FROM users WHERE active=TRUE AND role='HR'",
  );
  for (const user of hr)
    await conn.execute(
      "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,'employeeFiles')",
      [user.id, `${record.data.name} đã nộp ${label} (${record.code})`, record.id],
    );
}
