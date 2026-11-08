import { test } from "node:test";
import assert from "node:assert/strict";
import { reportPeriod } from "../src/features/reports/lib/report-period";

test("quick report periods handle year boundaries, leap months and quarter starts", () => {
  assert.deepEqual(reportPeriod("previous-month", "2026-01-15"), {
    from: "2025-12-01",
    to: "2025-12-31",
  });
  assert.deepEqual(reportPeriod("previous-month", "2024-03-10"), {
    from: "2024-02-01",
    to: "2024-02-29",
  });
  assert.deepEqual(reportPeriod("month", "2026-10-25"), {
    from: "2026-10-01",
    to: "2026-10-25",
  });
  assert.deepEqual(reportPeriod("quarter", "2026-12-15"), {
    from: "2026-10-01",
    to: "2026-12-15",
  });
  assert.deepEqual(reportPeriod("quarter", "2026-02-15"), {
    from: "2026-01-01",
    to: "2026-02-15",
  });
});
