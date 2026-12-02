import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { unlink } from "node:fs/promises";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import type { AuthRequest } from "../../middleware/auth.js";
import { fail } from "../../utils/http-error.js";
import {
  employeeDocumentSlots,
  upgradeEmployeeDocumentChecklist,
  projectRecord,
} from "../../shared/domain.js";
import { persistUpload } from "../files/upload.service.js";
import { lockEmployeeFile, saveEmployeeFile } from "./employee-documents.service.js";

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
    if (
      record.data.documentChecklistVersion === 2 &&
      record.data.documentWorkflowVersion === 1
    )
      return;
    await saveEmployeeFile(conn, record, upgradeEmployeeDocumentChecklist(record.data));
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [
        record.id,
        (req as AuthRequest).user.id,
        "upgrade_document_checklist",
        JSON.stringify({
          fromChecklistVersion: record.data.documentChecklistVersion || 1,
          toChecklistVersion: 2,
        }),
      ],
    );
  });
  res.json(projectRecord(await getRecord(initial.id)));
}

export async function authorizeDocumentUpload(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const record = await internalRecord(req);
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
    const initial = await internalRecord(req);
    const index = documentSlot(initial.data, req.params.index).index;
    const version = z.coerce.number().int().positive().parse(req.body.version);
    await transaction(async (conn) => {
      const record = await lockEmployeeFile(conn, initial);
      documentSlot(record.data, index);
      if (record.version !== version)
        throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
      const old = record.data.employeeDocuments?.[index];
      const saved = await persistUpload(
        file,
        (req as AuthRequest).user.id,
        async (sql, params) => {
          return (await conn.execute(sql, params))[0] as any;
        },
      );
      const document = {
        fileId: saved.id,
        name: saved.name,
        status: "approved",
        submittedAt: new Date().toISOString(),
        revision: (old?.revision || 0) + 1,
      };
      const data = {
        ...upgradeEmployeeDocumentChecklist(record.data),
        employeeDocuments: { ...record.data.employeeDocuments, [index]: document },
      };
      await saveEmployeeFile(conn, record, data);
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
    res.status(201).json(projectRecord(updated));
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
