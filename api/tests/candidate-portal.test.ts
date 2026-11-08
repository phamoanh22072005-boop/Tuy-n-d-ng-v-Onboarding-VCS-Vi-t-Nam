import { test } from "node:test";
import assert from "node:assert/strict";
import { candidatePortalProjection } from "../shared/policies/candidate-portal.js";
import { projectRecord } from "../shared/domain.js";
import type { RecordItem } from "../shared/domain.js";
const row = (id: string, module: string, data: Record<string, any>): RecordItem => ({
  id,
  module,
  data,
  code: id,
  status: "active",
  createdBy: 1,
  version: 1,
  createdAt: "now",
  updatedAt: "now",
});
test("candidate portal isolates records and excludes internal/private data", () => {
  const candidate = row("c", "candidates", {
    name: "Candidate",
    email: "secret-email",
    aiReview: "secret-ai",
    portalTokenHash: "secret-token",
  });
  const result = candidatePortalProjection(candidate, [
    row("own", "interviews", { candidateId: "c", interviewerEmail: "secret-email" }),
    { ...row("unsent", "interviews", { candidateId: "c" }), status: "Chưa gửi thư mời" },
    row("other", "interviews", { candidateId: "other" }),
    row("draft", "offers", { candidateId: "c", salary: 999 }),
    row("sent", "offers", { candidateId: "c", offerSentAt: "now", salary: 999 }),
  ]);
  assert.equal(result.interviews.length, 1);
  assert.equal(result.offers.length, 1);
  const text = JSON.stringify(result);
  for (const privateText of ["secret-email", "secret-ai", "secret-token", "999", "other"])
    assert.equal(text.includes(privateText), false);
  assert.equal(projectRecord(candidate).data.portalTokenHash, undefined);
});
