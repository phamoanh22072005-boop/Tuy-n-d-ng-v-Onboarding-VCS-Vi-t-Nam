import express from "express";
import multer from "multer";
import { randomUUID, createHash } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { query } from "../../database/mysql.js";
import { type AuthRequest } from "../../middleware/auth.js";
import { uploadDir } from "../../config/env.js";
import { fail } from "../../utils/http-error.js";

export function uploadOriginalName(name: string): string {
  // Multipart filenames from browsers are UTF-8 bytes, but Busboy defaults to
  // Latin-1 for header parameters. Preserve names already decoded as Unicode.
  if ([...name].every((character) => character.codePointAt(0)! <= 255)) {
    try {
      name = new TextDecoder("utf-8", { fatal: true }).decode(
        Buffer.from(name, "latin1"),
      );
    } catch {
      // A genuine Latin-1 filename is not necessarily valid UTF-8.
    }
  }
  return path.basename(name).normalize("NFC");
}

export const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) =>
      cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (
      ![".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".webp"].includes(
        path.extname(file.originalname).toLowerCase(),
      )
    )
      return cb(fail("Chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG, WebP."));
    cb(null, true);
  },
});

export async function persistUpload(
  file: Express.Multer.File,
  uploadedBy: number | null,
  execute: typeof query = query,
  token?: string,
) {
  const buffer = await readFile(file.path);
  const ext = path.extname(file.originalname).toLowerCase();
  const imageMime =
    ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : undefined;
  const signature =
    imageMime === "image/jpeg"
      ? buffer.subarray(0, 3).toString("hex") === "ffd8ff"
      : imageMime === "image/png"
        ? buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        : imageMime === "image/webp"
          ? buffer.subarray(0, 4).toString() === "RIFF" &&
            buffer.subarray(8, 12).toString() === "WEBP"
          : ext === ".pdf"
            ? /%PDF-\d\.\d/.test(buffer.subarray(0, 1024).toString("latin1"))
            : ext === ".docx"
              ? buffer[0] === 0x50 && buffer[1] === 0x4b
              : buffer.subarray(0, 4).toString("hex") === "d0cf11e0";
  if (!signature) throw fail("Nội dung file không khớp định dạng.");
  const id = randomUUID();
  const originalName = uploadOriginalName(file.originalname);
  const mime =
    imageMime ??
    (ext === ".pdf"
      ? "application/pdf"
      : ext === ".doc"
        ? "application/msword"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  await execute(
    "INSERT INTO files (id,original_name,stored_name,mime,size,uploaded_by,public_token_hash) VALUES (?,?,?,?,?,?,?)",
    [
      id,
      originalName,
      file.filename,
      mime,
      file.size,
      uploadedBy,
      token ? createHash("sha256").update(token).digest("hex") : null,
    ],
  );
  return { id, name: originalName, token };
}
export async function saveUpload(
  req: express.Request,
  res: express.Response,
  isPublic = false,
) {
  if (!req.file) throw fail("Chưa chọn file.");
  try {
    const saved = await persistUpload(
      req.file,
      isPublic ? null : (req as AuthRequest).user.id,
      query,
      isPublic ? randomUUID() : undefined,
    );
    res.json(saved);
  } catch (error) {
    await unlink(req.file.path).catch(() => undefined);
    throw error;
  }
}
