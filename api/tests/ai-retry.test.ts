import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { AiProviderError, aiJobDue, retryTime, transientFailureReason } from "../modules/ai/provider-error.js";
import {
  automaticallyReviewApplication,
  publicScreeningResult,
} from "../modules/ai/automatic-application-review.js";
import { pool } from "../database/mysql.js";

test("transient diagnostics distinguish timeouts and connection failures without leaking details", () => {
  assert.equal(transientFailureReason(new DOMException("private", "TimeoutError")), "ai_request_timeout");
  assert.equal(transientFailureReason(new DOMException("private", "AbortError")), "ai_request_timeout");
  assert.equal(transientFailureReason(new TypeError("private URL")), "ai_connection_failed");
  assert.equal(transientFailureReason(new Error("invalid response")), undefined);
});

test("retry only temporary failures with bounded backoff and durable due dates", () => {
  for (const provider of ["gemini", "jev"] as const) {
    for (const status of [408, 429, 500, 503]) {
      assert.equal(
        retryTime(new AiProviderError(provider, status), 1, 0),
        new Date(30000).toISOString(),
      );
      assert.equal(retryTime(new AiProviderError(provider, status), 5, 0), undefined);
    }
    for (const status of [400, 401, 403, 404])
      assert.equal(retryTime(new AiProviderError(provider, status), 1), undefined);
  }
  assert.equal(retryTime(new Error("invalid response"), 1), undefined);
  assert.ok(retryTime(new TypeError("fetch failed"), 1));
  assert.ok(retryTime(new DOMException("timeout", "TimeoutError"), 1));
  assert.equal(
    aiJobDue({ status: "retry_wait", nextRetryAt: new Date(1000).toISOString() }, 999),
    false,
  );
  assert.equal(
    aiJobDue({ status: "retry_wait", nextRetryAt: new Date(1000).toISOString() }, 1000),
    true,
  );
  assert.equal(
    aiJobDue({ status: "processing", leaseUntil: new Date(1000).toISOString() }, 1001),
    true,
  );
  assert.equal(aiJobDue({ status: "completed" }), false);
  assert.equal(aiJobDue({ status: "retry_wait", nextRetryAt: "invalid" }), false);
  assert.equal(
    publicScreeningResult({
      data: { automaticAiReview: { status: "retry_wait" } },
    } as any).status,
    "pending",
  );
});

test("atomic lease prevents duplicate attempts and persists transient failure for worker recovery", async () => {
  const prior = [process.env.TYPESAFE_ENABLED, process.env.TYPESAFE_API_KEY];
  process.env.TYPESAFE_ENABLED = "true";
  process.env.TYPESAFE_API_KEY = "mock";
  let version = 1;
  let job: any = { status: "pending" };
  let jdReads = 0;
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.startsWith("SELECT") && params[0] === "candidate")
      return [
        [
          {
            id: "candidate",
            module: "candidates",
            version,
            created_by: null,
            data: {
              jobId: "job",
              applicationChannel: "public_web",
              automaticAiReview: structuredClone(job),
            },
          },
        ],
        [],
      ];
    if (sql.startsWith("SELECT")) {
      jdReads++;
      throw new AiProviderError("gemini", 503);
    }
    if (sql.includes("AND version=?")) {
      if (params[2] !== version) return [{ affectedRows: 0 }, []];
      job = JSON.parse(params[0]);
      version++;
      return [{ affectedRows: 1 }, []];
    }
    assert.equal(params[2], job.token);
    job = JSON.parse(params[0]);
    version++;
    return [{ affectedRows: 1 }, []];
  }) as any);
  try {
    await Promise.all([
      automaticallyReviewApplication("candidate"),
      automaticallyReviewApplication("candidate"),
    ]);
    assert.equal(jdReads, 1);
    assert.equal(job.status, "retry_wait");
    assert.equal(job.attempts, 1);
    assert.equal(job.reason, "gemini_http_503");
    assert.equal(job.logs[0].status, "processing");
    assert.equal(job.logs.at(-1).reason, "gemini_http_503");
    assert.equal(job.logs.at(-1).stage, "jd");
    assert.equal(job.logs.at(-1).attempt, 1);
    assert.ok(Date.parse(job.nextRetryAt) > Date.now());
    await automaticallyReviewApplication("candidate");
    assert.equal(jdReads, 1);
    job.nextRetryAt = new Date(0).toISOString();
    job.attempts = 4;
    await automaticallyReviewApplication("candidate");
    assert.equal(job.status, "failed");
    assert.equal(job.attempts, 5);
    assert.equal(
      job.logs.filter((log: any) => log.reason === "gemini_http_503").length,
      2,
    );
    assert.equal(job.nextRetryAt, undefined);
  } finally {
    execute.mock.restore();
    for (const [i, key] of ["TYPESAFE_ENABLED", "TYPESAFE_API_KEY"].entries()) {
      if (prior[i] === undefined) delete process.env[key];
      else process.env[key] = prior[i];
    }
  }
});
