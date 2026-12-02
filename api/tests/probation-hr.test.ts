import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pool } from "../database/mysql.js";
import {
  assessProbationHr,
  decideProbation,
  evaluateProbation,
  submitProbationReport,
} from "../modules/probation/probation.controller.js";
import {
  probationHrAssessmentSchema,
  probationHrAssessmentCurrent,
  probationState,
  publicProbation,
  projectRecord,
  employeeDocumentSlots,
} from "../shared/domain.js";

const draft = {
  score0: 4,
  score1: 3,
  score2: 5,
  score3: 4,
  strengths: "Independent HR review",
  improvements: "Follow up",
  recommendation: "fail",
};
const managerDraft = { ...draft, recommendation: "pass" };
test("active shared HR assessment policies and internal projection stay identical", async () => {
  for (const name of ["probation.ts", "record-data.ts"])
    assert.equal(
      await readFile(new URL(`../shared/policies/${name}`, import.meta.url), "utf8"),
      await readFile(
        new URL(`../../frontend/src/shared/policies/${name}`, import.meta.url),
        "utf8",
      ),
    );
});
function readyData(): any {
  return {
    candidateId: "candidate",
    acceptedOfferId: "offer",
    department: "IT",
    probationWorkflowVersion: 1,
    handoverWorkflowVersion: 1,
    task0: true,
    task2: true,
    task3: true,
    handovers: { equipment: { status: "received" }, account: { status: "received" } },
    probationReports: [{ results: "Work" }],
    probationEvaluation: {
      ...managerDraft,
      by: "Manager",
      at: "2026-01-01T00:00:00Z",
      reportCount: 1,
      total: 16,
      version: 2,
    },
  };
}
test("HR schema rejects forged metadata, invalid criteria, blank comments and KPI input", () => {
  assert.equal(probationHrAssessmentSchema.safeParse(draft).success, true);
  for (const extra of [
    { by: "Forged" },
    { at: "fake" },
    { total: 20 },
    { reportCount: 1 },
    { departmentEvaluatedAt: "fake" },
    { departmentEvaluationVersion: 2 },
    { kpis: [] },
    { score0: 1.5 },
    { score1: 6 },
    { strengths: " " },
    { improvements: " " },
    { recommendation: "official" },
  ])
    assert.equal(
      probationHrAssessmentSchema.safeParse({ ...draft, ...extra }).success,
      false,
    );
});
test("HR freshness binds report count, department timestamp and version without altering historical decisions", () => {
  const data = readyData();
  assert.equal(probationHrAssessmentCurrent(data), false);
  data.probationHrAssessment = {
    ...draft,
    reportCount: 1,
    departmentEvaluatedAt: data.probationEvaluation.at,
    departmentEvaluationVersion: 2,
  };
  assert.equal(probationHrAssessmentCurrent(data), true);
  assert.equal(
    probationHrAssessmentCurrent({ ...data, probationReports: [{}, {}] }),
    false,
  );
  for (const change of [{ at: "new-time" }, { version: 3 }])
    assert.equal(
      probationHrAssessmentCurrent({
        ...data,
        probationEvaluation: { ...data.probationEvaluation, ...change },
      }),
      false,
    );
  assert.equal(
    probationHrAssessmentCurrent({ ...data, probationEvaluation: undefined }),
    false,
  );
  assert.equal(
    probationState({
      probationDecision: { outcome: "official", effectiveDate: "2020-01-01" },
    }),
    "Nhân viên chính thức",
  );
  assert.equal((publicProbation(data, "code") as any).probationHrAssessment, undefined);
  assert.deepEqual(
    projectRecord({ module: "onboarding", data } as any).data.probationHrAssessment,
    data.probationHrAssessment,
  );
});
test("mocked probation writers enforce HR roles, prerequisites, concurrency, freshness and server-owned metadata", async () => {
  let stored: any = {
    id: "plan",
    code: "HN-test",
    module: "onboarding",
    status: "Đang hội nhập",
    version: 3,
    data: { ...readyData(), managerId: 1 },
  };
  const offer: any = {
    id: "offer",
    module: "offers",
    status: "Được chấp nhận",
    data: {
      candidateId: "candidate",
      offerSentAt: "sent",
      offerResponse: { answer: "accepted" },
      probationMonths: 0,
      startDate: "2020-01-01",
    },
  };
  const file: any = {
    id: "file",
    module: "employeeFiles",
    data: {
      acceptedOfferId: "offer",
      documentWorkflowVersion: 1,
      documentChecklistVersion: 2,
      employeeDocuments: {},
    },
  };
  for (const slot of employeeDocumentSlots(file.data))
    file.data.employeeDocuments[slot.index] = {
      fileId: `file-${slot.index}`,
      status: "approved",
    };
  let writes = 0;
  const connection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("module='candidates'")) return [[{ id: "candidate" }], []];
      if (sql.includes("module='offers'")) return [[offer], []];
      if (sql.includes("module='employeeFiles'")) return [[file], []];
      if (sql.includes("FOR UPDATE")) return [[structuredClone(stored)], []];
      if (sql.startsWith("UPDATE onboarding")) {
        writes++;
        stored = {
          ...stored,
          data: JSON.parse(params[0]),
          status: params[1],
          version: stored.version + 1,
        };
        return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT INTO audit_logs")) return [{ affectedRows: 1 }, []];
      if (
        sql.startsWith("SELECT id FROM records") ||
        sql.startsWith("SELECT id FROM users")
      )
        return [[], []];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  const execute = mock.method(pool, "execute", (async () => [
    [structuredClone(stored)],
    [],
  ]) as any);
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const req: any = {
    user: { id: 1, name: "HR actor", role: "HR", department: "IT" },
    permissions: { onboarding: { view: true, edit: true } },
    params: { id: "plan" },
    path: "/records/onboarding/plan/probation/hr-assess",
  };
  const res: any = { json: () => {}, setHeader: () => {}, status: () => res };
  const assess = () => {
    req.body = { version: stored.version, data: draft };
    return assessProbationHr(req, res);
  };
  const decide = () => {
    req.body = {
      version: stored.version,
      data: {
        outcome: "official",
        reason: "Reviewed",
        effectiveDate: "2099-01-01",
        confirmed: true,
      },
    };
    return decideProbation(req, res);
  };
  try {
    for (const role of ["DEPT_MANAGER", "INTERVIEWER", "DIRECTOR"]) {
      req.user.role = role;
      await assert.rejects(assess(), { status: 403 });
    }
    req.user.role = "HR";
    req.permissions.onboarding.edit = false;
    await assert.rejects(assess(), { status: 403 });
    req.permissions.onboarding.edit = true;
    req.body = {
      version: stored.version,
      data: { ...draft, departmentEvaluationVersion: 2 },
    };
    await assert.rejects(assessProbationHr(req, res));
    req.body = { version: 1, data: draft };
    await assert.rejects(assessProbationHr(req, res), { status: 409 });
    await assert.rejects(decide(), /đánh giá HR/);
    offer.data.startDate = "2099-01-01";
    await assert.rejects(assess(), /Chưa đến ngày/);
    offer.data.startDate = "2020-01-01";
    assert.equal(
      writes,
      0,
      "rejected requests must not persist assessments or decisions",
    );
    const original = structuredClone(stored.data.probationEvaluation);
    stored.data.task0 = false;
    const missingDocument = file.data.employeeDocuments[5];
    delete file.data.employeeDocuments[5];
    await assess();
    assert.equal(stored.data.task0, false);
    assert.equal(file.data.employeeDocuments[5], undefined);
    await assert.rejects(decide(), /4 hoạt động/);
    stored.data.task0 = true;
    await assert.rejects(decide(), /Sơ yếu lý lịch và Giấy khám sức khỏe/);
    file.data.employeeDocuments[5] = missingDocument;
    assert.deepEqual(stored.data.probationEvaluation, original);
    assert.equal(stored.data.probationHrAssessment.by, "HR actor");
    assert.equal(stored.data.probationHrAssessment.total, 16);
    assert.equal(stored.data.probationHrAssessment.departmentEvaluatedAt, original.at);
    assert.equal(stored.data.probationHrAssessment.departmentEvaluationVersion, 2);
    assert.equal(probationHrAssessmentCurrent(stored.data), true);
    req.user.role = "ADMIN";
    await assess();
    req.user.role = "DEPT_MANAGER";
    req.body = { version: stored.version, data: managerDraft };
    await assert.rejects(evaluateProbation(req, res), { status: 409 });
    assert.deepEqual(stored.data.probationEvaluation, original);
    assert.equal(probationHrAssessmentCurrent(stored.data), true);
    req.user.role = "HR";
    await assess();
    req.body = {
      version: stored.version,
      data: { results: "New report" },
      consent: true,
    };
    await assert.rejects(submitProbationReport(req, res), { status: 409 });
    assert.equal(probationHrAssessmentCurrent(stored.data), true);
    req.user.role = "ADMIN";
    req.body = { version: stored.version, data: managerDraft };
    await assert.rejects(evaluateProbation(req, res), { status: 409 });
    await assess();
    // Preserve the existing decision constraint: independent HR recommendation is advisory.
    await decide();
    assert.equal(stored.status, "Kết thúc hội nhập");
    assert.equal(stored.data.probationHrAssessment.recommendation, "fail");
    await assert.rejects(assess(), { status: 409 });
    assert.ok(writes > 0);
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
  }
});
