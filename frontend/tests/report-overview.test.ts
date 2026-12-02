import { test } from "node:test";
import assert from "node:assert/strict";
import type { RecordItem } from "../src/shared/domain";
import { reportOverview } from "../src/features/reports/lib/report-overview";

const row = (id: string, module: string, data: Record<string, unknown>, createdAt: string, status = "") =>
  ({ id, module, data, createdAt, status }) as RecordItem;

test("overview follows candidate intake dates and retains offers missing a department", () => {
  const records = [
    row("c1", "candidates", { department: "IT", source: "Website VCS" }, "2026-10-31T18:00:00Z"),
    row("c2", "candidates", { department: "IT", source: "Website" }, "2026-11-02"),
    row("old", "candidates", { department: "HR" }, "2026-10-01"),
    row("offer", "offers", { candidateId: "c1" }, "2026-12-01", "Được chấp nhận"),
    row("old-offer", "offers", { candidateId: "old" }, "2026-11-03", "Được chấp nhận"),
    row("interview", "interviews", { candidateId: "c1" }, "2026-12-01", "Đã hoàn thành"),
    row("onboarding", "onboarding", { candidateId: "c1" }, "2026-12-02"),
  ];
  const result = reportOverview([...records, records[0]], "2026-11-01", "2026-11-30");
  assert.equal(result.candidates.length, 2);
  assert.equal(result.interviews.length, 1);
  assert.equal(result.offers.length, 1);
  assert.equal(result.onboarding.length, 1);
  assert.deepEqual(result.sources, [{ name: "Website", count: 2 }]);
  assert.deepEqual(result.byDept, [{ department: "IT", candidates: 2, offers: 1, onboarding: 1 }]);
  assert.equal(reportOverview(records, "2026-12-01", "2026-11-01").candidates.length, 0);
});

test("missing departments remain visible instead of disappearing from totals", () => {
  const result = reportOverview([
    row("c", "candidates", {}, "2026-11-01"),
    row("o", "offers", { candidateId: "c" }, "2026-11-01", "Được chấp nhận"),
  ], "2026-11-01", "2026-11-30");
  assert.deepEqual(result.byDept, [{ department: "Chưa xác định", candidates: 1, offers: 1, onboarding: 0 }]);
});
