import type * as express from "express";
import type { ErrorRequestHandler } from "express";
import { z } from "zod";
export const errorHandler: ErrorRequestHandler = (
  error: any,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction,
) => {
  if (error instanceof z.ZodError)
    return res.status(400).json({
      message: error.issues.map((i) => i.message).join("; "),
      issues: error.issues,
    });
  if (error.code === "ER_DUP_ENTRY")
    return res.status(409).json({ message: "Tên đăng nhập hoặc email đã tồn tại." });
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ message: "JSON không hợp lệ." });
  if (error.code === "LIMIT_UNEXPECTED_FILE")
    return res.status(400).json({ message: "Trường upload không hợp lệ." });
  if (error.code === "LIMIT_FILE_SIZE")
    return res.status(400).json({ message: "File tối đa 10 MB." });
  if (error.status) return res.status(error.status).json({ message: error.message });
  console.error(error);
  res.status(500).json({ message: "Có lỗi hệ thống. Vui lòng thử lại sau." });
};
