import { projectRecord } from "../../shared/policies/record-data.js";
import { query, toRecord } from "../../database/mysql.js";
import { allowed, inScope, type AuthRequest } from "../../middleware/auth.js";
import type { Request, Response } from "express";

export async function healthCheck(_req: Request, res: Response) {
  await query("SELECT 1");
  res.json({ status: "ok", database: "mysql" });
}

export async function getDashboard(req: Request, res: Response) {
  const r = req as AuthRequest;
  const rows = await query<any[]>("SELECT * FROM records");
  const records = rows
    .map(toRecord)
    .map(projectRecord)
    .filter((x) => allowed(r, x.module, "view") && inScope(r, x));
  res.json({
    records,
    demo: process.env.SEED_DEMO === "true",
    smtpConfigured: !!process.env.SMTP_HOST,
    aiConfigured:
      process.env.TYPESAFE_ENABLED === "true" && !!process.env.TYPESAFE_API_KEY,
  });
}

export async function listNotifications(req: Request, res: Response) {
  const r = req as AuthRequest;
  const rows = await query<any[]>(
    `SELECT n.*, r.code AS record_code, r.data AS record_data,
            r.status AS record_status, r.created_by AS record_created_by
     FROM notifications n
     JOIN records r ON r.id=n.record_id AND r.module=n.module
     WHERE n.user_id=? AND n.module='candidates'
       AND n.title LIKE 'Hồ sơ ứng tuyển mới%'
     ORDER BY n.id DESC LIMIT 40`,
    [r.user.id],
  );
  return res.json(
    rows.flatMap((row) => {
      const record = projectRecord(
        toRecord({
          id: row.record_id,
          module: row.module,
          code: row.record_code,
          data: row.record_data,
          status: row.record_status,
          created_by: row.record_created_by,
        }),
      );
      if (!allowed(r, record.module, "view") || !inScope(r, record)) return [];
      const { record_data, record_created_by, record_status, ...notification } = row;
      return [
        {
          ...notification,
          name: record.data.name || record.code,
          position: record.data.position || "",
          department: record.data.department || "",
          source: record.data.source || "",
        },
      ];
    }),
  );
}

export async function markNotificationsRead(req: Request, res: Response) {
  await query(
    "UPDATE notifications SET is_read=TRUE WHERE user_id=? AND module='candidates' AND title LIKE 'Hồ sơ ứng tuyển mới%'",
    [(req as AuthRequest).user.id],
  );
  res.json({ ok: true });
}
