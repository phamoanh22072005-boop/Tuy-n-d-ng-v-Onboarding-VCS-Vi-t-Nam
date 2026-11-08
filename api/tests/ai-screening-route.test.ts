import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { jevScore } from "./fixtures/jev-score.js";
import { pool } from "../database/mysql.js";
import { router } from "../modules/ai/ai.routes.js";
import { aiSourceFingerprint } from "../shared/policies/ai-screening.js";

test("structured route rejects tampering before fetch and stores server-bound labels, coverage and fingerprint", async () => {
  const candidate: any = {
    id: "123e4567-e89b-42d3-a456-426614174000",
    module: "candidates",
    version: 1,
    data: { position: "QA", cvFile: "cv-id", fit: 42 },
  };
  const jd: any = {
    id: "123e4567-e89b-42d3-a456-426614174001",
    module: "jobDescriptions",
    status: "Đang sử dụng",
    version: 2,
    data: {
      position: "QA",
      education: "Degree",
      computer: "Excel",
      age: "Secret age",
      gender: "Secret gender",
    },
  };
  let calls = 0;
  let saved: any;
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
      if (sql.includes("FOR UPDATE")) return [[{ version: jd.version }], []];
      if (sql.startsWith("UPDATE candidates")) {
        saved = JSON.parse(params[0]);
        candidate.data.aiReview = saved;
        candidate.version++;
        return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT INTO audit_logs")) return [{ affectedRows: 1 }, []];
      throw new Error(`Unexpected SQL ${sql}`);
    },
  };
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const fetchMock = mock.method(globalThis, "fetch", async (_url: any, init: any) => {
    calls++;
    const outbound = JSON.parse(init.body);
    assert.equal(outbound.state.jobSpecification.age, undefined);
    assert.equal(outbound.state.jobSpecification.gender, undefined);
    assert.equal(JSON.stringify(outbound).includes("cv-id"), false);
    return new Response(
      JSON.stringify({
        model: "mock",
        answers: {
          criterion0Fit: jevScore(3),
          criterion1Fit: jevScore(0),
          criterion0: {
            type: "choice",
            choice: "documented",
            confidence: 0.8,
            probabilities: { documented: 0.8, conflicting: 0.1, insufficient: 0.1 },
          },
          criterion1: {
            type: "choice",
            choice: "insufficient",
            confidence: 0.8,
            probabilities: { documented: 0.1, conflicting: 0.1, insufficient: 0.8 },
          },
        },
      }),
    );
  });
  const previous = [process.env.TYPESAFE_ENABLED, process.env.TYPESAFE_API_KEY, process.env.GEMINI_ENABLED];
  process.env.TYPESAFE_ENABLED = "true";
  process.env.TYPESAFE_API_KEY = "mock-key";
  process.env.GEMINI_ENABLED = "false";
  // Invoke only the route's async business handler: auth/rate-limit middleware
  // are orthogonal and no HTTP server, DB or provider connection is opened.
  const layer = (router as any).stack.find(
    (l: any) => l.route?.path === "/candidates/:id/ai-review",
  );
  const handler = layer.route.stack.at(-1).handle;
  const req: any = {
    params: { id: candidate.id },
    user: { id: 1, role: "HR", name: "HR" },
    permissions: {
      candidates: { edit: true, view: true },
      jobDescriptions: { view: true },
    },
  };
  const body = {
    mode: "structured",
    version: 1,
    jdId: jd.id,
    jdVersion: 2,
    consent: true,
    evidence: "Documented professional education",
    requirements: ["Degree", "Excel"],
  };
  const res: any = { json: () => {} };
  try {
    req.body = { ...body, requirements: ["Manual override"] };
    await assert.rejects(handler(req, res), /canonical/);
    req.body = { ...body, jdVersion: 1 };
    await assert.rejects(handler(req, res), { status: 409 });
    assert.equal(calls, 0);
    const fingerprint = aiSourceFingerprint(candidate, jd);
    req.body = body;
    await handler(req, res);
    assert.equal(calls, 1);
    assert.equal(saved.mode, "structured");
    assert.equal(saved.evidenceCoveragePercent, 50);
    assert.equal(saved.sourceFingerprint, fingerprint);
    assert.equal(saved.items[0].criterionId, "education");
    assert.equal(saved.items[0].fitPercent, 75);
    assert.equal(saved.items[0].fitConfidence, 0.6);
    assert.equal(saved.items[0].fitRubric, "professional-requirement-v1");
    assert.equal(saved.items[0].commentVersion, "unavailable");
    assert.equal(saved.items[1].fitPercent, null);
    assert.equal(saved.items[1].label, "Kỹ năng cứng / Tin học");
    assert.equal(saved.items[1].commentVersion, "unavailable");
    assert.equal(candidate.data.fit, 42);
    assert.equal(JSON.stringify(saved).includes(body.evidence), false);
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
    fetchMock.mock.restore();
    for (const [index, key] of ["TYPESAFE_ENABLED", "TYPESAFE_API_KEY", "GEMINI_ENABLED"].entries()) {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    }
  }
});
