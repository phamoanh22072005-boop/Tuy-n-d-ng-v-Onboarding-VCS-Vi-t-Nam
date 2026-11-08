import bcrypt from "bcryptjs";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { AuthRequest } from "../../middleware/auth.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import type { Data } from "../../shared/domain.js";

export async function createUser(req: AuthRequest, data: Data, status: string) {
  const hash = await bcrypt.hash(data.password, 12);
  const { password, confirmPassword, ...rest } = data;
  return transaction(async (conn) => {
    const [roleRows] = await conn.execute<any[]>(
      "SELECT code FROM roles WHERE code=? AND active=TRUE",
      [data.role],
    );
    if (!roleRows.length) throw fail("Vai trò không hợp lệ hoặc đã ngừng sử dụng.");
    const [result] = await conn.execute<ResultSetHeader>(
      "INSERT INTO users (username,name,email,password_hash,role,department,data,active) VALUES (?,?,?,?,?,?,?,?)",
      [
        data.username,
        data.name,
        data.email,
        hash,
        data.role,
        data.department,
        JSON.stringify(rest),
        status !== "Khóa",
      ],
    );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [String(result.insertId), req.user.id, "create_user", "{}"],
    );
    return { id: String(result.insertId) };
  });
}

export async function updateUser(
  req: AuthRequest,
  id: string,
  data: Data,
  status: string,
) {
  const userId = Number(id);
  if (!Number.isSafeInteger(userId) || userId < 1)
    throw fail("Mã tài khoản không hợp lệ.");
  if (userId === req.user.id && (status === "Khóa" || data.role !== "ADMIN")) {
    throw fail("Không được tự khóa hoặc hạ quyền quản trị của chính mình.");
  }
  const { password, confirmPassword, ...rest } = data;
  const hash = password ? await bcrypt.hash(password, 12) : undefined;
  return transaction(async (conn) => {
    const [rows] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id=? FOR UPDATE",
      [userId],
    );
    if (!rows.length) throw fail("Không tìm thấy tài khoản.", 404);
    const [roleRows] = await conn.execute<any[]>(
      "SELECT code FROM roles WHERE code=? AND active=TRUE",
      [data.role],
    );
    if (!roleRows.length) throw fail("Vai trò không hợp lệ.");
    await conn.execute(
      "UPDATE users SET username=?,name=?,email=?,role=?,department=?,data=?,active=? WHERE id=?",
      [
        data.username,
        data.name,
        data.email,
        data.role,
        data.department,
        JSON.stringify(rest),
        status !== "Khóa",
        userId,
      ],
    );
    if (hash)
      await conn.execute("UPDATE users SET password_hash=? WHERE id=?", [hash, userId]);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [id, req.user.id, "update_user", "{}"],
    );
    return { ok: true };
  });
}

export async function disableUser(req: AuthRequest, id: string) {
  if (Number(id) === req.user.id) throw fail("Không thể tự khóa tài khoản.");
  return transaction(async (conn) => {
    const [rows] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id=? FOR UPDATE",
      [id],
    );
    if (!rows.length) throw fail("Không tìm thấy tài khoản.", 404);
    await conn.execute("UPDATE users SET active=FALSE WHERE id=?", [id]);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [id, req.user.id, "disable_user", "{}"],
    );
    return { ok: true };
  });
}
