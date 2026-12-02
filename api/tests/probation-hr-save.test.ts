import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { saveProbationHr } from "../modules/probation/probation.controller.js";
import { probationHrAssessmentCurrent } from "../shared/domain.js";

const answers = {
  formVersion: 2, workAgreement: "agree", workReason: "", competencyAgreement: "agree", competencyReason: "",
  comments: "Nhận xét HR đã nhập", recommendation: "pass",
};

test("HR saves a submitted evaluation's conclusion independently of dossier and handover readiness", async t => {
  let stored: any = {
    id: "plan", code: "HN-SINGLE", module: "onboarding", status: "Đang hội nhập", version: 3,
    data: {
      candidateId: "candidate", acceptedOfferId: "offer", department: "IT",
      probationWorkflowVersion: 1, handoverWorkflowVersion: 1, task0: true, task2: true, task3: true,
      handovers: { equipment: { status: "received" }, account: { status: "received" } },
      probationReports: [{}],
      probationEvaluation: { recommendation: "pass", by: "Manager", at: "2020-01-01", version: 2, reportCount: 1 },
    },
  };
  const offer: any = { id: "offer", module: "offers", status: "Được chấp nhận", data: {
    candidateId: "candidate", offerSentAt: "sent", offerResponse: { answer: "accepted" }, probationMonths: 0, startDate: "2020-01-01",
  } };
  const file: any = { id: "file", module: "employeeFiles", data: {
    acceptedOfferId: "offer", documentWorkflowVersion: 1, documentChecklistVersion: 2,
    employeeDocuments: {},
  } };
  let writes = 0, dossierReads = 0, failDatabase = false;
  const audits: string[] = [];
  const connection = {
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    execute: async (sql: string, values: any[]) => {
      if (sql.includes("module='offers'")) return [[offer], []];
      if (sql.includes("module='employeeFiles'")) {
        dossierReads++;
        return [[file], []];
      }
      if (sql.includes("FOR UPDATE")) return [[structuredClone(stored)], []];
      if (sql.startsWith("UPDATE onboarding")) {
        if (failDatabase) throw new Error("Database unavailable");
        writes++;
        stored = { ...stored, data: JSON.parse(values[0]), status: values[1], version: stored.version + 1 };
        return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT INTO audit_logs")) { audits.push(values[2]); return [{ affectedRows: 1 }, []]; }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  t.mock.method(pool, "execute", (async () => [[structuredClone(stored)], []]) as any);
  t.mock.method(pool, "getConnection", (async () => connection) as any);
  const req: any = {
    params: { id: "plan" }, user: { id: 1, role: "HR", name: "HR tester", department: "IT" },
    permissions: { onboarding: { view: true, edit: true } },
  };
  let response: any;
  const res: any = { json: (data: any) => { response = data; } };
  const save = (data = answers) => { req.body = { version: stored.version, data }; return saveProbationHr(req, res); };
  for (const role of ["DEPT_MANAGER", "DIRECTOR", "INTERVIEWER"]) {
    req.user.role = role; await assert.rejects(save(), { status: 403 });
  }
  req.user.role = "HR";
  req.permissions.onboarding.edit = false;
  await assert.rejects(save(), { status: 403 });
  req.permissions.onboarding.edit = true;
  req.body = { version: 1, data: answers };
  await assert.rejects(saveProbationHr(req, res), { status: 409 });
  req.body = { version: stored.version, data: { ...answers, by: "Forged" } };
  await assert.rejects(saveProbationHr(req, res));
  assert.equal(writes, 0);

  const department = structuredClone(stored.data.probationEvaluation);
  delete stored.data.probationEvaluation;
  await assert.rejects(save(), /Trưởng phòng/);
  assert.equal(stored.data.probationHrAssessment, undefined);
  assert.equal(stored.data.probationHrAssessmentDraft, undefined);
  stored.data.probationEvaluation = department;
  await assert.rejects(save({ ...answers, comments: "" }));
  offer.data.startDate = "2099-01-01";
  await assert.rejects(save(), /ngày kết thúc/);
  offer.data.startDate = "2020-01-01";
  assert.equal(writes, 0, "incomplete HR conclusions must not turn into drafts");
  stored.data.task0 = false;
  stored.data.handovers = {};
  stored.data.probationHrAssessmentDraft = { ...answers, comments: "Legacy HR note" };

  const beforeFailure = structuredClone(stored);
  failDatabase = true;
  await assert.rejects(save(), /Database unavailable/);
  assert.deepEqual(stored, beforeFailure, "a database failure must not be disguised as a successful draft save");
  failDatabase = false;
  await save();
  assert.equal(response.data.probationHrAssessmentDraft, undefined);
  assert.equal(probationHrAssessmentCurrent(response.data), true);
  assert.equal(response.data.probationHrAssessment.by, "HR tester");
  assert.deepEqual(stored.data.probationEvaluation, department);
  assert.equal(stored.data.probationDecision, undefined);
  assert.equal(stored.status, "Đang hội nhập");
  assert.equal(stored.data.task0, false, "saving HR comments must not complete onboarding tasks");
  assert.deepEqual(stored.data.handovers, {}, "saving HR comments must not invent handover receipts");
  assert.deepEqual(file.data.employeeDocuments, {}, "missing documents must stay missing");
  assert.equal(dossierReads, 0, "HR conclusion does not revalidate employee-file uploads");
  assert.equal(audits.includes("draft_probation_hr_assessment"), false);
  assert.ok(audits.includes("assess_probation_hr"));
  stored.status = "Kết thúc hội nhập";
  await assert.rejects(save(), { status: 409 });
});
