import { z } from "zod";
import { query, parseJson } from "../../database/mysql.js";
import { type AuthRequest } from "../../middleware/auth.js";
import { moduleMap } from "../../shared/domain.js";
import type { Request, Response } from "express";
import { fail } from "../../utils/http-error.js";
import { transaction } from "../records/transaction.js";

export async function listRoles(req: Request, res: Response) {
  if ((req as AuthRequest).user.role !== "ADMIN") throw fail("Không có quyền.", 403);
  const rows = await query<any[]>("SELECT * FROM roles");
  res.json(rows.map((x) => ({ ...x, active: !!x.active, description: x.description || "", permissions: parseJson(x.permissions) })));
}

export async function updateRole(req: Request, res: Response) {
  const r = req as AuthRequest;
  if (r.user.role !== "ADMIN") throw fail("Không có quyền.", 403);
  const code = String(req.params.code);
  if (code === "ADMIN")
    throw fail("Không thể sửa vai trò quản trị hoặc mã không hợp lệ.");
  const body = z
    .object({
      name: z.string().min(1).max(150),
      description: z.string().max(3000),
      active: z.boolean(),
      permissions: z.record(
        z.string().refine((key) => !!moduleMap[key], "Module không hợp lệ"),
        z.record(z.enum(["view", "create", "edit", "delete", "approve"]), z.boolean()),
      ),
    })
    .parse(req.body);
  await transaction(async (conn) => {
    await conn.execute("SELECT code FROM roles WHERE code='ADMIN' FOR UPDATE");
    const [existing] = await conn.execute<any[]>(
      "SELECT code FROM roles WHERE code=? FOR UPDATE",
      [code],
    );
    if (!existing.length) throw fail("Không tìm thấy vai trò.", 404);
    const [duplicates] = await conn.execute<any[]>(
      "SELECT code FROM roles WHERE name=? AND code<>?",
      [body.name, code],
    );
    if (duplicates.length) throw fail("Tên vai trò đã tồn tại.", 409);
    await conn.execute(
      "UPDATE roles SET name=?,description=?,active=?,permissions=? WHERE code=?",
      [body.name, body.description, body.active, JSON.stringify(body.permissions), code],
    );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [code, r.user.id, "update_permissions", "{}"],
    );
  });
  res.json({ ok: true });
}

export async function createRole(req: Request, res: Response) {
  const r = req as AuthRequest;
  if (r.user.role !== "ADMIN") throw fail("Không có quyền.", 403);
  const body = z
    .object({
      code: z
        .string()
        .trim()
        .regex(/^[A-Z][A-Z0-9_]{1,39}$/),
      name: z.string().trim().min(1).max(150),
      description: z.string().max(3000).default(""),
      active: z.boolean().default(true),
    })
    .parse(req.body);
  await transaction(async (conn) => {
    await conn.execute("SELECT code FROM roles WHERE code='ADMIN' FOR UPDATE");
    const [duplicates] = await conn.execute<any[]>(
      "SELECT code FROM roles WHERE code=? OR name=? FOR UPDATE",
      [body.code, body.name],
    );
    if (duplicates.length) throw fail("Mã hoặc tên vai trò đã tồn tại.", 409);
    await conn.execute(
      "INSERT INTO roles (code,name,description,permissions,active) VALUES (?,?,?,'{}',?)",
      [body.code, body.name, body.description, body.active],
    );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [body.code, r.user.id, "create_role", "{}"],
    );
  });
  res.status(201).json(body);
}
