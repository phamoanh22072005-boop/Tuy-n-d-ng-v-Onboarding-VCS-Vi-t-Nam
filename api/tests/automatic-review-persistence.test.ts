import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { jevScore } from "./fixtures/jev-score.js";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import mammoth from "mammoth";
import { pool } from "../database/mysql.js";
import { automaticallyReviewApplication } from "../modules/ai/automatic-application-review.js";

test("automatic save locks JD and conditionally saves candidate; source conflicts finish after transaction", async () => {
  const prior = [process.env.TYPESAFE_ENABLED, process.env.TYPESAFE_API_KEY, process.env.GEMINI_ENABLED];
  process.env.GEMINI_ENABLED = "false";
  process.env.TYPESAFE_ENABLED = "true";
  process.env.TYPESAFE_API_KEY = "mock";
  let conflict = "none";
  let candidate: any;
  let inTransaction = false;
  let locked = false;
  let candidateSaves = 0;
  let audits = 0;
  const jd = {
    id: "jd",
    module: "jobDescriptions",
    version: 3,
    status: "Đang sử dụng",
    data: { position: "QA", experience: "Three years" },
  };
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.startsWith("SELECT")) {
      if (params[0] === "candidate") return [[structuredClone(candidate)], []];
      if (params[0] === "job")
        return [[{ id: "job", module: "jobs", data: { jobDescriptionId: "jd" } }], []];
      if (params[0] === "jd") return [[structuredClone(jd)], []];
      if (params[0] === "cv")
        return [
          [
            {
              stored_name: "mock.docx",
              mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            },
          ],
          [],
        ];
      throw new Error(`Unexpected query ${sql}`);
    }
    const queue = JSON.parse(params[0]);
    if (sql.includes("AND version=?")) {
      assert.equal(params[2], candidate.version);
    } else {
      assert.equal(inTransaction, false, "finish must run after releasing JD lock");
      assert.equal(params[2], candidate.data.automaticAiReview.token);
    }
    candidate.data.automaticAiReview = queue;
    candidate.version++;
    return [{ affectedRows: 1 }, []];
  }) as any);
  const connection = {
    beginTransaction: async () => {
      inTransaction = true;
      locked = false;
    },
    commit: async () => {
      inTransaction = false;
    },
    rollback: async () => {
      inTransaction = false;
    },
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      assert.equal(inTransaction, true);
      if (sql.includes("FOR UPDATE")) {
        assert.equal(sql, "SELECT version FROM job_descriptions WHERE id=? FOR UPDATE");
        assert.deepEqual(params, ["jd"]);
        locked = true;
        return [
          conflict === "jd_deleted" ? [] : [{ version: conflict === "jd" ? 4 : 3 }],
          [],
        ];
      }
      assert.equal(locked, true);
      if (sql.startsWith("UPDATE candidates")) {
        candidateSaves++;
        assert.match(sql, /WHERE id=\? AND version=\?/);
        assert.equal(params[3], 2);
        if (conflict === "candidate") return [{ affectedRows: 0 }, []];
        candidate.data.aiReview = JSON.parse(params[0]);
        candidate.data.automaticAiReview = JSON.parse(params[1]);
        candidate.version++;
        return [{ affectedRows: 1 }, []];
      }
      audits++;
      throw new Error(`Unexpected SQL ${sql}`);
    },
  };
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const read = mock.method(fs, "readFile", (async () => Buffer.from("mock docx")) as any);
  syncBuiltinESMExports();
  const extract = mock.method(mammoth, "extractRawText", async () => ({
    value: "Three years professional QA experience",
    messages: [],
  }));
  const fetchMock = mock.method(globalThis, "fetch", async () => {
    assert.equal(inTransaction, false, "provider must run outside transaction");
    return new Response(
      JSON.stringify({
        model: "mock",
        answers: {
          criterion0Fit: jevScore(2.48),
          criterion0: {
            type: "choice",
            choice: "documented",
            confidence: 0.9,
            probabilities: { documented: 0.9, conflicting: 0.05, insufficient: 0.05 },
          },
        },
      }),
    );
  });
  try {
    for (conflict of ["none", "jd", "jd_deleted", "candidate"]) {
      candidateSaves = 0;
      candidate = {
        id: "candidate",
        module: "candidates",
        created_by: null,
        version: 1,
        data: {
          position: "QA",
          jobId: "job",
          cvFile: "cv",
          applicationChannel: "public_web",
          aiReview: { model: "previous" },
          automaticAiReview: {
            status: "pending",
            logs: [{ stage: "requeue", status: "pending" }],
          },
        },
      };
      await automaticallyReviewApplication("candidate");
      const queue = candidate.data.automaticAiReview;
      assert.equal(queue.logs[0].stage, "requeue");
      assert.equal(queue.attempts, 1);
      if (conflict === "none") {
        assert.equal(queue.status, "completed");
        assert.equal(candidate.data.aiReview.model, "mock");
        assert.equal(candidate.data.aiReview.jdVersion, 3);
        assert.equal(candidate.data.aiReview.items[0].fitPercent, 62);
        assert.equal(candidate.data.aiReview.items[0].fitConfidence, 0.6);
        assert.equal(
          candidate.data.aiReview.items[0].fitRubric,
          "professional-requirement-v1",
        );
        assert.equal(candidate.data.aiReview.items[0].commentVersion, "unavailable");
        assert.match(candidate.data.aiReview.items[0].comment, /Chưa tạo được nhận xét chi tiết từ CV/);
        assert.equal(queue.logs.at(-1).stage, "save");
      } else {
        assert.equal(queue.status, "skipped");
        assert.equal(queue.reason, "source_changed");
        assert.equal(queue.logs.at(-1).reason, "source_changed");
        assert.deepEqual(candidate.data.aiReview, { model: "previous" });
      }
      assert.equal(candidateSaves, ["jd", "jd_deleted"].includes(conflict) ? 0 : 1);
    }
    assert.equal(audits, 0);
    assert.equal(fetchMock.mock.callCount(), 4);
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
    read.mock.restore();
    syncBuiltinESMExports();
    extract.mock.restore();
    fetchMock.mock.restore();
    for (const [i, key] of ["TYPESAFE_ENABLED", "TYPESAFE_API_KEY", "GEMINI_ENABLED"].entries()) {
      if (prior[i] === undefined) delete process.env[key];
      else process.env[key] = prior[i];
    }
  }
});
