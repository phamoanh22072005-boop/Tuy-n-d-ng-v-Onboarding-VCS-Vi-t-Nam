import test from "node:test";
import assert from "node:assert/strict";
import { modules } from "../shared/domain.js";
import { recordTable, recordTables } from "../database/record-tables.mjs";

test("physical table allowlist exactly covers persisted modules and rejects SQL identifiers", () => {
  assert.deepEqual(Object.keys(recordTables).sort(), modules.filter(m => m.key !== "users").map(m => m.key).sort());
  assert.equal(new Set(Object.values(recordTables)).size, 14);
  assert.equal(recordTable("jobDescriptions"), "`job_descriptions`");
  for (const module of ["users", "toString", "__proto__", "candidates` WHERE 1=1", "CANDIDATES", ""])
    assert.throws(() => recordTable(module), /Unknown persisted record module/);
});
