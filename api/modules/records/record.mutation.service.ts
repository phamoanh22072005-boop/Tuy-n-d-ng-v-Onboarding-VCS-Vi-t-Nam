import { assertVerifiedEmployeeFile } from "../handover/handover.service.js";
import {
  deriveEmployeeDocuments,
  employeeDocumentSummary,
  deriveHandover,
  handoverComplete,
  probationDueDate,
} from "../../shared/domain.js";
import { assertOnboardingEligible } from "../offers/offer.service.js";
import { guardEvaluationMutation } from "../interviews/evaluation.policy.js";
import { assertOfferEligible } from "../interviews/evaluation.service.js";
import { evaluationCandidateStatus } from "../../shared/policies/interview.js";
import {
  projectRecord,
  mergeEmployeeFileEdit,
} from "../../shared/policies/record-data.js";
import { createUser, updateUser, disableUser } from "../auth/user.service.js";
import { transaction } from "./transaction.js";
import { validateRecordStatus } from "../../shared/policies/record-status.js";
import type { ResultSetHeader } from "mysql2/promise";
import { randomUUID } from "node:crypto";
import { recordTable } from "../../database/record-tables.mjs";
import { z } from "zod";
import { pool, query, toRecord } from "../../database/mysql.js";
import { type AuthRequest } from "../../middleware/auth.js";
import { moduleMap, dataSchema, transition, type Data } from "../../shared/domain.js";
import { check, editAllowed } from "./record.policy.js";
import { validateRefs, defaultStatus } from "./record.service.js";
import { getRecord } from "./record.repository.js";
import { fail } from "../../utils/http-error.js";
import { setCandidateStatus, candidateStatuses } from "./candidate-status.js";
import { markDuplicates } from "../../shared/policies/record-data.js";
import { jobStatus } from "../../shared/policies/recruitment.js";
export async function createRecordService(req: AuthRequest) {
  const r = req;
  const module = String(req.params.module);
  check(r, module, "create");
  let data = dataSchema(module).parse(req.body.data) as Data;
  let status: string;
  try {
    status = validateRecordStatus(
      moduleMap[module],
      req.body.status,
      defaultStatus(module),
    );
  } catch (error) {
    throw fail((error as Error).message);
  }
  if (module === "candidates" && status !== candidateStatuses.screening)
    throw fail("Hồ sơ ứng viên mới phải bắt đầu ở trạng thái Chờ sàng lọc.");
  if (module === "evaluations" && req.body.send === true) status = "Đã hoàn thành";
  if (module === "users") return await createUser(r, data, status);
  if (module === "interviews" && status !== "Chưa gửi thư mời")
    throw fail("Lịch mới phải bắt đầu ở trạng thái Chưa gửi thư mời.");
  data = await validateRefs(r, module, data);
  if (module === "jobs") status = jobStatus(status, data.endDate);
  const id = randomUUID();
  const code = `${moduleMap[module].prefix}-${new Date().getFullYear()}-${id.slice(0, 6).toUpperCase()}`;
  if (module === "employeeFiles") {
    data = deriveEmployeeDocuments({
      ...data,
      documentWorkflowVersion: 1,
      documentChecklistVersion: 2,
      employeeDocuments: {},
    });
    status = employeeDocumentSummary(data).status;
  }
  if (module === "onboarding") {
    if (status !== "Đang hội nhập")
      throw fail("Kế hoạch mới phải bắt đầu ở trạng thái Đang hội nhập.");
    data = deriveHandover({
      ...data,
      handoverWorkflowVersion: 1,
      handovers: {},
      probationWorkflowVersion: 1,
      probationReports: [],
    });
  }
  await transaction(async (conn) => {
    if (data.candidateId) {
      const [candidates] = await conn.execute<any[]>(
        "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
        [data.candidateId],
      );
      if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
      if (
        module === "employeeFiles" &&
        toRecord(candidates[0]).status !== candidateStatuses.onboardingReady
      )
        throw fail("Chỉ tạo hồ sơ nhân viên cho ứng viên Chuẩn bị hội nhập.");
      if (module === "employeeFiles") {
        data.candidateCode = candidates[0].code;
        data.name = toRecord(candidates[0]).data.name || "";
      }
      if (module === "offers") {
        await assertOfferEligible(toRecord(candidates[0]), conn);
        const [existingOffers] = await conn.execute<any[]>(
          "SELECT id FROM offers WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1",
          [data.candidateId],
        );
        if (existingOffers.length)
          throw fail("Ứng viên đã có offer. Vui lòng mở offer hiện có để chỉnh sửa.", 409);
      }
      if (["onboarding", "employeeFiles"].includes(module)) {
        const accepted = await assertOnboardingEligible(data.candidateId, conn);
        data.acceptedOfferId = accepted.id;
        if (module === "onboarding")
          data.probationDueOn = probationDueDate(accepted.data);
      }
    }
    if (module === "permissions") await validatePermission(conn, data);
    if (module === "evaluations") await guardEvaluationMutation(conn, data);
    await conn.execute(
      `INSERT INTO ${recordTable(module)} (id,code,module,data,status,created_by) VALUES (?,?,?,?,?,?)`,
      [id, code, module, JSON.stringify(data), status, r.user.id],
    );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [id, r.user.id, "create", "{}"],
    );
    if (module === "onboarding")
      await setCandidateStatus(conn, data.candidateId, candidateStatuses.onboarding);
    if (module === "interviews")
      await setCandidateStatus(conn, data.candidateId, candidateStatuses.scheduled);
    if (module === "evaluations" && status === "Đã hoàn thành") {
      await setCandidateStatus(
        conn,
        data.candidateId,
        evaluationCandidateStatus(data.result),
      );
      await notifyHR(conn, id, code, r.user.id);
    }
  });
  const created = projectRecord(await getRecord(id));
  if (module === "candidates") {
    const candidates = (
      await query<any[]>("SELECT * FROM records WHERE module='candidates'")
    ).map(toRecord);
    const match = markDuplicates(candidates).find((candidate) => candidate.id === id);
    return { ...created, duplicate: match?.duplicate ?? false };
  }
  return created;
}

export async function updateRecordService(req: AuthRequest) {
  const r = req;
  const module = String(req.params.module);
  const id = String(req.params.id);
  check(r, module, "edit");
  if (r.user.role === "DEPT_MANAGER" && module === "onboarding")
    throw fail("Chỉ cập nhật đánh giá hội nhập qua chức năng đánh giá phòng ban.", 403);
  let data = dataSchema(module, true).parse(req.body.data) as Data;
  if (module === "users") {
    let status: string;
    try {
      status = validateRecordStatus(moduleMap[module], req.body.status, "Hoạt động");
    } catch (error) {
      throw fail((error as Error).message);
    }
    return await updateUser(r, id, data, status);
  }
  const version = z.number().int().positive().parse(req.body.version);
  const record = await getRecord(id);
  if (record.module !== module) throw fail("Không tìm thấy.", 404);
  check(r, module, "edit", record);
  if (["employeeFiles", "onboarding"].includes(module) && record.version !== version)
    throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
  editAllowed(record);
  if (record.data.candidateId && data.candidateId !== record.data.candidateId)
    throw fail("Không được đổi ứng viên của hồ sơ đã tạo.");
  data = await validateRefs(r, module, data, record.data);
  for (const key of ["cvFile", "fileId"])
    if (record.data[key] === data[key]) data[key] = record.data[key];
  let status: string;
  try {
    status = validateRecordStatus(moduleMap[module], req.body.status, record.status);
  } catch (error) {
    throw fail((error as Error).message);
  }
  if (module === "evaluations" && req.body.send === true) status = "Đã hoàn thành";
  if (module === "jobs") status = jobStatus(status, data.endDate);
  if (module === "employeeFiles") {
    data = mergeEmployeeFileEdit(record.data, data);
    status =
      record.data.documentWorkflowVersion === 1
        ? employeeDocumentSummary(data).status
        : record.status;
  }
  if (module === "onboarding" && record.data.probationWorkflowVersion === 1) {
    if (status !== record.status)
      throw fail(
        "Trạng thái cuối thử việc phải qua báo cáo, đánh giá phòng ban và quyết định HR.",
      );
    data = {
      ...data,
      ...Object.fromEntries(
        [
          "probationDueOn",
          "probationExtensions",
          "probationWorkflowVersion",
          "probationReports",
          "probationEvaluationDraft",
          "probationEvaluation",
          "probationHrAssessment",
          "probationHrAssessmentDraft",
          "probationDecision",
          "probationReportTokenHash",
          "probationReportSentAt",
          "probationReportExpiresAt",
        ]
          .filter((key) => record.data[key] !== undefined)
          .map((key) => [key, record.data[key]]),
      ),
    };
  }
  if (module === "onboarding" && record.data.handoverWorkflowVersion === 1) {
    if (record.status !== "Đang hội nhập")
      throw fail("Kế hoạch đã kết thúc không được sửa nội dung.");
    data = deriveHandover({
      ...data,
      ...Object.fromEntries(
        ["handoverWorkflowVersion", "handovers", "handoverEmployeeFileId"]
          .filter((key) => record.data[key] !== undefined)
          .map((key) => [key, record.data[key]]),
      ),
    });
    if (
      status === "Kết thúc hội nhập" &&
      (!handoverComplete(data) || data.progress !== 100)
    )
      throw fail(
        "Cần hoàn tất cả hai nhóm bàn giao và 4 hoạt động trước khi kết thúc hội nhập.",
      );
  }
  if (
    module === "interviews" &&
    status === "Đã hoàn thành" &&
    record.status !== "Đã hoàn thành" &&
    record.status !== "Xác nhận tham gia" &&
    (record.status !== "Đã gửi thư mời" ||
      record.data.candidateResponse?.answer !== "accepted")
  )
    throw fail("Cần xác nhận tham gia trước khi hoàn thành phỏng vấn.");
  if (
    module === "interviews" &&
    ["Đã gửi thư mời", "Xác nhận tham gia", "Đã hoàn thành"].includes(record.status) &&
    [
      "candidateId",
      "scheduledAt",
      "interviewerEmail",
      "format",
      "meetingUrl",
      "responseDeadline",
    ].some((key) => (data[key] || "") !== (record.data[key] || ""))
  )
    throw fail("Lịch đã gửi thư không được đổi thông tin. Hãy hủy và tạo lịch mới.");
  await transaction(async (conn) => {
    if (data.candidateId) {
      const [candidates] = await conn.execute<any[]>(
        "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
        [data.candidateId],
      );
      if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
      if (module === "employeeFiles") {
        data.candidateCode = candidates[0].code;
        data.name = toRecord(candidates[0]).data.name || "";
      }
      if (module === "offers") {
        await assertOfferEligible(toRecord(candidates[0]), conn);
        if (data.candidateId !== record.data.candidateId) {
          const [existingOffers] = await conn.execute<any[]>(
            "SELECT id FROM offers WHERE id<>? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1",
            [record.id, data.candidateId],
          );
          if (existingOffers.length)
            throw fail("Ứng viên đã có offer. Vui lòng chọn ứng viên chưa có offer.", 409);
        }
      }
      if (
        module === "employeeFiles" ||
        (module === "onboarding" && record.data.acceptedOfferId)
      )
        await assertOnboardingEligible(
          data.candidateId,
          conn,
          record.data.acceptedOfferId,
        );
    }
    if (
      module === "onboarding" &&
      record.data.handoverWorkflowVersion === 1 &&
      status === "Kết thúc hội nhập"
    )
      await assertVerifiedEmployeeFile(conn, record);
    if (module === "permissions") await validatePermission(conn, data, id);
    if (module === "evaluations") await guardEvaluationMutation(conn, data);
    const [result] = await conn.execute<ResultSetHeader>(
      `UPDATE ${recordTable(module)} SET data=?,status=?,version=version+1 WHERE id=? AND version=?`,
      [
        JSON.stringify({
          ...data,
          ...Object.fromEntries(
            [
              "approvedBy",
              "approvedAt",
              "approvalReason",
              "jobId",
              "consentAt",
              "interviewDecision",
              "aiReview",
              "geminiSummary",
              "portalTokenHash",
              "portalExpiresAt",
              "candidateResponse",
              "responseTokenHash",
              "acceptedOfferId",
            ]
              .filter((key) => record.data[key] !== undefined)
              .map((key) => [key, record.data[key]]),
          ),
        }),
        status,
        id,
        version,
      ],
    );
    if (!result.affectedRows) throw fail("Dữ liệu đã thay đổi. Vui lòng tải lại.", 409);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [id, r.user.id, "update", "{}"],
    );
    if (module === "evaluations" && status === "Đã hoàn thành") {
      await setCandidateStatus(
        conn,
        data.candidateId,
        evaluationCandidateStatus(data.result),
      );
      if (record.status !== "Đã hoàn thành" || record.data.result !== data.result)
        await notifyHR(conn, id, record.code, r.user.id);
    }
  });
  return projectRecord(await getRecord(id));
}

export async function deleteRecordService(req: AuthRequest) {
  const r = req;
  const module = String(req.params.module);
  const id = String(req.params.id);
  check(r, module, "delete");
  if (module === "users") return await disableUser(r, id);
  const record = await getRecord(id);
  if (record.module !== module) throw fail("Không tìm thấy.", 404);
  check(r, module, "delete", record);
  if (
    module === "onboarding" &&
    Object.values(record.data.handovers || {}).some(
      (item: any) => item.status !== "planned",
    )
  )
    throw fail("Kế hoạch đã bàn giao cần giữ lại lịch sử, không thể xóa.");
  if (
    module === "onboarding" &&
    (record.data.probationReports?.length ||
      record.data.probationEvaluation ||
      record.data.probationHrAssessment ||
      record.data.probationHrAssessmentDraft ||
      record.data.probationDecision)
  )
    throw fail("Kế hoạch có lịch sử thử việc không thể xóa.");
  // Offer deletion has its own permission and reference checks, independent
  // of whether the approved/submitted offer can still be edited.
  if (module !== "offers") editAllowed(record);
  await transaction(async (conn) => {
    if (record.data.candidateId)
      await conn.execute("SELECT id FROM candidates WHERE id=? FOR UPDATE", [
        record.data.candidateId,
      ]);
    if (module === "evaluations") await guardEvaluationMutation(conn, record.data);
    const [lockedRows] = await conn.execute<any[]>(
      `SELECT * FROM ${recordTable(module)} WHERE id=? FOR UPDATE`,
      [id],
    );
    if (!lockedRows.length) throw fail("Không tìm thấy.", 404);
    const locked = toRecord(lockedRows[0]);
    if (
      module === "onboarding" &&
      (locked.data.probationReports?.length ||
        locked.data.probationEvaluation ||
        locked.data.probationHrAssessment ||
        locked.data.probationHrAssessmentDraft ||
        locked.data.probationDecision)
    )
      throw fail("Kế hoạch có lịch sử thử việc không thể xóa.");
    if (
      module === "onboarding" &&
      Object.values(locked.data.handovers || {}).some(
        (item: any) => item.status !== "planned",
      )
    )
      throw fail("Kế hoạch đã bàn giao không thể xóa.");
    const [refs] = await conn.execute<any[]>(
      "SELECT id FROM records WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.positionId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.planId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.jobDescriptionId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.proposalId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.jobId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.interviewId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.acceptedOfferId'))=? OR JSON_UNQUOTE(JSON_EXTRACT(data,'$.handoverEmployeeFileId'))=? OR JSON_CONTAINS(data,JSON_QUOTE(?),'$.positionIds') LIMIT 1",
      [id, id, id, id, id, id, id, id, id, id],
    );
    if (refs.length) throw fail("Dữ liệu đang được sử dụng. Không thể xóa.");
    const [deleted] = await conn.execute<ResultSetHeader>(
      `DELETE FROM ${recordTable(module)} WHERE id=? AND version=?`,
      [id, record.version],
    );
    if (!deleted.affectedRows) throw fail("Dữ liệu đã thay đổi. Vui lòng tải lại.", 409);
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [id, r.user.id, "delete", "{}"],
    );
  });
  return { ok: true };
}

export async function transitionRecordService(req: AuthRequest) {
  const r = req;
  const record = await getRecord(String(req.params.id));
  if (record.module !== req.params.module) throw fail("Không tìm thấy.", 404);
  const { action, reason, version } = z
    .object({
      action: z.enum(["submit", "withdraw", "approve", "reject", "revision"]),
      reason: z.string().max(3000).optional(),
      version: z.number().int(),
    })
    .parse(req.body);
  check(
    r,
    record.module,
    ["approve", "reject", "revision"].includes(action) ? "approve" : "edit",
    record,
  );
  if (["revision", "reject"].includes(action) && !reason?.trim())
    throw fail("Vui lòng nhập lý do.");
  let status: string;
  try {
    status = transition(r.user.role, record.module, record.status, action);
  } catch (e) {
    throw fail((e as Error).message, 403);
  }
  const data = {
    ...record.data,
    ...(["approve", "reject", "revision"].includes(action)
      ? {
          approvedBy: r.user.name,
          approvedAt: new Date().toISOString(),
          approvalReason: reason || "",
        }
      : {}),
  };
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (record.module === "offers" && ["submit", "approve"].includes(action)) {
      const [candidates] = await conn.execute<any[]>(
        "SELECT * FROM candidates WHERE id=? AND module='candidates' FOR UPDATE",
        [record.data.candidateId],
      );
      if (!candidates.length) throw fail("Không tìm thấy ứng viên.", 404);
      await assertOfferEligible(toRecord(candidates[0]), conn);
    }
    const [result] = await conn.execute<any>(
      `UPDATE ${recordTable(record.module)} SET status=?,data=?,version=version+1 WHERE id=? AND version=?`,
      [status, JSON.stringify(data), record.id, version],
    );
    if (!result.affectedRows) throw fail("Dữ liệu đã thay đổi. Vui lòng tải lại.", 409);
    if (record.module === "offers" && action === "submit")
      await setCandidateStatus(conn, record.data.candidateId, candidateStatuses.offer);
    if (record.module === "offers" && ["withdraw", "reject", "revision"].includes(action))
      await setCandidateStatus(
        conn,
        record.data.candidateId,
        candidateStatuses.interviewPassed,
      );
    await conn.execute(
      "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
      [
        record.id,
        r.user.id,
        action,
        JSON.stringify({ from: record.status, to: status, reason }),
      ],
    );
    const targets =
      action === "submit"
        ? await query<any[]>("SELECT id FROM users WHERE role=? AND active=TRUE", [
            moduleMap[record.module].approval,
          ])
        : record.createdBy
          ? [{ id: record.createdBy }]
          : [];
    for (const t of targets)
      await conn.execute(
        "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
        [t.id, `${record.code}: ${status}`, record.id, record.module],
      );
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  return projectRecord(await getRecord(record.id));
}

async function notifyHR(
  conn: import("mysql2/promise").PoolConnection,
  id: string,
  code: string,
  actorId: number,
) {
  const [users] = await conn.execute<any[]>(
    "SELECT id FROM users WHERE role='HR' AND active=TRUE",
  );
  for (const user of users)
    await conn.execute(
      "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
      [user.id, `${code}: Đã gửi đánh giá ứng viên`, id, "evaluations"],
    );
  await conn.execute(
    "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?, ?, 'send_evaluation', '{}')",
    [id, actorId],
  );
}

async function validatePermission(
  conn: import("mysql2/promise").PoolConnection,
  data: Data,
  id?: string,
) {
  if (!moduleMap[data.moduleKey] || !/^[A-Z][A-Z0-9_]{1,99}$/.test(data.permissionCode))
    throw fail("Mã quyền hoặc chức năng không hợp lệ.");
  // Serialize catalog writes even when the catalog is initially empty.
  await conn.execute("SELECT code FROM roles WHERE code='ADMIN' FOR UPDATE");
  const [rows] = await conn.execute<any[]>(
    "SELECT * FROM permission_profiles WHERE module='permissions' FOR UPDATE",
  );
  if (
    rows
      .map(toRecord)
      .some(
        (r) =>
          (r.data.permissionCode === data.permissionCode ||
            r.data.name === data.name ||
            (r.data.moduleKey === data.moduleKey && r.data.action === data.action)) &&
          r.id !== id,
      )
  )
    throw fail("Mã/tên quyền hoặc cặp chức năng/hành động đã tồn tại.", 409);
}
