import { test, expect, request as requestFactory } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import "../config/load-env.js";
import { recordTable } from "../database/record-tables.mjs";
test("Jev mock verifies privacy malformed response and concurrent edits", async () => {
  if (process.env.SEED_DEMO !== "true" || process.env.NODE_ENV === "production")
    throw new Error("Development demo DB required");
  const { createApp } = await import("../app");
  const { query } = await import("../database/mysql");
  const server: Server = await new Promise((resolve) => {
    const s = createApp().listen(0, "127.0.0.1", () => resolve(s));
  });
  const client = await requestFactory.newContext({
    baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    extraHTTPHeaders: { "X-VCS-Request": "1" },
  });
  const ids = [randomUUID(), randomUUID()];
  const originalFetch = globalThis.fetch;
  const previous = {
    enabled: process.env.TYPESAFE_ENABLED,
    key: process.env.TYPESAFE_API_KEY,
  };
  let calls = 0,
    mode = "valid";
  let outbound: any;
  globalThis.fetch = async (input, init) => {
    if (String(input) !== "https://api.typesafe.ai/v1/systemone")
      throw new Error("Unexpected external request");
    calls++;
    outbound = JSON.parse(String(init?.body));
    if (mode === "candidate-change")
      await query("UPDATE candidates SET version=version+1 WHERE id=?", [ids[0]]);
    if (mode === "malformed")
      return new Response(JSON.stringify({ model: "mock", answers: {} }), {
        status: 200,
      });
    return new Response(
      JSON.stringify({
        model: "jev-mock",
        answers: {
          criterion0Fit: {
            type: "score",
            score: 3,
            confidence: 0.6,
            probabilities: { "0": 0, "1": 0, "2": 0, "3": 1, "4": 0 },
          },
          criterion0: {
            type: "choice",
            choice: "documented",
            confidence: 0.9,
            probabilities: { documented: 0.9, conflicting: 0.05, insufficient: 0.05 },
          },
        },
      }),
      { status: 200 },
    );
  };
  try {
    const candidateData = {
      name: "Secret Name",
      position: "QA Role",
      department: "Phòng Công nghệ",
      email: "secret@example.invalid",
      birthDate: "1998-01-01",
      gender: "Nam",
      cvFile: "secret-file",
      portalTokenHash: "secret-token",
      fit: 42,
    };
    await query(
      "INSERT INTO candidates(id,code,module,data,status) VALUES(?,?,'candidates',?,?)",
      [
        ids[0],
        `QA-${ids[0].slice(0, 8)}`,
        JSON.stringify(candidateData),
        "Chờ lên lịch phỏng vấn",
      ],
    );
    await query(
      "INSERT INTO job_descriptions(id,code,module,data,status) VALUES(?,?,'jobDescriptions',?,?)",
      [
        ids[1],
        `QA-${ids[1].slice(0, 8)}`,
        JSON.stringify({
          position: "QA Role",
          duties: "JavaScript modules",
          age: "Secret Age",
          gender: "Secret Gender",
        }),
        "Đang sử dụng",
      ],
    );
    await client.post("/api/auth/login", {
      data: { username: "hr", password: "Vcs@2026Demo!" },
    });
    process.env.TYPESAFE_ENABLED = "true";
    process.env.TYPESAFE_API_KEY = "test-only-not-real";
    const body = {
      version: 1,
      jdId: ids[1],
      consent: true,
      evidence: "Implemented JavaScript modules with tests",
      requirements: ["JavaScript modules"],
    };
    // Requests use a test-only fetch replacement; no live provider traffic.
    const valid = await client.post(`/api/candidates/${ids[0]}/ai-review`, {
      data: body,
    });
    expect(valid.status(), await valid.text()).toBe(200);
    const saved = await valid.json();
    expect(saved.data.fit).toBe(42);
    expect(saved.data.aiReview.model).toBe("jev-mock");
    expect(saved.data.portalTokenHash).toBeUndefined();
    const sent = JSON.stringify(outbound);
    for (const secret of [
      "Secret Name",
      "secret@example.invalid",
      "secret-file",
      "Secret Age",
      "Secret Gender",
      "secret-token",
    ])
      expect(sent).not.toContain(secret);
    expect(sent).toContain(body.evidence);
    expect(outbound.questions.criterion0.criteria.insufficient).toBeTruthy();
    mode = "malformed";
    const invalid = await client.post(`/api/candidates/${ids[0]}/ai-review`, {
      data: { ...body, version: 2 },
    });
    expect(invalid.status()).toBe(502);
    const records = await (await client.get("/api/records/candidates")).json();
    expect(records.find((r: any) => r.id === ids[0]).version).toBe(2);
    mode = "candidate-change";
    const concurrent = await client.post(`/api/candidates/${ids[0]}/ai-review`, {
      data: { ...body, version: 2 },
    });
    expect(concurrent.status()).toBe(409);
    expect(calls).toBe(3);
    const [row] = await query<any[]>("SELECT data,status FROM records WHERE id=?", [
      ids[0],
    ]);
    const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    expect(data.aiReview.candidateVersion).toBe(1);
    expect(JSON.stringify(data.aiReview)).not.toContain(body.evidence);
    const audit = await query<any[]>(
      "SELECT id FROM audit_logs WHERE record_id=? AND action='ai_evidence_review'",
      [ids[0]],
    );
    expect(audit.length).toBe(1);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of [
      ["TYPESAFE_ENABLED", previous.enabled],
      ["TYPESAFE_API_KEY", previous.key],
    ]) {
      if (value === undefined) delete process.env[key!];
      else process.env[key!] = value;
    }
    for (const [id, module] of [
      [ids[0], "candidates"],
      [ids[1], "jobDescriptions"],
    ]) {
      await query("DELETE FROM audit_logs WHERE record_id=?", [id]);
      await query(`DELETE FROM ${recordTable(module)} WHERE id=?`, [id]);
    }
    await client.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
