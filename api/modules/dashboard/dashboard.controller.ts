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
  return res.json(
    await query("SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 40", [
      (req as AuthRequest).user.id,
    ]),
  );
}

export async function markNotificationsRead(req: Request, res: Response) {
  await query("UPDATE notifications SET is_read=TRUE WHERE user_id=?", [
    (req as AuthRequest).user.id,
  ]);
  res.json({ ok: true });
}
