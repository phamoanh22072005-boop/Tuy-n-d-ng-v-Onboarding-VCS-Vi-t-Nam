import { query } from "../../database/mysql.js";
import { type AuthRequest } from "../../middleware/auth.js";
import { type Data } from "../../shared/domain.js";

export async function audit(
  req: AuthRequest,
  id: string,
  action: string,
  details: Data = {},
) {
  await query(
    "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
    [id, req.user.id, action, JSON.stringify(details)],
  );
}
