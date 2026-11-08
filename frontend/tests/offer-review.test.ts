import test from "node:test";
import assert from "node:assert/strict";
import { formatInterviewerReviews } from "../src/features/records/lib/offer-review.js";

test("offer review handles missing legacy names and notes without displaying undefined", () => {
  assert.equal(formatInterviewerReviews([{ result: "Phù hợp" }]), "Chưa có tên người phỏng vấn: Chưa có nhận xét chi tiết (Phù hợp)");
  assert.equal(formatInterviewerReviews([{ interviewer: "Nguyễn Văn An", round: "Vòng 1", notes: "Đáp ứng yêu cầu", result: "Phù hợp" }]), "Nguyễn Văn An · Vòng 1: Đáp ứng yêu cầu (Phù hợp)");
  assert.equal(formatInterviewerReviews([]), "");
});
