import test from "node:test";
import assert from "node:assert/strict";
import { activeDescriptionForPosition } from "../src/lib/job-description";
import type { RecordItem } from "../src/shared/domain";
const row = (id: string, positionId: string, status: string) =>
  ({
    id,
    data: { positionId },
    status,
    code: id,
    module: "jobDescriptions",
    createdBy: 1,
    createdAt: "2026-10-11",
    updatedAt: "2026-10-11",
    version: 1,
  }) as RecordItem;
test("job selects only the active JD belonging to its position", () => {
  const rows = [
    row("inactive", "a", "Ngừng sử dụng"),
    row("other", "b", "Đang sử dụng"),
    row("current", "a", "Đang sử dụng"),
  ];
  assert.equal(activeDescriptionForPosition(rows, "a")?.id, "current");
  assert.equal(activeDescriptionForPosition(rows, "b")?.id, "other");
  assert.equal(activeDescriptionForPosition(rows, "missing"), undefined);
  assert.equal(activeDescriptionForPosition(rows, ""), undefined);
  assert.equal(activeDescriptionForPosition([rows[0]], "a"), undefined);
});
