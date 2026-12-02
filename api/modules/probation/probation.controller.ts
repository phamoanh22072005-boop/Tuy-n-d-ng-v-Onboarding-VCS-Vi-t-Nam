import { setCandidateStatus, candidateStatuses } from "../records/candidate-status.js";
import type { PoolConnection } from "mysql2/promise";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool, toRecord } from "../../database/mysql.js";
import type { AuthRequest } from "../../middleware/auth.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import { lockOnboarding } from "../handover/handover.service.js";
import { createResponseLink, responseTokenSchema } from "../responses/response-token.js";
import { sendMail } from "../mail/mail.service.js";
import { fail } from "../../utils/http-error.js";
import { ownsOnboardingEvaluation } from "./evaluation-options.js";
import {
  probationReportSchema,
  probationTemplateEvaluationSchema,
  probationTemplateDraftSchema,
  probationTemplateHrSchema,
  probationTemplateTotal,
  probationExtensionDecisionSchema,
  probationCurrentDue,
  probationEvaluationSchema,
  probationHrAssessmentSchema,
  probationHrAssessmentCurrent,
  probationDecisionSchema,
  probationEvaluationCurrent,
  probationDueDate,
  vietnamToday,
  projectRecord,
  publicProbation,
  isAcceptedOffer,
  type RecordItem,
} from "../../shared/domain.js";
import {
  assertProbationOpen,
  assertProbationReady,
  findProbationRequest,
  validateProbationToken,
} from "./probation.service.js";
const version = z.number().int().positive();
export async function employeeInfo(
  record: RecordItem,
  conn: Pick<PoolConnection, "execute"> = pool,
) {
  const [candidates] = await conn.execute<any[]>(
    "SELECT * FROM records WHERE id=? AND module='candidates'",
    [record.data.candidateId || ""],
  );
  const [offers] = record.data.acceptedOfferId
    ? await conn.execute<any[]>(
        "SELECT * FROM records WHERE id=? AND module='offers'",
        [record.data.acceptedOfferId],
      )
    : await conn.execute<any[]>(
        "SELECT * FROM records WHERE module='offers' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
        [record.data.candidateId || ""],
      );
  const candidate = candidates.length ? toRecord(candidates[0]).data || {} : {};
  const acceptedOffers = offers.map(toRecord).filter(isAcceptedOffer);
  const linkedOffer = record.data.acceptedOfferId
    ? offers.map(toRecord).find(item => item.id === record.data.acceptedOfferId)
    : acceptedOffers.length === 1 ? acceptedOffers[0] : undefined;
  const offer = linkedOffer?.data || {};
  const [dossiers] = await conn.execute<any[]>(
    "SELECT * FROM records WHERE module='employeeFiles' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [record.data.candidateId || ""],
  );
  const dossier = dossiers
    .map(toRecord)
    .find((item) => linkedOffer && item.data?.acceptedOfferId === linkedOffer.id)?.data;
  return {
    name: record.data.name,
    birthDate: dossier?.birthDate || candidate.birthDate || "",
    position: record.data.position,
    department: record.data.department,
    probationMonths: offer.probationMonths,
    probationStart: offer.probationStart || offer.startDate || record.data.startDate,
    probationEnd: probationCurrentDue(probationDueDate(offer) || record.data.probationDueOn || "", record.data),
    probationSalary: offer.probationSalary,
    manager: record.data.managerName || record.data.manager || offer.managerName || "",
  };
}
export async function probationEmployeeInfo(req: Request, res: Response) {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN", "DEPT_MANAGER", "DIRECTOR"].includes(r.user.role))
    throw fail("Không có quyền xem biểu mẫu đánh giá.", 403);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "onboarding") throw fail("Không tìm thấy kế hoạch.", 404);
  check(r, "onboarding", "view", record);
  res.setHeader("Cache-Control", "private, no-store");
  const info = await employeeInfo(record);
  const snapshot = record.data.probationEvaluation?.employeeInfo || {};
  res.json(Object.fromEntries(Object.entries(info).map(([key, value]) => [
    key, snapshot[key] === "" || snapshot[key] == null ? value : snapshot[key],
  ])));
}
async function internalRecord(req: Request, roles: string[]) {
  const r = req as AuthRequest;
  if (!roles.includes(r.user.role))
    throw fail("Không có quyền xử lý bước thử việc này.", 403);
  const record = await getRecord(String(req.params.id));
  if (record.module !== "onboarding") throw fail("Không tìm thấy kế hoạch.", 404);
  check(r, "onboarding", "edit", record);
  if (r.user.role === "DEPT_MANAGER" && !ownsOnboardingEvaluation(record, r.user))
    throw fail("Ứng viên không thuộc phạm vi đánh giá của bạn.", 403);
  return record;
}
async function audit(
  conn: PoolConnection,
  req: Request,
  id: string,
  action: string,
  details: object = {},
) {
  await conn.execute(
    "INSERT INTO audit_logs (record_id,actor_id,action,details) VALUES (?,?,?,?)",
    [id, (req as AuthRequest).user.id, action, JSON.stringify(details)],
  );
}
async function notify(conn: PoolConnection, record: RecordItem, title: string) {
  const [users] = await conn.execute<any[]>(
    "SELECT id FROM users WHERE active=TRUE AND (role='HR' OR (role='DEPT_MANAGER' AND department=?))",
    [record.data.department],
  );
  for (const user of users)
    await conn.execute(
      "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,'onboarding')",
      [user.id, `${record.code}: ${title}`, record.id],
    );
}
async function save(
  conn: PoolConnection,
  record: RecordItem,
  data: Record<string, any>,
  status = record.status,
) {
  await conn.execute(
    "UPDATE onboarding SET data=?,status=?,version=version+1 WHERE id=?",
    [JSON.stringify(data), status, record.id],
  );
}
export async function deleteProbationEvaluation(req: Request, res: Response) {
  const initial = await internalRecord(req, ["HR", "ADMIN"]);
  const body = z.object({ version }).strict().parse(req.body);
  await transaction(async conn => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    if (record.version !== body.version) throw fail("Đánh giá đã thay đổi. Vui lòng tải lại.", 409);
    assertProbationOpen(record);
    const data = { ...record.data };
    const removed = {
      draft: data.probationEvaluationDraft || null,
      evaluation: data.probationEvaluation || null,
      hrAssessment: data.probationHrAssessment || null,
      hrDraft: data.probationHrAssessmentDraft || null,
    };
    if (!removed.draft && !removed.evaluation && !removed.hrAssessment && !removed.hrDraft)
      throw fail("Chưa có đánh giá để xóa.", 409);
    delete data.probationEvaluationDraft;
    delete data.probationEvaluation;
    delete data.probationHrAssessment;
    delete data.probationHrAssessmentDraft;
    await save(conn, record, data);
    await audit(conn, req, record.id, "delete_probation_evaluation", removed);
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
export async function requestProbationReport(req: Request, res: Response) {
  const initial = await internalRecord(req, ["HR", "ADMIN"]);
  const body = z.object({ version }).strict().parse(req.body);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    if (record.version !== body.version)
      throw fail("Kế hoạch đã thay đổi. Vui lòng tải lại.", 409);
    if (record.status !== "Đang hội nhập" || record.data.probationDecision)
      throw fail("Chỉ gửi yêu cầu khi đang hội nhập và chưa có quyết định.");
    if (record.data.probationEvaluation)
      throw fail("Đánh giá đã gửi HR; báo cáo đợt này đã khóa.", 409);
    if (record.data.handoverWorkflowVersion !== 1)
      throw fail("Cần chuyển kế hoạch sang quy trình bàn giao trước.");
    const link = createResponseLink("/probation-report");
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    try {
      await sendMail(record, "probation-report", conn, undefined, {
        subject: `VCS Việt Nam – Báo cáo hội nhập ${record.code}`,
        body: `Chào ${record.data.name},\n\nVui lòng báo cáo kết quả công việc, khó khăn và đề xuất trong thời gian hội nhập tại:\n${link.url}\n\nLiên kết có hiệu lực 30 ngày và thay thế liên kết cũ khi HR gửi lại. Không chia sẻ liên kết. Không nhập mật khẩu hoặc thông tin khách hàng nhạy cảm. Báo cáo hỗ trợ quản lý đánh giá, không tự quyết định đạt thử việc.\n\nTrân trọng,\nVCS Việt Nam`,
      });
    } catch (error) {
      await conn.commit();
      throw fail((error as Error).message, 503);
    }
    const [offers] = await conn.execute<any[]>(
      "SELECT * FROM records WHERE id=? AND module='offers'",
      [record.data.acceptedOfferId],
    );
    const data = {
      ...record.data,
      probationDueOn: offers.length
        ? probationCurrentDue(probationDueDate(toRecord(offers[0]).data), record.data)
        : "",
      probationWorkflowVersion: 1,
      probationReports: record.data.probationReports || [],
      probationReportTokenHash: link.tokenHash,
      probationReportSentAt: new Date().toISOString(),
      probationReportExpiresAt: expiresAt,
    };
    await save(conn, record, data);
    await audit(conn, req, record.id, "request_probation_report", { expiresAt });
    await conn.commit();
    res.json(projectRecord(await getRecord(record.id)));
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
export async function previewProbationReport(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const token = responseTokenSchema.parse(req.body.token);
  const initial = await findProbationRequest(token);
  const current = await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    validateProbationToken(record, token);
    return record;
  });
  res.json(publicProbation(current.data, current.code));
}
export async function submitProbationReport(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const isPublic = req.path.startsWith("/public/");
  const body = isPublic
    ? z
        .object({
          token: responseTokenSchema,
          reportCount: z.number().int().min(0),
          data: probationReportSchema,
          consent: z.literal(true),
        })
        .strict()
        .parse(req.body)
    : z
        .object({ version, data: probationReportSchema, consent: z.literal(true) })
        .strict()
        .parse(req.body);
  const token = "token" in body ? body.token : undefined;
  const initial = token
    ? await findProbationRequest(token)
    : await internalRecord(req, ["HR", "ADMIN"]);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    if (token) validateProbationToken(record, token);
    else check(req as AuthRequest, "onboarding", "edit", record);
    assertProbationOpen(record);
    if ("version" in body && record.version !== body.version)
      throw fail("Kế hoạch đã thay đổi.", 409);
    if (record.data.probationEvaluation)
      throw fail("Đánh giá đã gửi HR; báo cáo đợt này đã khóa.", 409);
    const reports = record.data.probationReports || [];
    if ("reportCount" in body && body.reportCount !== reports.length)
      throw fail("Báo cáo đã thay đổi. Vui lòng tải lại.", 409);
    if (reports.length >= 30)
      throw fail("Đã đạt giới hạn 30 báo cáo; vui lòng liên hệ HR.");
    const report = {
      ...body.data,
      id: randomUUID(),
      at: new Date().toISOString(),
      source: token ? "employee-link" : "hr-assisted",
      ...(token ? {} : { recordedBy: (req as AuthRequest).user.name }),
    };
    await save(conn, record, { ...record.data, probationReports: [...reports, report] });
    if (!token) await audit(conn, req, record.id, "submit_probation_report");
    await notify(conn, record, "Có báo cáo hội nhập mới");
  });
  const updated = await getRecord(initial.id);
  res
    .status(201)
    .json(token ? publicProbation(updated.data, updated.code) : projectRecord(updated));
}
export async function saveProbationDraft(req: Request, res: Response) {
  const initial = await internalRecord(req, ["DEPT_MANAGER", "ADMIN"]);
  const body = z
    .object({ version, data: probationTemplateDraftSchema })
    .strict()
    .parse(req.body);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    if (record.status !== "Đang hội nhập" || record.data.probationDecision)
      throw fail("Kế hoạch đã kết thúc hoặc đã có quyết định thử việc.", 409);
    if (record.version !== body.version) throw fail("Kế hoạch đã thay đổi.", 409);
    if (record.data.probationEvaluation)
      throw fail("Đánh giá đã gửi HR, không thể sửa.", 409);
    await save(conn, record, {
      ...record.data,
      probationEvaluationDraft: {
        ...body.data,
        employeeInfo: await employeeInfo(record, conn),
        by: (req as AuthRequest).user.name,
        at: new Date().toISOString(),
      },
    });
    await audit(conn, req, record.id, "draft_probation_evaluation");
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
export async function evaluateProbation(req: Request, res: Response) {
  const initial = await internalRecord(req, ["DEPT_MANAGER", "ADMIN"]);
  const body = z
    .object({
      version,
      data: z.union([probationTemplateEvaluationSchema, probationEvaluationSchema]),
    })
    .strict()
    .parse(req.body);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    assertProbationOpen(record);
    if (record.version !== body.version) throw fail("Kế hoạch đã thay đổi.", 409);
    if (record.data.probationEvaluation)
      throw fail("Đánh giá đã gửi HR, không thể sửa.", 409);
    // The full onboarding sheet can be sent for HR review before onboarding is
    // complete. The legacy end-of-probation form keeps its original prerequisites.
    if (!("formVersion" in body.data)) {
      await assertProbationReady(conn, record);
      const [offers] = await conn.execute<any[]>(
        "SELECT * FROM records WHERE id=? AND module='offers'",
        [record.data.acceptedOfferId],
      );
      if (!offers.length) throw fail("Không tìm thấy offer.", 404);
      const due = probationCurrentDue(probationDueDate(toRecord(offers[0]).data), record.data);
      if (!due || due > vietnamToday())
        throw fail("Chưa đến ngày kết thúc thử việc theo offer; chưa thể đánh giá cuối kỳ.");
      if (!record.data.probationReports?.length)
        throw fail("Cần ít nhất một báo cáo từ nhân viên hoặc HR ghi nhận hỗ trợ.");
      if (record.data.probationReports.length <= (record.data.probationExtensions?.at(-1)?.reportCount ?? 0))
        throw fail("Cần báo cáo mới trong đợt gia hạn trước khi đánh giá lại.");
    }
    const evaluation = {
      ...body.data,
      ...("formVersion" in body.data
        ? { employeeInfo: await employeeInfo(record, conn) }
        : {}),
      total:
        "formVersion" in body.data
          ? probationTemplateTotal(body.data)
          : body.data.score0 + body.data.score1 + body.data.score2 + body.data.score3,
      by: (req as AuthRequest).user.name,
      at: new Date().toISOString(),
      reportCount: record.data.probationReports?.length ?? 0,
      version: record.version + 1,
    };
    const data = { ...record.data, probationEvaluation: evaluation };
    delete data.probationEvaluationDraft;
    await save(conn, record, data);
    await audit(conn, req, record.id, "evaluate_probation", {
      evaluation,
    });
    await notify(conn, record, "Phòng ban đã đánh giá cuối thử việc");
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
async function writeProbationHrAssessment(
  conn: PoolConnection, req: Request, record: RecordItem,
  input: z.infer<typeof probationTemplateHrSchema> | z.infer<typeof probationHrAssessmentSchema>,
) {
  const assessment = {
    ...input,
    by: (req as AuthRequest).user.name,
    at: new Date().toISOString(),
    ...("formVersion" in input ? {} : { total: input.score0 + input.score1 + input.score2 + input.score3 }),
    reportCount: record.data.probationReports?.length ?? 0,
    departmentEvaluatedAt: record.data.probationEvaluation.at,
    departmentEvaluationVersion: record.data.probationEvaluation.version ?? 0,
  };
  const data: Record<string, any> = { ...record.data, probationHrAssessment: assessment };
  delete data.probationHrAssessmentDraft;
  await save(conn, record, data);
  await audit(conn, req, record.id, "assess_probation_hr", { assessment });
}

export async function saveProbationHr(req: Request, res: Response) {
  return assessProbationHr(req, res);
}

export async function saveProbationHrDraft(req: Request, _res: Response) {
  await internalRecord(req, ["HR", "ADMIN"]);
  throw fail("Chỉ Trưởng phòng được lưu nháp phiếu đánh giá. HR cần lưu kết luận hoàn chỉnh.", 409);
}

export async function assessProbationHr(req: Request, res: Response) {
  const initial = await internalRecord(req, ["HR", "ADMIN"]);
  const body = z
    .object({
      version,
      data: z.union([probationTemplateHrSchema, probationHrAssessmentSchema]),
    })
    .strict()
    .parse(req.body);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    assertProbationOpen(record);
    if (record.version !== body.version) throw fail("Kế hoạch đã thay đổi.", 409);
    if (!probationEvaluationCurrent(record.data) || !record.data.probationEvaluation.at)
      throw fail("Cần Trưởng phòng gửi phiếu đánh giá còn hiệu lực trước khi HR kết luận.");
    // HR can review a submitted full onboarding sheet before probation ends;
    // completing the probation decision still checks readiness and the due date.
    if (record.data.probationEvaluation.formVersion !== 2) {
      const [offers] = await conn.execute<any[]>(
        "SELECT * FROM records WHERE id=? AND module='offers'",
        [record.data.acceptedOfferId],
      );
      if (!offers.length) throw fail("Không tìm thấy offer.", 404);
      const due = probationCurrentDue(probationDueDate(toRecord(offers[0]).data), record.data);
      if (!due || due > vietnamToday())
        throw fail("Chưa đến ngày kết thúc thử việc theo offer.");
    }
    await writeProbationHrAssessment(conn, req, record, body.data);
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
export async function decideProbation(req: Request, res: Response) {
  const initial = await internalRecord(req, ["HR", "ADMIN"]);
  const body = z
    .object({
      version,
      data: z.union([probationExtensionDecisionSchema, probationDecisionSchema]),
    })
    .strict()
    .parse(req.body);
  await transaction(async (conn) => {
    const record = await lockOnboarding(conn, initial);
    check(req as AuthRequest, "onboarding", "edit", record);
    assertProbationOpen(record);
    if (record.version !== body.version) throw fail("Kế hoạch đã thay đổi.", 409);
    await assertProbationReady(conn, record);
    const [offers] = await conn.execute<any[]>(
      "SELECT * FROM records WHERE id=? AND module='offers'",
      [record.data.acceptedOfferId],
    );
    if (!offers.length) throw fail("Không tìm thấy offer.", 404);
    const due = probationCurrentDue(
      probationDueDate(toRecord(offers[0]).data),
      record.data,
    );
    if (!due || due > vietnamToday())
      throw fail("Chưa đến ngày kết thúc thử việc theo offer.");
    if (!probationEvaluationCurrent(record.data))
      throw fail("Cần đánh giá phòng ban còn hiệu lực; báo cáo mới cần đánh giá lại.");
    if (!probationHrAssessmentCurrent(record.data))
      throw fail(
        "Cần đánh giá HR còn hiệu lực trước quyết định mới; báo cáo mới hoặc phòng ban đánh giá lại cần HR đánh giá lại.",
      );
    if (
      body.data.outcome !==
      (
        { pass: "official", fail: "terminated", extend: "extended" } as Record<
          string,
          string
        >
      )[record.data.probationEvaluation.recommendation]
    )
      throw fail(
        "Quyết định phải phù hợp đề xuất phòng ban; cần đánh giá lại nếu thay đổi kết luận.",
      );
    if (body.data.effectiveDate < vietnamToday() || body.data.effectiveDate < due)
      throw fail("Ngày hiệu lực không được trước hôm nay hoặc ngày kết thúc thử việc.");
    const [others] = await conn.execute<any[]>(
      "SELECT id FROM records WHERE module='onboarding' AND id<>? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? AND JSON_EXTRACT(data,'$.probationDecision') IS NOT NULL",
      [record.id, record.data.candidateId],
    );
    if (others.length)
      throw fail("Ứng viên đã có quyết định thử việc ở kế hoạch khác.", 409);
    const decision = {
      ...body.data,
      by: (req as AuthRequest).user.name,
      at: new Date().toISOString(),
    };
    if (body.data.outcome === "extended") {
      const extension = {
        ...decision,
        extensionEnd: body.data.extensionEnd,
        previousDue: due,
        evaluation: record.data.probationEvaluation,
        hrAssessment: record.data.probationHrAssessment,
        reportCount: record.data.probationReports?.length ?? 0,
      };
      const data = {
        ...record.data,
        probationDueOn: body.data.extensionEnd,
        probationExtensions: [...(record.data.probationExtensions || []), extension],
      };
      delete data.probationEvaluation;
      delete data.probationHrAssessment;
      delete data.probationHrAssessmentDraft;
      await save(conn, record, data);
      await setCandidateStatus(conn, record.data.candidateId, candidateStatuses.extended);
      await audit(conn, req, record.id, "extend_probation", { extension });
      await notify(conn, record, "Đã ghi nhận gia hạn thời gian hội nhập");
      return;
    }
    const data = { ...record.data, probationDecision: decision };
    await save(
      conn,
      record,
      data,
      body.data.outcome === "official" ? "Kết thúc hội nhập" : "Chấm dứt hội nhập",
    );
    await setCandidateStatus(
      conn,
      record.data.candidateId,
      body.data.outcome === "official"
        ? candidateStatuses.official
        : candidateStatuses.terminated,
    );
    await audit(conn, req, record.id, "decide_probation", {
      outcome: body.data.outcome,
      effectiveDate: body.data.effectiveDate,
      reason: body.data.reason,
    });
    await notify(
      conn,
      record,
      body.data.outcome === "official"
        ? "Đã quyết định chuyển nhân viên chính thức"
        : "Đã quyết định chấm dứt sau thử việc",
    );
  });
  res.json(projectRecord(await getRecord(initial.id)));
}
