import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { router } from "../modules/ai/ai.routes.js";
import { aiSourceFingerprint } from "../shared/policies/ai-screening.js";

test("HR decisions require reviewed current sources, role, status, version and audited atomic updates", async () => {
  const jd: any = {
    id: "jd",
    module: "jobDescriptions",
    version: 2,
    status: "Đang sử dụng",
    data: { position: "QA", experience: "Three years" },
  };
  const candidate: any = {
    id: "candidate",
    module: "candidates",
    version: 1,
    status: "Chờ sàng lọc",
    data: { position: "QA", cvFile: "cv" },
  };
  candidate.data.aiReview = {
    mode: "structured",
    jdId: jd.id,
    at: "2026-10-28",
    sourceFingerprint: aiSourceFingerprint(candidate, jd),
    items: [
      {
        criterionId: "experience",
        requirement: "Three years",
        choice: "conflicting",
        confidence: 0.9,
      },
    ],
  };
  let writes = 0;
  let audits = 0;
  let jdChanged = false;
  let candidateChanged = false;
  const execute = mock.method(pool, "execute", (async (_sql: string, params: any[]) => [
    [structuredClone(params[0] === jd.id ? jd : candidate)],
    [],
  ]) as any);
  const connection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("FOR UPDATE"))
        return [[{ version: jdChanged ? 3 : jd.version }], []];
      if (sql.startsWith("UPDATE candidates")) {
        if (candidateChanged) return [{ affectedRows: 0 }, []];
        assert.equal(params[0], "Không phù hợp - Vòng CV");
        assert.equal(params[4], "Chờ sàng lọc");
        const decision = JSON.parse(params[1]);
        assert.equal(decision.actorId, 1);
        assert.equal(decision.reason, "HR xác minh chưa đủ kinh nghiệm bắt buộc.");
        writes++;
        candidate.status = params[0];
        candidate.data.screeningDecision = decision;
        candidate.version++;
        return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT INTO audit_logs")) {
        assert.equal(params[2], "hr_screening_decision");
        audits++;
        return [{ affectedRows: 1 }, []];
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const layer = (router as any).stack.find(
    (l: any) => l.route?.path === "/candidates/:id/screening-decision",
  );
  const handler = layer.route.stack.at(-1).handle;
  const req: any = {
    params: { id: candidate.id },
    user: { id: 1, role: "HR", name: "HR" },
    permissions: {
      candidates: { edit: true, view: true },
      jobDescriptions: { view: true },
    },
    body: {
      version: 1,
      decision: "reject",
      reason: "HR xác minh chưa đủ kinh nghiệm bắt buộc.",
      reviewed: true,
    },
  };
  let returned: any;
  const res = {
    json: (value: any) => {
      returned = value;
    },
  };
  try {
    req.user.role = "INTERVIEWER";
    await assert.rejects(handler(req, res), { status: 403 });
    req.user.role = "HR";
    req.body.reviewed = false;
    await assert.rejects(handler(req, res));
    req.body.reviewed = true;
    req.body.version = 2;
    await assert.rejects(handler(req, res), { status: 409 });
    req.body.version = 1;
    candidate.data.cvFile = "changed";
    await assert.rejects(handler(req, res), { status: 409 });
    candidate.data.cvFile = "cv";
    candidate.status = "Đã lên lịch phỏng vấn";
    await assert.rejects(handler(req, res), { status: 409 });
    candidate.status = "Chờ sàng lọc";
    jdChanged = true;
    await assert.rejects(handler(req, res), { status: 409 });
    jdChanged = false;
    candidateChanged = true;
    await assert.rejects(handler(req, res), { status: 409 });
    candidateChanged = false;
    assert.equal(writes, 0);
    assert.equal(audits, 0);
    await handler(req, res);
    assert.equal(writes, 1);
    assert.equal(audits, 1);
    assert.equal(returned.status, "Không phù hợp - Vòng CV");
    await assert.rejects(handler(req, res), { status: 409 });
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
  }
});
