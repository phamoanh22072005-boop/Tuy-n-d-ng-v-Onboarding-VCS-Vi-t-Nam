import { query, toRecord } from "../../database/mysql.js";
import { workingHours, vietnamToday } from "../../shared/domain.js";
import { closeExpiredJobs } from "./job-expiry.service.js";

export async function openJobs() {
  await closeExpiredJobs();
  const rows = await query<any[]>(
    "SELECT * FROM records WHERE module='jobs' AND status='Đang đăng tuyển' AND (JSON_UNQUOTE(JSON_EXTRACT(data,'$.endDate'))>=? OR JSON_EXTRACT(data,'$.endDate') IS NULL) ORDER BY created_at DESC",
    [vietnamToday()],
  );
  const fields = [
    "name",
    "position",
    "department",
    "description",
    "requirements",
    "benefits",
    "salary",
    "workingHours",
    "endDate",
    "skills",
    "coreSkills",
    "tools",
    "requiredSkills",
  ];
  return rows.map(toRecord).map((record) => ({
    id: record.id,
    code: record.code,
    module: record.module,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    version: record.version,
    createdBy: null,
    data: Object.fromEntries(
      Object.entries({ ...record.data, workingHours }).filter(([key]) => fields.includes(key)),
    ),
  }));
}
