import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { unlink } from "node:fs/promises";
import { pool } from "../../database/mysql.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import type { AuthRequest } from "../../middleware/auth.js";
import { fail } from "../../utils/http-error.js";
import {
  employeeDocumentSlots,
  upgradeEmployeeDocumentChecklist,
  publicEmployeeDocuments,
  projectRecord,
  employeeDocumentSummary,
} from "../../shared/domain.js";
import { createResponseLink, responseTokenSchema } from "../responses/response-token.js";
import { sendMail } from "../mail/mail.service.js";
import { persistUpload } from "../files/upload.service.js";
import {
  findDocumentRequest,
  validateDocumentRequest,
  lockEmployeeFile,
  saveEmployeeFile,
  notifyDocumentSubmission,
} from "./employee-documents.service.js";

function requireHR(req: Request) {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Chỉ HR được quản lý và kiểm tra hồ sơ.", 403);
  return r;
}
async function internalRecord(req: Request) {
  const r = requireHR(req);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "employeeFiles")
    throw fail("Không tìm thấy hồ sơ nhân viên.", 404);
  check(r, "employeeFiles", "edit", record);
  return record;
}
export async function enableEmployeeDocumentChecklist(req: Request, res: Response) {
  const initial = await internalRecord(req);
  const { version } = z.object({ version: z.number().int().positive() }).parse(req.body);
  await transaction(async (conn) => {
    const record = await lockEmployeeFile(conn, initial);
    if (record.version !== version)
      throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
    if (record.data.documentChecklistVersion === 2 && record.data.documentWorkflowVersion === 1)
      return;
    await saveEmployeeFile(conn, record, upgradeEmployeeDocumentChecklist(record.data));
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [record.id, (req as AuthRequest).user.id, "upgrade_document_checklist",
        JSON.stringify({ fromChecklistVersion: record.data.documentChecklistVersion || 1, toChecklistVersion: 2 })],
    );
  });
  res.json(projectRecord(await getRecord(initial.id)));
}

export async function requestEmployeeDocuments(req: Request, res: Response) {
  const initial = await internalRecord(req);
  const { version } = z.object({ version: z.number().int().positive() }).parse(req.body);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const record = await lockEmployeeFile(conn, initial);
    if (record.version !== version)
      throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
    const link = createResponseLink("/employee-documents");
    const expiresAt = new Date(Date.now() + 14 * 86400000).toISOString();
    const data = {
      ...upgradeEmployeeDocumentChecklist(record.data),
      documentRequestTokenHash: link.tokenHash,
      documentRequestSentAt: new Date().toISOString(),
      documentRequestExpiresAt: expiresAt,
    };
    const template = {
      subject: `VCS Việt Nam – Hoàn thiện hồ sơ nhân viên ${record.code}`,
      body: `Chào ${record.data.name},\n\nVui lòng nộp hoặc bổ sung hồ sơ nhân viên tại liên kết:\n${link.url}\n\nTài liệu cần chuẩn bị:\n${employeeDocumentSlots(data).map(({ label }) => `- ${label}`).join("\n")}\n\nLiên kết có hiệu lực đến ${new Date(expiresAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} (giờ Việt Nam). Liên kết mới thay thế liên kết cũ. Không chia sẻ liên kết này. HR sẽ kiểm tra từng tài liệu và ghi rõ yêu cầu bổ sung tại trang hồ sơ.\n\nTrân trọng,\nVCS Việt Nam`,
    };
    try {
      await sendMail(record, "employee-documents", conn, undefined, template);
    } catch (error) {
      await conn.commit();
      throw fail((error as Error).message, 503);
    }
    await saveEmployeeFile(conn, record, data);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [
        record.id,
        (req as AuthRequest).user.id,
        "request_documents",
        JSON.stringify({ expiresAt, fromChecklistVersion: record.data.documentChecklistVersion || 1, toChecklistVersion: 2 }),
      ],
    );
    await conn.commit();
    res.json(projectRecord(await getRecord(record.id)));
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
export async function previewEmployeeDocuments(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const record = await findDocumentRequest(responseTokenSchema.parse(req.body.token));
  // Also check the linked accepted offer, not merely possession of a token.
  const current = await transaction(async (conn) => {
    const locked = await lockEmployeeFile(conn, record);
    validateDocumentRequest(locked, responseTokenSchema.parse(req.body.token));
    return locked;
  });
  res.json(
    publicEmployeeDocuments(
      current.data,
      current.code,
      employeeDocumentSummary(current.data).status,
    ),
  );
}
export async function authorizeDocumentUpload(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const record = req.path.startsWith("/public/")
      ? await findDocumentRequest(
        responseTokenSchema.parse(req.get("X-VCS-Document-Token")),
      )
      : await internalRecord(req);
    documentSlot(record.data, req.params.index);
    next();
  } catch (error) {
    next(error);
  }
}
export async function uploadEmployeeDocument(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  if (!req.file) throw fail("Chưa chọn file.");
  const file = req.file;
  let committed = false;
  try {
    const isPublic = req.path.startsWith("/public/");
    const token = isPublic
      ? responseTokenSchema.parse(req.get("X-VCS-Document-Token"))
      : undefined;
    const initial = token ? await findDocumentRequest(token) : await internalRecord(req);
    const index = documentSlot(initial.data, req.params.index).index;
    const version = z.coerce.number().int().positive().parse(req.body.version);
    await transaction(async (conn) => {
      const record = await lockEmployeeFile(conn, initial);
      const slot = documentSlot(record.data, index);
      if (token) validateDocumentRequest(record, token);
      if (record.version !== version && !isPublic)
        throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
      if (record.data.documentWorkflowVersion !== 1)
        throw fail(
          "Cần gửi yêu cầu hồ sơ để chuyển hồ sơ cũ sang quy trình kiểm tra tài liệu.",
        );
      const old = record.data.employeeDocuments?.[index];
      if (old?.status === "approved")
        throw fail(
          "Tài liệu đã xác nhận không được thay thế. HR cần yêu cầu bổ sung trước.",
          409,
        );
      // Public clients send the slot revision, independent of changes to other slots.
      if (isPublic && version !== (old?.revision || 0) + 1)
        throw fail("Tài liệu đã thay đổi. Vui lòng tải lại trang.", 409);
      const saved = await persistUpload(
        file,
        isPublic ? null : (req as AuthRequest).user.id,
        async (sql, params) => {
          return (await conn.execute(sql, params))[0] as any;
        },
      );
      const document = {
        fileId: saved.id,
        name: saved.name,
        status: "pending",
        submittedAt: new Date().toISOString(),
        revision: (old?.revision || 0) + 1,
      };
      const data = {
        ...record.data,
        documentWorkflowVersion: 1,
        employeeDocuments: { ...record.data.employeeDocuments, [index]: document },
      };
      await saveEmployeeFile(conn, record, data);
      await notifyDocumentSubmission(conn, record, slot.label);
      if (!isPublic)
        await conn.execute(
          "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
          [
            record.id,
            (req as AuthRequest).user.id,
            "upload_employee_document",
            JSON.stringify({ index, fileId: saved.id }),
          ],
        );
    });
    committed = true;
    const updated = await getRecord(initial.id);
    res
      .status(201)
      .json(
        token
          ? publicEmployeeDocuments(updated.data, updated.code, updated.status)
          : projectRecord(updated),
      );
  } catch (error) {
    if (!committed) await unlink(file.path).catch(() => undefined);
    throw error;
  }
}
export async function reviewEmployeeDocument(req: Request, res: Response) {
  const initial = await internalRecord(req);
  const index = documentSlot(initial.data, req.params.index).index;
  const body = z
    .object({
      version: z.number().int().positive(),
      status: z.enum(["approved", "revision"]),
      note: z.string().trim().max(2000).optional(),
    })
    .parse(req.body);
  if (body.status === "revision" && !body.note)
    throw fail("Cần ghi rõ tài liệu hoặc thông tin phải bổ sung.");
  await transaction(async (conn) => {
    const record = await lockEmployeeFile(conn, initial);
    documentSlot(record.data, index);
    if (record.version !== body.version)
      throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
    const old = record.data.employeeDocuments?.[index];
    if (!old) throw fail("Chưa có tài liệu để kiểm tra.");
    if (body.status === "approved" && old.status !== "pending")
      throw fail(
        "Chỉ xác nhận tài liệu đang chờ kiểm tra. Cần nộp lại sau yêu cầu bổ sung.",
      );
    const document = {
      ...old,
      status: body.status,
      note: body.note || "",
      reviewedAt: new Date().toISOString(),
      reviewedBy: (req as AuthRequest).user.name,
    };
    await saveEmployeeFile(conn, record, {
      ...record.data,
      employeeDocuments: { ...record.data.employeeDocuments, [index]: document },
    });
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [
        record.id,
        (req as AuthRequest).user.id,
        "review_employee_document",
        JSON.stringify({ index, status: body.status, note: body.note || "" }),
      ],
    );
  });
  res.json(projectRecord(await getRecord(initial.id)));
}

function documentSlot(data: Record<string, any>, value: unknown) {
  const index = z.coerce.number().int().nonnegative().parse(value);
  const slot = employeeDocumentSlots(data).find((item) => item.index === index);
  if (!slot) throw fail("Nhóm tài liệu không thuộc phiên bản checklist hiện tại.", 400);
  return slot;
}
