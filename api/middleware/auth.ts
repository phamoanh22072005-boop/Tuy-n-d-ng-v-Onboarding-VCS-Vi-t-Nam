import jwt from "jsonwebtoken";
import { query, parseJson } from "../database/mysql.js";
import type { Request, Response, NextFunction } from "express";
import { can, modules } from "../shared/domain.js";
import type { User, Action } from "../shared/domain.js";
import { ownsOnboardingEvaluation } from "../modules/probation/evaluation-options.js";
export interface AuthRequest extends Request {
  user: User;
  permissions: Record<string, Record<string, boolean>>;
  assignedCandidateIds: Set<string>;
}
export const secret = process.env.JWT_SECRET || "";
if (secret.length < 32) throw new Error("JWT_SECRET must have at least 32 characters");
if (process.env.NODE_ENV === "production" && secret.startsWith("replace-"))
  throw new Error("Configure a secure JWT_SECRET before production");
export async function auth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies.vcs_session;
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as {
      sub: string;
    };
    const rows = await query<any[]>(
      "SELECT u.*, r.permissions FROM users u JOIN roles r ON r.code=u.role WHERE u.id=? AND u.active=TRUE AND r.active=TRUE",
      [payload.sub],
    );
    if (!rows.length) throw new jwt.JsonWebTokenError("Invalid user");
    const row = rows[0];
    (req as AuthRequest).user = {
      id: row.id,
      username: row.username,
      name: row.name,
      email: row.email,
      role: row.role,
      department: row.department,
    };
    (req as AuthRequest).permissions = parseJson(row.permissions);
    if (row.role === "DEPT_MANAGER") {
      (req as AuthRequest).permissions = Object.fromEntries(
        modules.map((m) => [
          m.key,
          Object.fromEntries(
            ["view", "create", "edit", "delete", "approve"].map((a) => [
              a,
              can("DEPT_MANAGER", m.key, a as Action) &&
                !!parseJson(row.permissions)[m.key]?.[a],
            ]),
          ),
        ]),
      );
    }
    const catalog = await query<any[]>(
      "SELECT data,status FROM records WHERE module='permissions'",
    );
    for (const entry of catalog) {
      const permission = parseJson(entry.data);
      if (
        entry.status !== "Hoạt động" &&
        (req as AuthRequest).permissions[permission.moduleKey]
      )
        (req as AuthRequest).permissions[permission.moduleKey][permission.action] = false;
    }
    const assigned =
      ["INTERVIEWER", "DEPT_MANAGER"].includes(row.role)
        ? await query<any[]>(
            "SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.candidateId')) candidateId FROM records WHERE module='interviews' AND status<>'Đã hủy' AND (JSON_UNQUOTE(JSON_EXTRACT(data, '$.interviewerEmail'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.interviewer'))=?)",
            [row.email, String(row.id)],
          )
        : [];
    (req as AuthRequest).assignedCandidateIds = new Set(
      assigned.map((item) => item.candidateId),
    );
    next();
  } catch (error) {
    if (
      !(error instanceof jwt.JsonWebTokenError) &&
      !(error instanceof jwt.TokenExpiredError) &&
      !(error instanceof jwt.NotBeforeError) &&
      (error as Error).message
    ) {
      return next(error);
    }
    res
      .status(401)
      .json({ message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
  }
}
export function allowed(req: AuthRequest, module: string, action: Action) {
  if (req.user.role === "ADMIN") return true;
  if (["users", "roles", "permissions"].includes(module)) return false;
  return !!req.permissions[module]?.view && !!req.permissions[module]?.[action];
}
export function permit(module: string, action: Action) {
  return (req: Request, res: Response, next: NextFunction) =>
    allowed(req as AuthRequest, module, action)
      ? next()
      : res.status(403).json({ message: "Bạn không có quyền thực hiện thao tác này." });
}
export function inScope(req: AuthRequest, r: any) {
  if (req.user.role === "HR" && r.module === "proposals" && r.status === "Bản nháp")
    return false;
  if (
    req.user.role === "DIRECTOR" &&
    ["plans", "offers"].includes(r.module) &&
    r.status === "Bản nháp"
  )
    return false;
  if (req.user.role === "DEPT_MANAGER") {
    if (r.module === "onboarding" && ownsOnboardingEvaluation(r, req.user)) return true;
    if (r.module === "candidates" && req.assignedCandidateIds.has(r.id)) return true;
    if (
      r.module === "interviews" &&
      (String(r.data.interviewer) === String(req.user.id) ||
        r.data.interviewerEmail === req.user.email)
    ) return true;
    if (r.module === "evaluations" && String(r.createdBy) === String(req.user.id))
      return true;
    return r.data.department === req.user.department;
  }
  if (req.user.role === "INTERVIEWER")
    return r.module === "interviews"
      ? r.data.interviewerEmail === req.user.email
      : r.module === "evaluations"
        ? r.createdBy === req.user.id
        : r.module === "candidates"
          ? req.assignedCandidateIds.has(r.id)
          : req.assignedCandidateIds.has(r.data.candidateId);
  return true;
}
