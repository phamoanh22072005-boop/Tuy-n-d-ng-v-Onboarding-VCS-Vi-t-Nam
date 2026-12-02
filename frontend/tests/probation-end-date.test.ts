import { test } from "node:test";
import assert from "node:assert/strict";
import { probationEndDate } from "../src/features/records/lib/probation-end-date";

test("inclusive probation dates handle year boundaries and short months", () => {
  assert.equal(probationEndDate("2026-11-10", 2), "2027-01-09");
  assert.equal(probationEndDate("2026-01-31", 1), "2026-02-27");
  assert.equal(probationEndDate("2028-01-31", 1), "2028-02-28");
  assert.equal(probationEndDate("2026-11-10", 0), "2026-11-10");
  for (const months of ["", undefined, -1, 1.5, 7]) {
    assert.equal(probationEndDate("2026-11-10", months), "");
  }
  assert.equal(probationEndDate("2026-02-30", 2), "");
});
