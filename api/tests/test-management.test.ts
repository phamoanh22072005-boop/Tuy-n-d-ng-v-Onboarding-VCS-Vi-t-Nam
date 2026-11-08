import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { pool } from "../database/mysql.js";
import { dataSchema, moduleMap, can, projectRecord, validateRecordStatus } from "../shared/domain.js";
import { dataSchema as frontendSchema, moduleMap as frontendModules } from "../../frontend/src/shared/domain.js";
import { validateRefs } from "../modules/records/record.service.js";
import { check } from "../modules/records/record.policy.js";
import { createRecordService, updateRecordService, deleteRecordService } from "../modules/records/record.mutation.service.js";
import { authorizeUpload, downloadFile } from "../modules/files/files.controller.js";
import type { AuthRequest } from "../middleware/auth.js";

const valid = { name: "Bài test kỹ thuật", positionIds: ["p1", "p2"], fileId: "file", version: "1.0" };
const req = (permissions = { tests: { view: true, create: true, edit: true, delete: true }, positions: { view: true } }, role = "HR") => ({
  user: { id: 7, role, department: "IT", email: "hr@example.com" },
  permissions,
  assignedCandidateIds: new Set(),
  params: { module: "tests", id: "test" },
}) as unknown as AuthRequest;
const row = (id: string, module = "positions", status = "Đang sử dụng") => ({
  id, code: id, module, status, data: { name: `Position ${id}` },
  created_by: 7, version: 1,
});

test("test module and validation match both active shared copies", () => {
  assert.deepEqual(moduleMap.tests, frontendModules.tests);
  for (const schema of [dataSchema("tests"), frontendSchema("tests")]) {
    assert.deepEqual(schema.parse(valid), valid);
    for (const patch of [
      { name: " " }, { version: " " }, { fileId: "" },
      { positionIds: [] }, { positionIds: "p1" }, { positionIds: ["p1", "p1"] },
      { positionIds: ["p1", " p1 "] }, { positionIds: [""] },
      { positionIds: [1] }, { positionIds: Array.from({ length: 101 }, (_, i) => `${i}`) },
    ]) assert.equal(schema.safeParse({ ...valid, ...patch }).success, false, JSON.stringify(patch));
    assert.equal(schema.parse({ ...valid, positionIdsName: "forged" }).positionIdsName, undefined);
  }
  assert.equal(validateRecordStatus(moduleMap.tests, undefined, "Đang sử dụng"), "Đang sử dụng");
  assert.equal(validateRecordStatus(moduleMap.tests, "Ngừng sử dụng", "Đang sử dụng"), "Ngừng sử dụng");
  assert.throws(() => validateRecordStatus(moduleMap.tests, "forged", "Đang sử dụng"));
});

test("test CRUD follows role defaults and explicit permission checks", () => {
  for (const action of ["view", "create", "edit", "delete"] as const) {
    assert.equal(can("HR", "tests", action), true);
    assert.equal(can("ADMIN", "tests", action), true);
    assert.doesNotThrow(() => check(req(), "tests", action));
    assert.throws(() => check(req({ tests: { view: false } } as any), "tests", action), { status: 403 });
  }
  assert.equal(can("DIRECTOR", "tests", "view"), true);
  assert.equal(can("DIRECTOR", "tests", "edit"), false);
  assert.equal(can("INTERVIEWER", "tests", "view"), false);
  assert.equal(can("DEPT_MANAGER", "tests", "create"), false);
  assert.equal(can("CUSTOM", "tests", "view"), false);
});

test("multi-position references validate every target and derive trusted names without overwriting test identity", async () => {
  let targets = [row("p1"), row("p2")];
  let owner = 7;
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.includes("FROM files")) return [[{ id: "file", uploaded_by: owner }], []];
    return [targets.filter((r) => r.id === params[0]), []];
  }) as any);
  try {
    const result = await validateRefs(req(), "tests", { ...valid });
    assert.equal(result.name, valid.name);
    assert.equal(result.positionIdsName, "Position p1 · Position p2");
    assert.equal(projectRecord({ ...row("test", "tests"), data: result } as any).data.positionIdsName, result.positionIdsName);
    await assert.rejects(validateRefs(req({ tests: { view: true }, positions: { view: false } } as any), "tests", { ...valid }), { status: 403 });
    targets = [row("p1"), row("p2", "candidates")];
    await assert.rejects(validateRefs(req(), "tests", { ...valid }), /Tham chiếu/);
    targets = [row("p1")];
    await assert.rejects(validateRefs(req(), "tests", { ...valid }), { status: 404 });
    targets = [row("p1"), row("p2", "positions", "Ngừng sử dụng")];
    await assert.rejects(validateRefs(req(), "tests", { ...valid }), /ngừng sử dụng/);
    assert.equal((await validateRefs(req(), "tests", { ...valid }, valid)).positionIdsName, "Position p1 · Position p2");
    targets = [row("p1"), row("p2")];
    owner = 99;
    await assert.rejects(validateRefs(req(), "tests", { ...valid }), /File không hợp lệ/);
    // A second editor can retain the existing attachment, but cannot attach another user's file.
    await assert.doesNotReject(validateRefs(req(), "tests", { ...valid }, valid));
    await assert.doesNotReject(validateRefs(req(undefined, "ADMIN"), "tests", { ...valid }));
  } finally { execute.mock.restore(); }
});

test("test upload accepts create-only/edit-only permission and rejects read-only users", () => {
  for (const action of ["create", "edit"]) {
    let error: unknown;
    authorizeUpload(req({ tests: { view: true, [action]: true } } as any), {} as Response, (e) => { error = e; });
    assert.equal(error, undefined);
  }
  let error: any;
  authorizeUpload(req({ tests: { view: true } } as any), {} as Response, (e) => { error = e; });
  assert.equal(error.status, 403);
});

test("test file download checks module view and scope and serves a private attachment", async () => {
  const execute = mock.method(pool, "execute", (async (sql: string) => {
    if (sql.includes("FROM files")) return [[{ uploaded_by: 99, stored_name: "stored.pdf", original_name: "test.pdf" }], []];
    if (sql.includes("SELECT id FROM records")) return [[], []];
    return [[{ ...row("test", "tests"), data: valid }], []];
  }) as any);
  const headers: Record<string, string> = {};
  let downloaded = false;
  const res = {
    setHeader: (key: string, value: string) => { headers[key] = value; },
    download: (file: string, name: string) => { assert.ok(file.endsWith("stored.pdf")); assert.equal(name, "test.pdf"); downloaded = true; },
  } as unknown as Response;
  try {
    const request = req({ tests: { view: true } } as any);
    request.params.id = "file";
    await downloadFile(request as Request, res);
    assert.equal(downloaded, true);
    assert.equal(headers["Cache-Control"], "private, no-store");
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
    downloaded = false;
    await assert.rejects(downloadFile({ ...request, permissions: {} } as unknown as Request, res), { status: 403 });
    await assert.rejects(downloadFile({ ...request, user: { ...request.user, role: "INTERVIEWER" } } as unknown as Request, res), { status: 403 });
    assert.equal(downloaded, false);
  } finally { execute.mock.restore(); }
});

test("generic test CRUD persists content versions, audits changes and rejects stale updates", async () => {
  let stored: any;
  const actions: string[] = [];
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.includes("FROM files")) return [[{ uploaded_by: 7 }], []];
    return [[stored?.id === params[0] ? stored : row(params[0])], []];
  }) as any);
  const connection = {
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.startsWith("INSERT INTO `recruitment_tests`")) {
        stored = { id: params[0], code: params[1], module: params[2], data: JSON.parse(params[3]), status: params[4], created_by: params[5], version: 1 };
      } else if (sql.startsWith("UPDATE `recruitment_tests`")) {
        if (params[3] !== stored.version) return [{ affectedRows: 0 }, []];
        stored = { ...stored, data: JSON.parse(params[0]), status: params[1], version: stored.version + 1 };
      } else if (sql.startsWith("INSERT INTO audit_logs")) actions.push(params[2]);
      else if (sql.includes("FOR UPDATE")) return [[stored], []];
      else if (sql.startsWith("SELECT id FROM records")) return [[], []];
      else if (sql.startsWith("DELETE FROM `recruitment_tests`")) { stored = undefined; }
      else assert.fail(`Unexpected SQL: ${sql}`);
      return [{ affectedRows: 1 }, []];
    },
  };
  const getConnection = mock.method(pool, "getConnection", (async () => connection) as any);
  try {
    const request = req();
    request.body = { data: valid };
    const created = await createRecordService(request) as import("../shared/domain.js").RecordItem;
    assert.match(created.code, /^BT-\d{4}-[A-F0-9]{6}$/);
    assert.equal(created.status, "Đang sử dụng");
    assert.equal(created.data.version, "1.0");
    assert.equal(created.data.positionIdsName, "Position p1 · Position p2");
    request.params.id = created.id;
    request.body = { data: { ...valid, version: "2.0", positionIds: ["p2"] }, status: "Ngừng sử dụng", version: 1 };
    const updated = await updateRecordService(request);
    assert.ok("data" in updated);
    assert.equal(updated.data.version, "2.0");
    assert.equal(updated.version, 2);
    assert.equal(updated.status, "Ngừng sử dụng");
    assert.deepEqual(updated.data.positionIds, ["p2"]);
    await assert.rejects(updateRecordService(request), { status: 409 });
    assert.deepEqual(await deleteRecordService(request), { ok: true });
    assert.equal(stored, undefined);
    assert.deepEqual(actions, ["create", "update", "delete"]);
  } finally { execute.mock.restore(); getConnection.mock.restore(); }
});

test("position deletion is blocked by a test's positionIds reference", async () => {
  const execute = mock.method(pool, "execute", (async () => [[row("p1")], []]) as any);
  let rolledBack = false;
  const connection = {
    beginTransaction: async () => {}, commit: async () => {},
    rollback: async () => { rolledBack = true; }, release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("FOR UPDATE")) return [[row("p1")], []];
      assert.ok(sql.includes("JSON_CONTAINS(data,JSON_QUOTE(?),'$.positionIds')"));
      assert.equal(params[9], "p1");
      return [[{ id: "test" }], []];
    },
  };
  const getConnection = mock.method(pool, "getConnection", (async () => connection) as any);
  try {
    const request = req(undefined, "ADMIN");
    request.params = { module: "positions", id: "p1" };
    await assert.rejects(deleteRecordService(request), /đang được sử dụng/);
    assert.equal(rolledBack, true);
  } finally { execute.mock.restore(); getConnection.mock.restore(); }
});
