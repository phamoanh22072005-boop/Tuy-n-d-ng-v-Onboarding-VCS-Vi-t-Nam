import type { PoolConnection } from "mysql2/promise";
import { toRecord } from "../../database/mysql.js";
import { fail } from "../../utils/http-error.js";
import {
  deriveEmployeeDocuments,
  employeeDocumentSummary,
  type RecordItem,
} from "../../shared/domain.js";
import { assertOnboardingEligible } from "../offers/offer.service.js";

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
  await conn.execute(
    "UPDATE employee_files SET data=?,status=?,version=version+1 WHERE id=?",
    [JSON.stringify(derived), employeeDocumentSummary(derived).status, record.id],
  );
}
