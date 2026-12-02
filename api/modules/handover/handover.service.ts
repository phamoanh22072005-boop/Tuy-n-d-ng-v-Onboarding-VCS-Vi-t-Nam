import type { PoolConnection } from "mysql2/promise";
import { toRecord } from "../../database/mysql.js";
import { fail } from "../../utils/http-error.js";
import { assertOnboardingEligible } from "../offers/offer.service.js";
import {
  deriveHandover,
  employeeDocumentSummary,
  type RecordItem,
} from "../../shared/domain.js";
export async function lockOnboarding(conn: PoolConnection, initial: RecordItem) {
  const [candidates] = await conn.execute<any[]>(
    "SELECT id FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
    [initial.data.candidateId],
  );
  if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM onboarding WHERE id=? AND module='onboarding' FOR UPDATE",
    [initial.id],
  );
  if (!rows.length) throw fail("Không tìm thấy kế hoạch hội nhập.", 404);
  const record = toRecord(rows[0]);
  const offer = await assertOnboardingEligible(
    record.data.candidateId,
    conn,
    record.data.acceptedOfferId,
  );
  record.data.acceptedOfferId = offer.id;
  return record;
}
export async function assertVerifiedEmployeeFile(
  conn: PoolConnection,
  record: RecordItem,
) {
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM records WHERE module='employeeFiles' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [record.data.candidateId],
  );
  const file = rows
    .map(toRecord)
    .find(
      (item) =>
        item.data.acceptedOfferId === record.data.acceptedOfferId &&
        item.data.documentWorkflowVersion === 1 &&
        item.data.documentChecklistVersion === 2 &&
        employeeDocumentSummary(item.data).progress === 100,
    );
  if (!file)
    throw fail(
      "Cần hồ sơ nhân viên cùng offer đã tải đủ Sơ yếu lý lịch và Giấy khám sức khỏe, Bản sao CCCD, Bằng cấp / chứng chỉ và Ảnh chân dung trước khi bàn giao.",
    );
  return file;
}
export async function saveHandover(
  conn: PoolConnection,
  record: RecordItem,
  data: Record<string, any>,
) {
  await conn.execute("UPDATE onboarding SET data=?,version=version+1 WHERE id=?", [
    JSON.stringify(deriveHandover(data)),
    record.id,
  ]);
}
