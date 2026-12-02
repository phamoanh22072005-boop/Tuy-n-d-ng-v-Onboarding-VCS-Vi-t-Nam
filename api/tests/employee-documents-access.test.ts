import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "../app.js";
import { pool } from "../database/mysql.js";
import { authorizeDocumentUpload } from "../modules/employee-documents/employee-documents.controller.js";

test("public document links and email requests are removed; internal uploads require a session", async () => {
  const server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  try {
    for (const path of [
      "/public/employee-documents",
      "/public/employee-documents/5/upload",
      "/records/employeeFiles/example/document-request",
    ]) {
      const response = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "X-VCS-Request": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ token: "0".repeat(64), version: 1 }),
      });
      assert.equal(response.status, 404, path);
    }
    const response = await fetch(
      `${base}/records/employeeFiles/example/documents/5/upload`,
      {
        method: "POST",
        headers: { "X-VCS-Request": "1" },
      },
    );
    assert.equal(response.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("document upload authorization admits HR/admin with edit permission and all six checklist slots", async () => {
  const execute = mock.method(pool, "execute", (async () => [
    [
      {
        id: "dossier",
        module: "employeeFiles",
        data: {},
      },
    ],
    [],
  ]) as any);
  const authorize = async (role: string, edit = true, index = "5") => {
    let error: any;
    await authorizeDocumentUpload(
      {
        user: { role, id: 1 },
        permissions: { employeeFiles: { view: true, edit } },
        params: { id: "dossier", index },
      } as any,
      {} as any,
      (result) => {
        error = result;
      },
    );
    return error;
  };
  try {
    for (const role of ["DEPT_MANAGER", "DIRECTOR", "INTERVIEWER", "APPLICANT"])
      assert.equal((await authorize(role)).status, 403, role);
    assert.equal(
      execute.mock.calls.length,
      0,
      "unsupported roles are rejected before looking up a dossier",
    );
    assert.equal((await authorize("HR", false)).status, 403);
    assert.equal(await authorize("HR"), undefined);
    assert.equal(await authorize("HR", true, "6"), undefined);
    assert.equal(await authorize("ADMIN"), undefined);
    for (const index of ["4", "7", "12", "8"])
      assert.equal(await authorize("HR", true, index), undefined);
    assert.equal((await authorize("HR", true, "11")).status, 400);
  } finally {
    execute.mock.restore();
  }
});
