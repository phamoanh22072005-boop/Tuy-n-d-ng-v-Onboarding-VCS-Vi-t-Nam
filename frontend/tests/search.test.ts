import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSearch,
  matchesRecordSearch,
} from "../src/features/records/lib/search";
import type { RecordItem } from "../src/shared/domain";
const record: RecordItem = {
  id: "1",
  code: "UV-2026-001",
  module: "candidates",
  status: "Lên lịch phỏng vấn",
  createdBy: 1,
  createdAt: "2026-10-05",
  updatedAt: "2026-10-05",
  version: 1,
  data: {
    name: "Nguyễn Minh Anh",
    email: "minhanh@example.com",
    phone: "0901234567",
    position: "Frontend Developer",
    notes: "Từ khóa riêng tư",
  },
};
test("candidate search normalizes accents, Vietnamese đ, casing and spaces", () => {
  assert.equal(normalizeSearch("  ĐỖ   Ngọc LINH "), "do ngoc linh");
  assert.ok(matchesRecordSearch(record, "  NGUYEN   minh anh  "));
  assert.ok(matchesRecordSearch(record, "minh frontend"));
  assert.ok(matchesRecordSearch(record, "UV-2026-001"));
  assert.ok(matchesRecordSearch(record, "minhanh@example.com"));
  assert.ok(matchesRecordSearch(record, "0901234567"));
  assert.ok(matchesRecordSearch(record, "   "));
  assert.equal(matchesRecordSearch(record, "Không tồn tại"), false);
  assert.equal(matchesRecordSearch(record, "riêng tư"), false);
});
