import { type Request, type Response } from "express";
import { z } from "zod";
import { type AuthRequest } from "../../middleware/auth.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import {
  handoverDraftSchema,
  handoverKinds,
  handoverLabels,
  projectRecord,
} from "../../shared/domain.js";
import {
  lockOnboarding,
  assertVerifiedEmployeeFile,
  saveHandover,
} from "./handover.service.js";
const versionSchema = z.number().int().positive();
async function manage(req: Request) {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Không có quyền xử lý bàn giao.", 403);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "onboarding")
    throw fail("Không tìm thấy kế hoạch hội nhập.", 404);
  check(r, "onboarding", "edit", record);
  return record;
}
export async function mutateHandover(req: Request, res: Response) {
  const initial = await manage(req);
  const body = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("enable"), version: versionSchema }).strict(),
      z
        .object({
          action: z.literal("plan"),
          version: versionSchema,
          kind: z.enum(handoverKinds),
          data: handoverDraftSchema,
        })
        .strict(),
      z
        .object({
          action: z.literal("deliver"),
          version: versionSchema,
          kind: z.enum(handoverKinds),
        })
        .strict(),
      z
        .object({
          action: z.literal("receive"),
          version: versionSchema,
          kind: z.enum(handoverKinds),
          receiptNote: z
            .string()
            .trim()
            .min(1, "Cần ghi căn cứ xác nhận đã nhận bàn giao")
            .max(2000),
          confirmed: z.literal(true),
        })
        .strict(),
    ])
    .parse(req.body);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    if (record.version !== body.version)
      throw fail("Kế hoạch đã thay đổi. Vui lòng tải lại.", 409);
    if (record.status !== "Đang hội nhập")
      throw fail("Chỉ xử lý bàn giao khi kế hoạch đang hội nhập.");
    let data = { ...record.data };
    if (body.action === "enable") {
      if (data.handoverWorkflowVersion === 1)
        throw fail("Kế hoạch đã dùng quy trình bàn giao.", 409);
      data = { ...data, handoverWorkflowVersion: 1, handovers: {} };
    } else {
      if (data.handoverWorkflowVersion !== 1)
        throw fail("Cần chuyển kế hoạch cũ sang quy trình bàn giao trước.");
      const item = data.handovers?.[body.kind];
      if (body.action === "plan") {
        if (item && item.status !== "planned")
          throw fail("Không được sửa nội dung đã bàn giao.", 409);
        data.handovers = {
          ...data.handovers,
          [body.kind]: { ...body.data, status: "planned" },
        };
      } else {
        if (!item) throw fail("Cần lưu nội dung và người phụ trách trước khi bàn giao.");
        if (body.action === "deliver") {
          if (item.status !== "planned")
            throw fail("Mục này đã bàn giao; không ghi nhận trùng.", 409);
          const employee = await assertVerifiedEmployeeFile(conn, record);
          data.handoverEmployeeFileId = employee.id;
          data.handovers = {
            ...data.handovers,
            [body.kind]: {
              ...item,
              status: "delivered",
              deliveredAt: new Date().toISOString(),
              deliveredBy: (req as AuthRequest).user.name,
            },
          };
        } else {
          if (item.status !== "delivered")
            throw fail(
              "Chỉ xác nhận nhận sau khi đã bàn giao; không ghi nhận trùng.",
              409,
            );
          data.handovers = {
            ...data.handovers,
            [body.kind]: {
              ...item,
              status: "received",
              receivedAt: new Date().toISOString(),
              recordedBy: (req as AuthRequest).user.name,
              receiptNote: body.receiptNote,
            },
          };
        }
      }
    }
    await saveHandover(conn, record, data);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [
        record.id,
        (req as AuthRequest).user.id,
        `handover_${body.action}`,
        JSON.stringify({
          kind: "kind" in body ? body.kind : undefined,
          receiptNote: "receiptNote" in body ? body.receiptNote : undefined,
        }),
      ],
    );
    if (body.action === "deliver" || body.action === "receive") {
      const [users] = await conn.execute<any[]>(
        "SELECT id FROM users WHERE active=TRUE AND (role='HR' OR (role='DEPT_MANAGER' AND department=?))",
        [record.data.department],
      );
      for (const user of users)
        await conn.execute(
          "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,'onboarding')",
          [
            user.id,
            `${record.data.name}: ${body.action === "deliver" ? "đã bàn giao" : "đã ghi nhận nhận"} ${handoverLabels[body.kind]} (${record.code})`,
            record.id,
          ],
        );
    }
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
