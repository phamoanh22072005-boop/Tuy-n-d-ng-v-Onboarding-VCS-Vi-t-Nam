import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { request } from "@playwright/test";
import "../config/load-env.js";
import { query, pool } from "../database/mysql.js";
import { recordTable } from "../database/record-tables.mjs";
import { hashResponseToken } from "../modules/responses/response-token.js";
import { employeeQuestionnaireFields } from "../shared/modules/employee-questionnaire.js";

test("running API: questionnaire authorization, rotation, consumption and document preservation", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.equal(process.env.SEED_DEMO, "true", "Development demo DB required");
  const hr = await request.newContext({
    baseURL: "http://127.0.0.1:4000",
    extraHTTPHeaders: { "X-VCS-Request": "1" },
  });
  const anonymous = await request.newContext({
    baseURL: "http://127.0.0.1:4000",
    extraHTTPHeaders: { "X-VCS-Request": "1" },
  });
  const candidateId = randomUUID(),
    offerId = randomUUID(),
    dossierId = randomUUID();
  const fixtures = [
    [candidateId, "candidates"],
    [offerId, "offers"],
    [dossierId, "employeeFiles"],
  ] as const;
  const documents = {
    "4": {
      fileId: randomUUID(),
      name: "fixture.pdf",
      status: "accepted",
      revision: 3,
      submittedAt: "2026-01-01T00:00:00.000Z",
    },
  };
  try {
    const login = await hr.post("/api/auth/login", {
      data: { username: "hr", password: "Vcs@2026Demo!" },
    });
    assert.equal(login.status(), 200, await login.text());
    const users = await query<any[]>("SELECT id FROM users WHERE username='hr'");
    const actor = users[0].id;
    const columns = await query<any[]>("SHOW COLUMNS FROM audit_logs LIKE 'actor_id'");
    console.log(`Live DB audit_logs.actor_id nullable: ${columns[0].Null}`);
    for (const [id, module, data, status] of [
      [
        candidateId,
        "candidates",
        {
          name: "Disposable questionnaire integration",
          position: "QA",
          department: "QA",
        },
        "Mới",
      ],
      [
        offerId,
        "offers",
        {
          candidateId,
          offerSentAt: new Date().toISOString(),
          offerResponse: { answer: "accepted" },
        },
        "Được chấp nhận",
      ],
      [
        dossierId,
        "employeeFiles",
        {
          candidateId,
          acceptedOfferId: offerId,
          name: "Disposable questionnaire integration",
          notes: "HR private",
          employeeDocuments: documents,
          documentWorkflowVersion: 1,
          documentChecklistVersion: 2,
          birthName: "Before",
        },
        "Chưa đủ hồ sơ",
      ],
    ] as const)
      await query(
        `INSERT INTO ${recordTable(module)}(id,code,module,data,status,created_by) VALUES(?,?,?,?,?,?)`,
        [id, `QA-${id}`, module, JSON.stringify(data), status, actor],
      );
    const linkPath = `/api/records/employeeFiles/${dossierId}/questionnaire-link`;
    const publicPost = (action: string, data: object) =>
      anonymous.post(`/api/public/employee-questionnaire/${action}`, { data });
    assert.equal(
      (await anonymous.post(linkPath, { data: { version: 1 } })).status(),
      401,
    );
    const create = async (version: number) => {
      const response = await hr.post(linkPath, { data: { version } });
      assert.equal(response.status(), 200, await response.text());
      assert.equal(response.headers()["cache-control"], "no-store");
      return response.json();
    };
    const first = await create(1);
    assert.equal(
      new URL(first.url).origin,
      "https://achieved-drop-isaac-anticipated.trycloudflare.com",
    );
    assert.equal(first.record.data.questionnaireTokenHash, undefined);
    assert.equal(first.record.data.questionnaireActorId, undefined);
    assert.equal((await hr.post(linkPath, { data: { version: 1 } })).status(), 409);
    const second = await create(first.record.version);
    const oldToken = new URL(first.url).hash.slice(1),
      token = new URL(second.url).hash.slice(1);
    assert.equal((await publicPost("preview", { token: oldToken })).status(), 410);
    const preview = await publicPost("preview", { token });
    assert.equal(preview.status(), 200, await preview.text());
    const visible = await preview.json();
    assert.deepEqual(Object.keys(visible).sort(), ["answers", "version"]);
    assert.deepEqual(visible.answers, { birthName: "Before" });
    const stored = async () => {
      const rows = await query<any[]>(
        "SELECT data,status,version FROM records WHERE id=?",
        [dossierId],
      );
      return {
        ...rows[0],
        data: typeof rows[0].data === "string" ? JSON.parse(rows[0].data) : rows[0].data,
      };
    };
    const before = await stored();
    assert.equal(before.data.questionnaireTokenHash, hashResponseToken(token));
    for (const key of [
      "candidateId",
      "notes",
      "employeeDocuments",
      "acceptedOfferId",
      "questionnaireActorId",
      "status",
    ]) {
      const response = await publicPost("submit", {
        token,
        version: visible.version,
        answers: { [key]: "forged" },
      });
      assert.equal(response.status(), 400, `${key}: ${await response.text()}`);
    }
    assert.deepEqual(await stored(), before);
    assert.equal(
      (await publicPost("submit", { token, version: 1, answers: {} })).status(),
      409,
    );
    const answers = Object.fromEntries(
      employeeQuestionnaireFields.map((field) => [
        field.key,
        field.type === "number"
          ? 2000
          : field.type === "date"
            ? "1990-01-01"
            : field.type === "email"
              ? "fixture@example.invalid"
              : field.key === "personalPhone"
                ? "0909999222"
                : field.type === "select" && !field.allowCustom
                  ? field.options![0]
                  : "Thông tin thử nghiệm",
      ]),
    );
    const submitted = await publicPost("submit", {
      token,
      version: visible.version,
      answers,
    });
    assert.equal(submitted.status(), 200, await submitted.text());
    const after = await stored();
    for (const field of employeeQuestionnaireFields)
      assert.deepEqual(after.data[field.key], answers[field.key], field.key);
    for (const key of [
      "employeeDocuments",
      "notes",
      "acceptedOfferId",
      "candidateId",
      "documentWorkflowVersion",
      "documentChecklistVersion",
    ])
      assert.deepEqual(after.data[key], before.data[key], key);
    assert.equal(after.status, before.status);
    assert.equal(after.version, before.version + 1);
    assert.equal(after.data.questionnaireTokenHash, undefined);
    assert.equal((await publicPost("preview", { token })).status(), 410);
    assert.equal(
      (await publicPost("submit", { token, version: visible.version, answers })).status(),
      410,
    );
    const retrieval = await hr.get(`/api/records/employeeFiles`);
    assert.equal(retrieval.status(), 200, await retrieval.text());
    const retrieved = (await retrieval.json()).find(
      (record: any) => record.id === dossierId,
    );
    assert.ok(retrieved);
    assert.deepEqual(retrieved.data.employeeDocuments, documents);
    assert.equal(retrieved.data.birthName, answers.birthName);
    const audit = await query<any[]>(
      "SELECT actor_id,details FROM audit_logs WHERE record_id=? AND action='submit_questionnaire'",
      [dossierId],
    );
    assert.equal(audit.length, 1);
    assert.equal(audit[0].actor_id, actor);
    console.log(
      "Verified live HR create/rotation, anonymous preview, six protected-key rejections, stale version, all 60 answers, preserved documents/workflow, consumed token, HR retrieval and audit.",
    );
  } finally {
    for (const [id, module] of fixtures) {
      await query("DELETE FROM audit_logs WHERE record_id=?", [id]);
      await query("DELETE FROM notifications WHERE record_id=?", [id]);
      await query(`DELETE FROM ${recordTable(module)} WHERE id=?`, [id]);
    }
    console.log("Disposable fixture records cleaned up.");
    await hr.dispose();
    await anonymous.dispose();
    await pool.end();
  }
});
