import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { router } from "../modules/ai/ai.routes.js";

test("automatic retry enforces policy, queue/version conflicts and audited requeue without replacing review", async () => {
  const candidate: any = {
    id: "candidate",
    module: "candidates",
    created_by: null,
    version: 4,
    data: {
      applicationChannel: "public_web",
      jobId: "job",
      cvFile: "cv",
      portalTokenHash: "private",
      aiReview: { model: "previous" },
      automaticAiReview: {
        status: "failed",
        attempts: 5,
        token: "old",
        nextRetryAt: "old",
        logs: Array.from({ length: 35 }, (_, attempt) => ({ attempt })),
      },
    },
  };
  const handler = (router as any).stack
    .find((l: any) => l.route?.path === "/candidates/:id/ai-review/retry")
    .route.stack.at(-1).handle;
  const req: any = {
    params: { id: candidate.id },
    user: { id: 7, role: "HR", name: "HR" },
    permissions: { candidates: { view: true, edit: true } },
    body: { version: 4 },
  };
  let returned: any;
  const res = {
    json: (value: any) => {
      returned = value;
    },
  };
  let fileExists = true,
    changed = false,
    updates = 0,
    audits = 0;
  const execute = mock.method(pool, "execute", (async () => [
    [structuredClone(candidate)],
    [],
  ]) as any);
  const connection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.startsWith("SELECT id FROM files"))
        return [fileExists ? [{ id: "cv" }] : [], []];
      if (sql.startsWith("UPDATE candidates")) {
        assert.match(sql, /WHERE id=\? AND version=\?/);
        assert.equal(params[2], candidate.version);
        assert.equal(sql.includes("'$.aiReview'"), false);
        if (changed) return [{ affectedRows: 0 }, []];
        candidate.data.automaticAiReview = JSON.parse(params[0]);
        candidate.version++;
        updates++;
        return [{ affectedRows: 1 }, []];
      }
      assert.match(sql, /^INSERT INTO audit_logs/);
      assert.equal(params[1], 7);
      assert.equal(params[2], "automatic_ai_review_requeued");
      audits++;
      return [{ affectedRows: 1 }, []];
    },
  };
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const fetchMock = mock.method(globalThis, "fetch", async () => {
    throw new Error("No provider calls allowed");
  });
  const prior = [process.env.TYPESAFE_ENABLED, process.env.TYPESAFE_API_KEY];
  process.env.TYPESAFE_ENABLED = "true";
  process.env.TYPESAFE_API_KEY = "mock";
  try {
    for (const role of ["INTERVIEWER", "DEPT_MANAGER", "DIRECTOR"]) {
      req.user.role = role;
      await assert.rejects(handler(req, res), { status: 403 });
    }
    req.user.role = "HR";
    req.permissions.candidates.edit = false;
    await assert.rejects(handler(req, res), { status: 403 });
    req.permissions.candidates.edit = true;
    for (const body of [
      {},
      { version: 0 },
      { version: -1 },
      { version: 1.5 },
      { version: "4" },
      { version: 4, extra: true },
    ]) {
      req.body = body;
      await assert.rejects(handler(req, res));
    }
    req.body = { version: 3 };
    await assert.rejects(handler(req, res), { status: 409 });
    req.body = { version: 4 };
    candidate.module = "jobs";
    await assert.rejects(handler(req, res), { status: 404 });
    candidate.module = "candidates";
    candidate.created_by = 7;
    await assert.rejects(handler(req, res), { status: 400 });
    candidate.created_by = null;
    candidate.data.applicationChannel = "manual";
    await assert.rejects(handler(req, res), { status: 400 });
    candidate.data.applicationChannel = "public_web";
    delete candidate.data.cvFile;
    await assert.rejects(handler(req, res), { status: 400 });
    candidate.data.cvFile = "cv";
    fileExists = false;
    await assert.rejects(handler(req, res), { status: 400 });
    fileExists = true;
    for (const status of ["pending", "processing", "retry_wait"]) {
      candidate.data.automaticAiReview.status = status;
      await assert.rejects(handler(req, res), { status: 409 });
    }
    candidate.data.automaticAiReview.status = "failed";
    process.env.TYPESAFE_ENABLED = "false";
    await assert.rejects(handler(req, res), { status: 503 });
    process.env.TYPESAFE_ENABLED = "true";
    changed = true;
    await assert.rejects(handler(req, res), { status: 409 });
    assert.equal(audits, 0);
    changed = false;
    req.user.role = "ADMIN";
    await handler(req, res);
    assert.equal(updates, 1);
    assert.equal(audits, 1);
    assert.equal(returned.version, 5);
    assert.equal(returned.data.portalTokenHash, undefined);
    assert.deepEqual(returned.data.aiReview, { model: "previous" });
    const queue = returned.data.automaticAiReview;
    assert.equal(queue.status, "pending");
    assert.equal(queue.attempts, 0);
    assert.ok(Date.parse(queue.queuedAt));
    assert.equal(queue.token, undefined);
    assert.equal(queue.nextRetryAt, undefined);
    assert.equal(queue.logs.length, 30);
    assert.equal(queue.logs[0].attempt, 6);
    assert.equal(queue.logs.at(-1).stage, "requeue");
    assert.equal(queue.logs.at(-1).actorId, 7);
    req.body.version = 5;
    await assert.rejects(handler(req, res), { status: 409 });
    assert.equal(fetchMock.mock.callCount(), 0);
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
    fetchMock.mock.restore();
    for (const [i, key] of ["TYPESAFE_ENABLED", "TYPESAFE_API_KEY"].entries()) {
      if (prior[i] === undefined) delete process.env[key];
      else process.env[key] = prior[i];
    }
  }
});
