import { test } from "node:test";
import assert from "node:assert/strict";
import { transition, dataSchema, can } from "../shared/domain.js";
test("approval state machine enforces roles and states", () => {
  assert.equal(
    transition("DEPT_MANAGER", "proposals", "Bản nháp", "submit"),
    "Chờ phê duyệt",
  );
  assert.equal(
    transition("HR", "proposals", "Chờ phê duyệt", "approve"),
    "Được chấp nhận",
  );
  assert.throws(() => transition("HR", "plans", "Chờ phê duyệt", "approve"));
  assert.throws(() => transition("DIRECTOR", "offers", "Bản nháp", "approve"));
  assert.equal(
    transition("DIRECTOR", "offers", "Chờ phê duyệt", "revision"),
    "Yêu cầu chỉnh sửa",
  );
});
test("candidate validation and role restrictions", () => {
  assert.equal(can("DEPT_MANAGER", "users", "view"), false);
  assert.equal(can("HR", "proposals", "create"), false);
  assert.equal(can("DIRECTOR", "offers", "approve"), true);
  assert.equal(dataSchema("candidates").safeParse({}).success, false);
});
