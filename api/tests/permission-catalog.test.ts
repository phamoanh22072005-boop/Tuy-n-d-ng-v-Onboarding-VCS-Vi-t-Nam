import { test } from "node:test";
import assert from "node:assert/strict";
import type { Connection } from "mysql2/promise";
import { initializePermissionCatalog } from "../database/permission-catalog.js";
import { modules } from "../shared/domain.js";

function database(initial: any[] = [], failAt = Infinity, lock = 1) {
  let rows = structuredClone(initial);
  let snapshot = structuredClone(rows);
  let rolledBack = false;
  const queries: string[] = [];
  const conn = {
    beginTransaction: async () => {
      snapshot = structuredClone(rows);
    },
    commit: async () => {},
    rollback: async () => {
      rows = snapshot;
      rolledBack = true;
    },
    execute: async (sql: string, params: any[] = []) => {
      queries.push(sql);
      if (sql.includes("GET_LOCK")) return [[{ acquired: lock }]];
      if (sql.includes("RELEASE_LOCK")) return [[{}]];
      if (sql.startsWith("SELECT id FROM permission_profiles")) return [rows];
      assert.match(sql, /^INSERT INTO permission_profiles/);
      if (rows.length === failAt) throw new Error("insert failed");
      rows.push({
        id: params[0],
        code: params[1],
        module: params[2],
        data: JSON.parse(params[3]),
        status: params[4],
      });
      return [{ affectedRows: 1 }];
    },
  } as unknown as Connection;
  return { conn, queries, rows: () => rows, rolledBack: () => rolledBack };
}

test("empty permission catalog gets one active entry per module/action without writing role grants", async () => {
  const db = database();
  const result = await initializePermissionCatalog(db.conn);
  assert.deepEqual(result, { created: modules.length * 5, total: modules.length * 5 });
  const rows = db.rows();
  assert.equal(
    new Set(rows.map((row) => `${row.data.moduleKey}:${row.data.action}`)).size,
    modules.length * 5,
  );
  assert.equal(new Set(rows.map((row) => row.data.permissionCode)).size, rows.length);
  for (const row of rows) {
    assert.equal(row.status, "Hoạt động");
    assert.match(row.data.permissionCode, /^[A-Z][A-Z0-9_]{1,99}$/);
    assert.ok(row.code.length <= 40);
  }
  assert.equal(
    db.queries.some(
      (sql) => /^(UPDATE|DELETE)/.test(sql) || sql.includes("INSERT INTO roles"),
    ),
    false,
  );
  assert.deepEqual(await initializePermissionCatalog(db.conn), {
    created: 0,
    total: rows.length,
  });
  assert.deepEqual(db.rows(), rows);
});

test("existing custom or disabled catalog entries are preserved exactly", async () => {
  const existing = [
    {
      id: "custom",
      status: "Ngừng sử dụng",
      data: {
        permissionCode: "CUSTOM_VIEW",
        moduleKey: "documents",
        action: "view",
        name: "Quyền riêng",
      },
    },
  ];
  const db = database(existing);
  assert.deepEqual(await initializePermissionCatalog(db.conn), { created: 0, total: 1 });
  assert.deepEqual(db.rows(), existing);
  assert.equal(
    db.queries.some((sql) => sql.startsWith("INSERT")),
    false,
  );
});

test("failed initialization rolls back partial rows and releases its lock", async () => {
  const db = database([], 2);
  await assert.rejects(initializePermissionCatalog(db.conn), /insert failed/);
  assert.equal(db.rolledBack(), true);
  assert.deepEqual(db.rows(), []);
  assert.match(db.queries.at(-1)!, /RELEASE_LOCK/);
});

test("initialization stops without writes if another initializer holds the lock", async () => {
  const db = database([], Infinity, 0);
  await assert.rejects(initializePermissionCatalog(db.conn), /khóa khởi tạo/);
  assert.deepEqual(db.rows(), []);
  assert.equal(db.queries.length, 1);
});
