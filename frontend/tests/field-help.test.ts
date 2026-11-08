import test from "node:test";
import assert from "node:assert/strict";
import { modules } from "../src/shared/domain";
import { fieldHelp, shouldShowFieldHelp } from "../src/lib/field-help";
test("every business field has a readable help message", () => {
  for (const module of modules)
    for (const field of module.fields) {
      const help = fieldHelp(field);
      assert.ok(help.length > 30, `${module.key}.${field.key}`);
      assert.ok(!help.includes("undefined"));
    }
});
test("plain language includes examples, bounds and automatic values", () => {
  assert.match(fieldHelp({ key: "salaryMin" }), /10000000/);
  assert.match(fieldHelp({ key: "score0", type: "number" }), /1.*5/);
  assert.match(fieldHelp({ readOnly: true }), /tự động/);
  assert.match(
    fieldHelp({ type: "number", label: "Số lượng", min: 1, max: 20 }),
    /1.*20/,
  );
  assert.match(fieldHelp({ key: "cvFile", label: "CV", type: "file" }), /10 MB/);
  assert.match(fieldHelp({ key: "kpis.0.weight" }), /100%/);
});

test("help is selective, not added to obvious controls", () => {
  for (const field of [
    { type: "select", key: "role" },
    { type: "checkbox", key: "active" },
    { type: "text", label: "Tìm kiếm ứng viên" },
    { type: "text", key: "name" },
    { type: "email", key: "email" },
    { type: "date", key: "birthDate" },
  ])
    assert.equal(shouldShowFieldHelp(field), false);
  for (const field of [
    { type: "number", key: "salaryMin" },
    { type: "number", key: "score0" },
    { type: "file", key: "cvFile" },
    { type: "textarea", key: "results" },
    { key: "kpis.0.weight" },
  ])
    assert.equal(shouldShowFieldHelp(field), true);
});
