import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  probationTemplateEvaluationSchema,
  probationTemplateDraftSchema,
  probationTemplateHrSchema,
  probationTemplateTotal,
  probationTemplateCriteria,
  probationNarrativeFields,
  probationExtensionDecisionSchema,
  probationEvaluationCurrent,
  probationHrAssessmentCurrent,
  employeeDocumentSlots,
  projectRecord,
  publicProbation,
} from "../shared/domain.js";
import { pool } from "../database/mysql.js";
import {
  evaluateProbation,
  saveProbationDraft,
  assessProbationHr,
  decideProbation,
  probationEmployeeInfo,
} from "../modules/probation/probation.controller.js";

const evaluation = () => ({
  formVersion: 2,
  ratings: [8, 9, 7, 8, 10].map((score, i) => ({
    score,
    completion: i === 4 ? "yes" : "good",
  })),
  ...Object.fromEntries(
    probationNarrativeFields.map(([key]) => [key, `Nội dung ${key}`]),
  ),
  overallRating: "Tốt",
  recommendation: "extend",
});
const hr = () => ({
  formVersion: 2,
  workAgreement: "disagree",
  workReason: "Cần bổ sung kết quả",
  competencyAgreement: "agree",
  competencyReason: "",
  comments: "Cần thêm thời gian đánh giá",
  recommendation: "extend",
});

test("submitted full onboarding sheets do not require a self-report, and still bind HR to the exact saved version", () => {
  const data: any = { probationEvaluation: { formVersion: 2, at: "sent", version: 3, reportCount: 0 } };
  assert.equal(probationEvaluationCurrent(data), true);
  data.probationReports = [];
  data.probationExtensions = [{ reportCount: 0 }];
  assert.equal(probationEvaluationCurrent(data), true);
  data.probationHrAssessment = { reportCount: 0, departmentEvaluatedAt: "sent", departmentEvaluationVersion: 3 };
  assert.equal(probationHrAssessmentCurrent(data), true);
  data.probationEvaluation.version = 4;
  assert.equal(probationHrAssessmentCurrent(data), false);
  data.probationEvaluation.version = 3;
  data.probationReports.push({ results: "New report" });
  assert.equal(probationEvaluationCurrent(data), false);
  assert.equal(probationHrAssessmentCurrent(data), false);
  assert.equal(probationEvaluationCurrent({ probationEvaluation: { formVersion: 2, reportCount: 0 } }), false);
  assert.equal(probationEvaluationCurrent({ probationEvaluation: { at: "sent", reportCount: 0 }, probationReports: [] }), false);
});

test("template uses fixed weights, validates completion choices, scores and HR disagreement reasons", async () => {
  assert.deepEqual(
    probationTemplateCriteria.map((c) => c.weight),
    [1, 3, 2, 2, 2],
  );
  assert.equal(probationTemplateTotal(evaluation()), 8.5);
  assert.equal(probationTemplateEvaluationSchema.safeParse(evaluation()).success, true);
  const withoutScores = { ...evaluation(), ratings: evaluation().ratings.map(({ completion }) => ({ completion })) };
  assert.equal(probationTemplateEvaluationSchema.safeParse(withoutScores).success, true);
  assert.equal(probationTemplateTotal(withoutScores), null);
  assert.equal(
    probationTemplateEvaluationSchema.safeParse({ ...evaluation(), total: 10 }).success,
    false,
  );
  for (const patch of [
    { ratings: evaluation().ratings.slice(1) },
    { ratings: evaluation().ratings.map((r) => ({ ...r, score: 11 })) },
    { ratings: evaluation().ratings.map((r) => ({ ...r, completion: "yes" })) },
    { professionalKnowledge: " " },
    { recommendation: "other" },
    { employeeInfo: { probationSalary: -1 } },
    { employeeInfo: { birthDate: "không phải ngày" } },
    { employeeInfo: { probationStart: "2026-10-10", probationEnd: "2026-10-01" } },
    { employeeInfo: { identityNumber: "không được nhận trường ngoài biểu mẫu" } },
  ])
    assert.equal(
      probationTemplateEvaluationSchema.safeParse({ ...evaluation(), ...patch }).success,
      false,
    );
  assert.equal(probationTemplateHrSchema.safeParse(hr()).success, true);
  assert.equal(
    probationTemplateHrSchema.safeParse({ ...hr(), workReason: " " }).success,
    false,
  );
  assert.equal(
    probationTemplateHrSchema.safeParse({ ...hr(), competencyAgreement: "disagree" })
      .success,
    false,
  );
  assert.equal(
    probationTemplateHrSchema.safeParse({ ...hr(), employeeInfo: {} }).success,
    false,
  );
  assert.equal(
    probationExtensionDecisionSchema.safeParse({
      outcome: "extended",
      reason: "R",
      effectiveDate: "2026-10-25",
      extensionEnd: "2026-10-25",
      confirmed: true,
    }).success,
    false,
  );
  assert.equal(
    probationExtensionDecisionSchema.safeParse({
      outcome: "extended",
      reason: "R",
      effectiveDate: "2026-02-30",
      extensionEnd: "2026-12-01",
      confirmed: true,
    }).success,
    false,
  );
  for (const file of ["probation-template.ts", "probation.ts"])
    assert.equal(
      await readFile(new URL(`../shared/policies/${file}`, import.meta.url), "utf8"),
      await readFile(
        new URL(`../../frontend/src/shared/policies/${file}`, import.meta.url),
        "utf8",
      ),
    );
});

test("versioned template lifecycle calculates on server, archives extensions and requires a new report and end date", async () => {
  let stored: any = {
    id: "plan",
    code: "HN-test",
    module: "onboarding",
    status: "Đang hội nhập",
    version: 1,
    data: {
      candidateId: "candidate",
      acceptedOfferId: "offer",
      department: "IT",
      name: "Employee",
      position: "Engineer",
      probationWorkflowVersion: 1,
      handoverWorkflowVersion: 1,
      handovers: { account: { status: "received" }, equipment: { status: "received" } },
      probationReports: [{ id: "first", results: "Report" }],
      task0: true,
      task1: true,
      task2: true,
      task3: true,
    },
  };
  const offer = {
    id: "offer",
    module: "offers",
    status: "Được chấp nhận",
    data: {
      candidateId: "candidate",
      offerSentAt: "sent",
      offerResponse: { answer: "accepted" },
      probationMonths: 0,
      startDate: "2020-01-01",
      probationSalary: 10000000,
    },
  };
  const dossier: any = {
    id: "dossier",
    data: {
      acceptedOfferId: "offer",
      documentWorkflowVersion: 1,
      documentChecklistVersion: 2,
      employeeDocuments: {},
    },
  };
  for (const slot of employeeDocumentSlots(dossier.data))
    dossier.data.employeeDocuments[slot.index] = { fileId: `file-${slot.index}`, status: "approved" };
  const audits: string[] = [];
  const conn = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("module='candidates'"))
        return [
          [
            {
              id: "candidate",
              data: { birthDate: "2000-01-01", identityNumber: "private" },
            },
          ],
          [],
        ];
      if (sql.includes("module='offers'")) return [[offer], []];
      if (sql.includes("module='employeeFiles'")) return [[dossier], []];
      if (sql.includes("FOR UPDATE")) return [[structuredClone(stored)], []];
      if (sql.startsWith("UPDATE onboarding")) {
        stored = {
          ...stored,
          data: JSON.parse(params[0]),
          status: params[1],
          version: stored.version + 1,
        };
        return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT INTO audit_logs")) {
        audits.push(params[2]);
        return [{}, []];
      }
      if (sql.startsWith("SELECT id FROM")) return [[], []];
      throw new Error(sql);
    },
  };
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.includes("module='candidates'") || sql.includes("module='offers'"))
      return conn.execute(sql, params);
    return [[structuredClone(stored)], []];
  }) as any);
  const getConnection = mock.method(pool, "getConnection", (async () => conn) as any);
  const req: any = {
    user: { id: 1, name: "Reviewer", role: "ADMIN", department: "IT" },
    permissions: { onboarding: { view: true, edit: true } },
    params: { id: "plan" },
  };
  let response: any;
  const res: any = {
    json: (data: any) => {
      response = data;
    },
    setHeader: () => {},
  };
  const evaluate = async (recommendation = "extend", employeeEdits?: object) => {
    req.body = { version: stored.version, data: { ...evaluation(), ...(employeeEdits ? { employeeInfo: employeeEdits } : {}), recommendation } };
    await evaluateProbation(req, res);
  };
  const assess = async (recommendation = "extend") => {
    req.body = { version: stored.version, data: { ...hr(), recommendation } };
    await assessProbationHr(req, res);
  };
  try {
    req.user.role = "HR";
    await assert.rejects(evaluate(), { status: 403 });
    req.user.role = "ADMIN";
    req.body = {
      version: stored.version,
      data: {
        ...evaluation(),
        professionalKnowledge: "",
        employeeInfo: { name: "Tên nhập trên phiếu", manager: "Quản lý nhập trên phiếu" },
        ratings: evaluation().ratings.map((r) => ({ ...r, score: "" })),
      },
    };
    delete stored.data.probationWorkflowVersion;
    req.user.role = "DEPT_MANAGER";
    stored.data.manager = "1";
    await saveProbationDraft(req, res);
    assert.equal(stored.data.probationWorkflowVersion, undefined);
    stored.data.probationWorkflowVersion = 1;
    assert.equal(stored.data.probationEvaluation, undefined);
    assert.equal(stored.data.probationEvaluationDraft.professionalKnowledge, "");
    assert.equal(stored.data.probationEvaluationDraft.employeeInfo.name, "Employee");
    assert.equal(stored.data.probationEvaluationDraft.employeeInfo.manager, "1");
    assert.equal(probationEvaluationCurrent(stored.data), false);
    assert.equal(
      probationTemplateDraftSchema.safeParse({ ...req.body.data, total: 10 }).success,
      false,
    );
    await assert.rejects(evaluateProbation(req, res));
    await evaluate("extend", { name: "Tên nhập trên phiếu", manager: "Quản lý nhập trên phiếu" });
    assert.equal(stored.data.probationEvaluationDraft, undefined);
    const published = structuredClone(stored.data.probationEvaluation);
    await assert.rejects(evaluate(), { status: 409 });
    req.body = { version: stored.version, data: evaluation() };
    await assert.rejects(saveProbationDraft(req, res), { status: 409 });
    assert.deepEqual(stored.data.probationEvaluation, published);
    assert.equal(stored.data.probationEvaluation.total, 8.5);
    assert.equal(stored.data.probationEvaluation.employeeInfo.birthDate, "2000-01-01");
    assert.equal(stored.data.probationEvaluation.employeeInfo.probationSalary, 10000000);
    assert.equal(stored.data.probationEvaluation.employeeInfo.identityNumber, undefined);
    assert.equal(stored.data.probationEvaluation.employeeInfo.name, "Employee");
    assert.equal(stored.data.probationEvaluation.employeeInfo.manager, "1");
    await probationEmployeeInfo(req, res);
    assert.equal(response.birthDate, "2000-01-01");
    req.user.role = "DEPT_MANAGER";
    await assert.rejects(assess(), { status: 403 });
    req.user.role = "ADMIN";
    await assess();
    assert.equal(probationHrAssessmentCurrent(stored.data), true);
    const oldEvaluation = structuredClone(stored.data.probationEvaluation);
    const oldHr = structuredClone(stored.data.probationHrAssessment);
    req.body = {
      version: stored.version,
      data: {
        outcome: "terminated",
        effectiveDate: "2099-01-01",
        reason: "Reason",
        confirmed: true,
      },
    };
    await assert.rejects(decideProbation(req, res), /phù hợp/);
    req.body = {
      version: stored.version - 1,
      data: {
        outcome: "extended",
        effectiveDate: "2099-01-01",
        extensionEnd: "2099-02-01",
        reason: "Reason",
        confirmed: true,
      },
    };
    await assert.rejects(decideProbation(req, res), { status: 409 });
    req.body.version = stored.version;
    await decideProbation(req, res);
    assert.equal(stored.status, "Đang hội nhập");
    assert.equal(stored.data.probationDecision, undefined);
    assert.equal(stored.data.probationEvaluation, undefined);
    assert.deepEqual(stored.data.probationExtensions[0].evaluation, oldEvaluation);
    assert.deepEqual(stored.data.probationExtensions[0].hrAssessment, oldHr);
    assert.equal(stored.data.probationDueOn, "2099-02-01");
    await evaluate("pass");
    await assert.rejects(evaluate("pass"), { status: 409 });
    assert.equal(probationEvaluationCurrent(stored.data), true);
    assert.equal(probationHrAssessmentCurrent(stored.data), false);
    await assess("pass");
    req.body = {
      version: stored.version,
      data: {
        outcome: "official",
        effectiveDate: "2099-02-02",
        reason: "Complete",
        confirmed: true,
      },
    };
    await assert.rejects(decideProbation(req, res), /Chưa đến ngày/);
    // An early review does not authorize a decision before the extension ends.
    stored.data.probationExtensions[0].extensionEnd = "2020-02-01";
    await decideProbation(req, res);
    assert.equal(stored.status, "Kết thúc hội nhập");
    await assert.rejects(evaluate(), /đã có quyết định|kết thúc/);
    assert.ok(audits.includes("extend_probation"));
    assert.equal(projectRecord(stored).data.probationExtensions.length, 1);
    const publicData = publicProbation(stored.data, stored.code) as any;
    assert.equal(publicData.probationExtensions, undefined);
    assert.equal(publicData.employeeInfo, undefined);
    assert.equal(publicData.probationHrAssessment, undefined);
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
  }
});
