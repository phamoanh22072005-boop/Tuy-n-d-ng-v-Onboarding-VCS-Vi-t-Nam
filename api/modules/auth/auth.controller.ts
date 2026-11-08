import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { query } from "../../database/mysql.js";
import { secret, type AuthRequest } from "../../middleware/auth.js";
import type { Request, Response } from "express";
import { fail } from "../../utils/http-error.js";
import { production } from "../../config/env.js";

export async function login(req: Request, res: Response) {
  const body = z
    .object({
      username: z.string().min(1).max(100),
      password: z.string().min(1).max(200),
    })
    .parse(req.body);
  const rows = await query<any[]>(
    "SELECT u.*,r.active role_active FROM users u JOIN roles r ON r.code=u.role WHERE username=?",
    [body.username],
  );
  const row = rows[0];
  if (
    !row ||
    !row.active ||
    !row.role_active ||
    !(await bcrypt.compare(body.password, row.password_hash))
  )
    throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
  const token = jwt.sign({}, secret, {
    subject: String(row.id),
    expiresIn: "8h",
  });
  res.cookie("vcs_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: 8 * 3600000,
  });
  res.json({
    user: {
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      department: row.department,
      role: row.role,
    },
  });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie("vcs_session", {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
  });
  res.json({ ok: true });
}

export function getCurrentUser(req: Request, res: Response) {
  const r = req as AuthRequest;
  res.json({ user: r.user, permissions: r.permissions });
}
