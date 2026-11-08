import path from "node:path";
import { fileURLToPath } from "node:url";
import "./load-env.js";
export const production = process.env.NODE_ENV === "production";
export const uploadDir = path.resolve(
  fileURLToPath(new URL("../", import.meta.url)),
  process.env.UPLOAD_DIR || "uploads",
);
