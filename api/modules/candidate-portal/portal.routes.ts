import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { assertOnboardingEligible } from "../offers/offer.service.js";
import { deriveEmployeeDocuments, isAcceptedOffer } from "../../shared/domain.js";
import { Router } from "express";
import { z } from "zod";
import { auth, type AuthRequest } from "../../middleware/auth.js";
import { publicLimit } from "../../middleware/rate-limits.js";
import { query, toRecord } from "../../database/mysql.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { transaction } from "../records/transaction.js";
import {
  createResponseLink,
  hashResponseToken,
  responseTokenSchema,
} from "../responses/response-token.js";
import { sendMail } from "../mail/mail.service.js";
import { fail } from "../../utils/http-error.js";
import { projectRecord } from "../../shared/policies/record-data.js";
import { candidatePortalProjection } from "../../shared/policies/candidate-portal.js";
import { lockEmployeeFile } from "../employee-documents/employee-documents.service.js";
import {
  questionnaireAnswers,
  questionnaireProjection,
  validateQuestionnaire,
} from "./questionnaire.policy.js";
export const router = Router();
router.post("/offers/:id/employee-questionnaire-link", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role)) throw fail("Chỉ HR được tạo link hồ sơ nhân viên.", 403);
  const initial = await getRecord(String(req.params.id));
  if (initial.module !== "offers") throw fail("Không tìm thấy offer.", 404);
  check(r, "offers", "view", initial);
  check(r, "employeeFiles", "create");
  const { version } = z.object({ version: z.number().int().positive() }).parse(req.body);
  const link = createResponseLink("/employee-questionnaire");
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  await transaction(async conn => {
    await conn.execute("SELECT id FROM candidates WHERE id=? FOR UPDATE", [initial.data.candidateId]);
    const [rows] = await conn.execute<any[]>("SELECT * FROM offers WHERE id=? FOR UPDATE", [initial.id]);
    if (!rows.length) throw fail("Không tìm thấy offer.", 404);
    const offer = toRecord(rows[0]);
    if (offer.version !== version) throw fail("Offer đã thay đổi. Vui lòng tải lại.", 409);
    if (!isAcceptedOffer(offer)) throw fail("Ứng viên cần đồng ý nhận việc trước khi tạo link.", 409);
    const [existing] = await conn.execute<any[]>("SELECT id FROM employee_files WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1", [offer.data.candidateId]);
    if (existing.length) throw fail("Ứng viên đã có hồ sơ nhân viên. Vui lòng mở hồ sơ hiện có.", 409);
    await conn.execute("UPDATE offers SET data=JSON_SET(data,'$.employeeQuestionnaireTokenHash',?,'$.employeeQuestionnaireExpiresAt',?,'$.employeeQuestionnaireActorId',?),version=version+1 WHERE id=?", [link.tokenHash, expiresAt, r.user.id, offer.id]);
    await conn.execute("INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)", [offer.id,r.user.id,"create_employee_questionnaire_link",JSON.stringify({expiresAt})]);
  });
  res.setHeader("Cache-Control", "no-store");
  res.json({url:link.url, expiresAt, record:projectRecord(await getRecord(initial.id))});
});

router.post(
  "/records/employeeFiles/:id/questionnaire-link",
  auth,
  rateLimit({ windowMs: 60000, limit: 10 }),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const r = req as AuthRequest;
    if (!["HR", "ADMIN"].includes(r.user.role))
      throw fail("Chỉ HR được tạo liên kết.", 403);
    const { version } = z
      .object({ version: z.number().int().positive() })
      .strict()
      .parse(req.body);
    const initial = await getRecord(String(req.params.id));
    if (initial.module !== "employeeFiles") throw fail("Không tìm thấy hồ sơ.", 404);
    check(r, "employeeFiles", "edit", initial);
    const link = createResponseLink("/employee-questionnaire");
    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
    await transaction(async (conn) => {
      const record = await lockEmployeeFile(conn, initial);
      check(r, "employeeFiles", "edit", record);
      if (record.version !== version)
        throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
      await conn.execute(
        "UPDATE employee_files SET data=JSON_SET(data,'$.questionnaireTokenHash',?,'$.questionnaireExpiresAt',?,'$.questionnaireActorId',?),version=version+1 WHERE id=?",
        [link.tokenHash, expiresAt, r.user.id, record.id],
      );
      await conn.execute(
        "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
        [
          record.id,
          r.user.id,
          "create_questionnaire_link",
          JSON.stringify({ expiresAt }),
        ],
      );
    });
    res.json({
      url: link.url,
      expiresAt,
      record: projectRecord(await getRecord(initial.id)),
    });
  },
);

for (const submit of [false, true])
  router.post(
    `/public/employee-questionnaire/${submit ? "submit" : "preview"}`,
    publicLimit,
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const body = (
        submit
          ? z
              .object({
                token: responseTokenSchema,
                version: z.number().int().positive(),
                answers: questionnaireAnswers,
              })
              .strict()
          : z.object({ token: responseTokenSchema }).strict()
      ).parse(req.body);
      const rows = await query<any[]>(
        "SELECT * FROM records WHERE module='employeeFiles' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.questionnaireTokenHash'))=?",
        [hashResponseToken(body.token)],
      );
      if (rows.length !== 1) {
        const offers = await query<any[]>("SELECT * FROM offers WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.employeeQuestionnaireTokenHash'))=?", [hashResponseToken(body.token)]);
        if (offers.length !== 1) throw fail("Liên kết không hợp lệ hoặc đã được thay thế.", 410);
        const initial = toRecord(offers[0]);
        const result = await transaction(async conn => {
          const [candidates] = await conn.execute<any[]>("SELECT * FROM candidates WHERE id=? FOR UPDATE", [initial.data.candidateId]);
          const [current] = await conn.execute<any[]>("SELECT * FROM offers WHERE id=? FOR UPDATE", [initial.id]);
          if (!candidates.length || !current.length) throw fail("Liên kết không còn hiệu lực.", 410);
          const offer = toRecord(current[0]);
          if (offer.data.employeeQuestionnaireTokenHash !== hashResponseToken(body.token) || !(Date.parse(offer.data.employeeQuestionnaireExpiresAt || "") > Date.now()) || !isAcceptedOffer(offer))
            throw fail("Liên kết đã hết hạn hoặc không còn hiệu lực.", 410);
          const candidate = toRecord(candidates[0]);
          if (!submit) return {version:offer.version, answers:{birthName:candidate.data.name || "", personalEmail:candidate.data.email || "", personalPhone:candidate.data.phone || ""}};
          if (!("version" in body) || body.version !== offer.version) throw fail("Thông tin đã thay đổi. Vui lòng tải lại form.", 409);
          await assertOnboardingEligible(candidate.id, conn, offer.id);
          const [existing] = await conn.execute<any[]>("SELECT id FROM employee_files WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1", [candidate.id]);
          if (existing.length) throw fail("Ứng viên đã có hồ sơ nhân viên.", 409);
          const answers = questionnaireAnswers.parse(req.body.answers);
          const id = randomUUID();
          const code = `NV-${new Date().getFullYear()}-${id.slice(0,6).toUpperCase()}`;
          const data = deriveEmployeeDocuments({...answers, candidateId:candidate.id, candidateCode:candidate.code, name:candidate.data.name, department:candidate.data.department, position:candidate.data.position, acceptedOfferId:offer.id, documentWorkflowVersion:1, documentChecklistVersion:2, employeeDocuments:{}, questionnaireSubmittedAt:new Date().toISOString()});
          await conn.execute("INSERT INTO employee_files(id,code,module,data,status,created_by) VALUES(?,?,'employeeFiles',?,'Chưa đủ hồ sơ',?)", [id,code,JSON.stringify(data),offer.data.employeeQuestionnaireActorId]);
          await conn.execute("UPDATE offers SET data=JSON_REMOVE(data,'$.employeeQuestionnaireTokenHash','$.employeeQuestionnaireExpiresAt','$.employeeQuestionnaireActorId'),version=version+1 WHERE id=?", [offer.id]);
          await conn.execute("INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)", [id,offer.data.employeeQuestionnaireActorId,"submit_questionnaire",JSON.stringify({source:"offer_questionnaire",offerId:offer.id})]);
          return {message:"Đã gửi thông tin và tạo hồ sơ nhân viên thành công."};
        });
        return res.json(result);
      }
      const result = await transaction(async (conn) => {
        const record = await lockEmployeeFile(conn, toRecord(rows[0]));
        validateQuestionnaire(record, body.token);
        if (!submit) return questionnaireProjection(record);
        if (!("version" in body) || record.version !== body.version)
          throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại trang trước khi gửi.", 409);
        const answers = questionnaireAnswers.parse(req.body.answers);
        const data = { ...record.data, ...answers };
        for (const key of Object.keys(answers))
          if (answers[key] === null) delete data[key];
        delete data.questionnaireTokenHash;
        delete data.questionnaireExpiresAt;
        delete data.questionnaireActorId;
        await conn.execute("UPDATE employee_files SET data=?,version=version+1 WHERE id=?", [
          JSON.stringify(data),
          record.id,
        ]);
        await conn.execute(
          "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
          [
            record.id,
            record.data.questionnaireActorId,
            "submit_questionnaire",
            JSON.stringify({ source: "public_questionnaire", actorRole: "link_issuer" }),
          ],
        );
        return {
          message: "Đã gửi thông tin thành công. HR sẽ tiếp nhận và tải tài liệu hồ sơ.",
        };
      });
      res.json(result);
    },
  );
router.post(
  "/candidates/:id/portal-invitation",
  auth,
  rateLimit({ windowMs: 60000, limit: 5 }),
  async (req, res) => {
    const r = req as AuthRequest;
    if (!["HR", "ADMIN"].includes(r.user.role))
      throw fail("Only HR may invite candidates.", 403);
    const body = z
      .object({ version: z.number().int().positive(), confirmed: z.literal(true) })
      .strict()
      .parse(req.body);
    const initial = await getRecord(String(req.params.id));
    if (initial.module !== "candidates") throw fail("Candidate not found", 404);
    check(r, "candidates", "edit", initial);
    const link = createResponseLink("/candidate-portal");
    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
    await transaction(async (conn) => {
      const [rows] = await conn.execute<any[]>(
        "SELECT * FROM candidates WHERE id=? FOR UPDATE",
        [initial.id],
      );
      if (!rows.length) throw fail("Candidate not found", 404);
      const record = toRecord(rows[0]);
      check(r, "candidates", "edit", record);
      if (record.version !== body.version) throw fail("Reload changed candidate.", 409);
      // SMTP failure rolls back token changes. Never return the private link to the browser.
      try {
        await sendMail(record, "candidate-portal", conn, undefined, {
          subject: "VCS Talent - Candidate portal",
          body: `Hello ${record.data.name},\n\nView your application: ${link.url}\nThis private link expires in 7 days. Do not forward it. New invitations revoke the old link.\nVCS Talent`,
        });
      } catch (error) {
        throw fail((error as Error).message, 503);
      }
      await conn.execute(
        "UPDATE candidates SET data=JSON_SET(data,'$.portalTokenHash',?,'$.portalExpiresAt',?),version=version+1 WHERE id=?",
        [link.tokenHash, expiresAt, record.id],
      );
      await conn.execute(
        "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
        [record.id, r.user.id, "invite_candidate_portal", JSON.stringify({ expiresAt })],
      );
    });
    res.json({
      message: "Invitation sent",
      record: projectRecord(await getRecord(initial.id)),
    });
  },
);
router.post("/candidates/:id/portal-revoke", auth, async (req, res) => {
  const r = req as AuthRequest;
  if (!["HR", "ADMIN"].includes(r.user.role))
    throw fail("Only HR may revoke access.", 403);
  const body = z
    .object({ version: z.number().int().positive(), confirmed: z.literal(true) })
    .strict()
    .parse(req.body);
  const initial = await getRecord(String(req.params.id));
  if (initial.module !== "candidates") throw fail("Candidate not found", 404);
  check(r, "candidates", "edit", initial);
  await transaction(async (conn) => {
    const [rows] = await conn.execute<any[]>(
      "SELECT * FROM candidates WHERE id=? FOR UPDATE",
      [initial.id],
    );
    if (!rows.length) throw fail("Candidate not found", 404);
    const current = toRecord(rows[0]);
    check(r, "candidates", "edit", current);
    if (current.version !== body.version) throw fail("Reload changed candidate.", 409);
    await conn.execute(
      "UPDATE candidates SET data=JSON_REMOVE(data,'$.portalTokenHash','$.portalExpiresAt'),version=version+1 WHERE id=?",
      [initial.id],
    );
    await conn.execute(
      "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
      [initial.id, r.user.id, "revoke_candidate_portal", "{}"],
    );
  });
  res.json({ record: projectRecord(await getRecord(initial.id)) });
});
router.post("/public/candidate-portal", publicLimit, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const { token } = z.object({ token: responseTokenSchema }).strict().parse(req.body);
  const rows = await query<any[]>(
    "SELECT * FROM records WHERE module='candidates' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.portalTokenHash'))=?",
    [hashResponseToken(token)],
  );
  if (rows.length !== 1) throw fail("Invalid or expired link", 404);
  const candidate = toRecord(rows[0]);
  if (
    !candidate.data.portalExpiresAt ||
    !Number.isFinite(Date.parse(candidate.data.portalExpiresAt)) ||
    Date.parse(candidate.data.portalExpiresAt) <= Date.now()
  )
    throw fail("Invalid or expired link", 410);
  const related = await query<any[]>(
    "SELECT * FROM records WHERE module IN ('interviews','offers','onboarding') AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?",
    [candidate.id],
  );
  res.json(candidatePortalProjection(candidate, related.map(toRecord)));
});
