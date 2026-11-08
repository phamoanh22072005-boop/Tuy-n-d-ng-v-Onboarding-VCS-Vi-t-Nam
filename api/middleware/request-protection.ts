import type { RequestHandler } from "express";
import { production } from "../config/env.js";
export const requestProtection: RequestHandler = (req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    const origins = [
      process.env.APP_URL,
      ...(!production
        ? [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
          ]
        : []),
    ];
    const isTunnelOrigin =
      !production &&
      typeof origin === "string" &&
      /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin);
    if (origin && !origins.includes(origin) && !isTunnelOrigin)
      return res.status(403).json({ message: "Nguồn yêu cầu không hợp lệ." });
    if (!req.get("x-vcs-request"))
      return res.status(403).json({ message: "Thiếu thông tin bảo vệ yêu cầu." });
  }
  next();
};
