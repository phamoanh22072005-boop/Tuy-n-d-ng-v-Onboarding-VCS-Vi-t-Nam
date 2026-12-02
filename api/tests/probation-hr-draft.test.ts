import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { saveProbationHrDraft } from "../modules/probation/probation.controller.js";

test("HR draft endpoint is retired: only department managers have assessment drafts", async t => {
  const stored = { id: "plan", code: "HN-TEST", module: "onboarding", status: "Đang hội nhập", version: 1, data: {} };
  t.mock.method(pool, "execute", (async () => [[stored], []]) as any);
  t.mock.method(pool, "getConnection", async () => { throw new Error("Retired endpoint must never begin a write transaction"); });
  const req: any = { params: { id: "plan" }, user: { id: 1, role: "HR" }, permissions: { onboarding: { view: true, edit: true } } };
  for (const role of ["HR", "ADMIN"]) {
    req.user.role = role;
    await assert.rejects(saveProbationHrDraft(req, {} as any), error =>
      error instanceof Error && "status" in error && error.status === 409 && /Chỉ Trưởng phòng/.test(error.message));
  }
  req.user.role = "DEPT_MANAGER";
  await assert.rejects(saveProbationHrDraft(req, {} as any), { status: 403 });
  assert.equal(stored.version, 1);
});
