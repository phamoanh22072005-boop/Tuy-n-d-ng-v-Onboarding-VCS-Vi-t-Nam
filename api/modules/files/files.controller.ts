import path from "node:path";
import { query, toRecord } from "../../database/mysql.js";
import { allowed, inScope, type AuthRequest } from "../../middleware/auth.js";
import type { Request, Response, NextFunction } from "express";
import { fail } from "../../utils/http-error.js";
import { saveUpload } from "./upload.service.js";
import { uploadDir } from "../../config/env.js";

export function authorizeUpload(req: Request, _res: Response, next: NextFunction) {
  const r = req as AuthRequest;
  if (
    !["candidates", "documents", "tests"].some(
      (module) => allowed(r, module, "edit") || allowed(r, module, "create"),
    )
  )
    return next(fail("Không có quyền tải file.", 403));
  next();
}

export function uploadPrivateFile(req: Request, res: Response) {
  return saveUpload(req, res);
}

export async function downloadFile(req: Request, res: Response) {
  const r = req as AuthRequest;
  const id = String(req.params.id);
  const rows = await query<any[]>("SELECT * FROM files WHERE id=?", [id]);
  if (!rows.length) throw fail("Không tìm thấy file.", 404);
  const employeeRefs = await query<any[]>(
    "SELECT id FROM records WHERE module='employeeFiles' AND JSON_SEARCH(data,'one',?,NULL,'$.employeeDocuments.*.fileId') IS NOT NULL",
    [id],
  );
  if (employeeRefs.length && !["HR", "ADMIN"].includes(r.user.role))
    throw fail("Chỉ HR được xem tài liệu hồ sơ nhân viên.", 403);
  const refs = await query<any[]>(
    "SELECT * FROM records WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.cvFile'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.fileId'))=? OR (module='employeeFiles' AND JSON_SEARCH(data,'one',? ,NULL,'$.employeeDocuments.*.fileId') IS NOT NULL)",
    [id, id, id],
  );
  if (
    rows[0].uploaded_by !== r.user.id &&
    r.user.role !== "ADMIN" &&
    !refs
      .map(toRecord)
      .some(
        (x) =>
          ["candidates", "documents", "employeeFiles", "tests"].includes(x.module) &&
          allowed(r, x.module, "view") &&
          inScope(r, x),
      )
  )
    throw fail("Không có quyền truy cập file.", 403);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  if (req.query?.inline === "1") {
    if (rows[0].mime) {
      res.setHeader("Content-Type", rows[0].mime);
    }
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(rows[0].original_name)}"`,
    );
    return res.sendFile(path.join(uploadDir, rows[0].stored_name));
  }
  res.download(path.join(uploadDir, rows[0].stored_name), rows[0].original_name);
}
