import { test } from "node:test";
import assert from "node:assert/strict";

test("application notifications include details and respect candidate access", async (t) => {
  process.env.JWT_SECRET ||= "notifications-test-secret-at-least-32-characters";
  const { pool } = await import("../database/mysql.js");
  const { listNotifications, markNotificationsRead } =
    await import("../modules/dashboard/dashboard.controller.js");
  const rows = ["Sales", "Engineering"].map((department, index) => ({
    id: index + 1,
    record_id: `candidate-${index}`,
    module: "candidates",
    title: "Hồ sơ ứng tuyển mới: Candidate",
    record_code: `UV-${index}`,
    record_data: JSON.stringify({
      name: "Candidate",
      position: "Developer",
      department,
      source: "Website",
      cvFile: "private-cv",
    }),
    record_status: "Chờ sàng lọc",
  }));
  const queries: string[] = [];
  t.mock.method(pool, "execute", async (sql: string, params: unknown[]) => {
    queries.push(sql);
    assert.deepEqual(params, [7]);
    assert.match(sql, /module='candidates'/);
    assert.match(sql, /title LIKE 'Hồ sơ ứng tuyển mới%'/);
    return [sql.startsWith("UPDATE") ? { affectedRows: 2 } : rows];
  });
  const req: any = {
    user: { id: 7, role: "DEPT_MANAGER", department: "Engineering" },
    permissions: { candidates: { view: true } },
    assignedCandidateIds: new Set(),
  };
  let result: any;
  const res: any = {
    json: (value: unknown) => {
      result = value;
    },
  };
  await listNotifications(req, res);
  assert.equal(result.length, 1);
  assert.equal(result[0].record_code, "UV-1");
  assert.equal(result[0].position, "Developer");
  assert.equal(result[0].department, "Engineering");
  assert.equal(result[0].source, "Website");
  assert.equal(result[0].record_data, undefined);
  assert.equal(result[0].cvFile, undefined);

  req.permissions = {};
  await listNotifications(req, res);
  assert.deepEqual(result, []);
  await markNotificationsRead(req, res);
  assert.deepEqual(result, { ok: true });
  assert.equal(queries.length, 3);
});
