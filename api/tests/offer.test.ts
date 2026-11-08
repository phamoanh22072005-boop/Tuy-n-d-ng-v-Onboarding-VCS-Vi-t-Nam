import { test } from "node:test";
import assert from "node:assert/strict";
import {
  offerReplyDeadline,
  offerResponseState,
  isAcceptedOffer,
  publicOffer,
  projectRecord,
  type RecordItem,
} from "../shared/domain";

const record = (
  data: Record<string, any> = {},
  status = "Được chấp nhận",
): RecordItem => ({
  id: "offer-id",
  code: "OF-TEST",
  module: "offers",
  status,
  version: 1,
  createdBy: 1,
  createdAt: "",
  updatedAt: "",
  data,
});
test("offer deadlines use Vietnam time and cap at the first workday at 08:00", () => {
  assert.equal(
    offerReplyDeadline({ responseDeadline: "2026-10-10", startDate: "2026-10-12" }),
    Date.parse("2026-10-10T16:59:59Z"),
  );
  assert.equal(
    offerReplyDeadline({ responseDeadline: "2026-10-12", startDate: "2026-10-12" }),
    Date.parse("2026-10-12T01:00:00Z"),
  );
});
test("offer deadlines reject missing, malformed and impossible calendar dates", () => {
  for (const responseDeadline of [
    undefined,
    "",
    "2026-02-30",
    "2026-13-01",
    "2026-10-10T12:00",
    20261010,
  ])
    assert.ok(
      Number.isNaN(offerReplyDeadline({ responseDeadline, startDate: "2026-10-12" })),
    );
  assert.ok(
    Number.isNaN(
      offerReplyDeadline({ responseDeadline: "2026-10-10", startDate: "2026-02-30" }),
    ),
  );
  assert.ok(
    Number.isFinite(
      offerReplyDeadline({ responseDeadline: "2028-02-29", startDate: "2028-03-01" }),
    ),
  );
});
test("offer approval and acceptance are separate states; expiry does not undo a reply", () => {
  const now = Date.parse("2026-10-10T10:00:00Z");
  assert.equal(offerResponseState({}, now), "Chưa gửi thư");
  assert.equal(
    offerResponseState(
      { offerSentAt: "sent", offerResponseExpiresAt: "2026-10-10T11:00:00Z" },
      now,
    ),
    "Chờ phản hồi",
  );
  assert.equal(
    offerResponseState(
      { offerSentAt: "sent", offerResponseExpiresAt: new Date(now).toISOString() },
      now,
    ),
    "Hết hạn phản hồi",
  );
  assert.equal(offerResponseState({ offerSentAt: "sent" }, now), "Hết hạn phản hồi");
  assert.equal(
    offerResponseState({ offerResponse: { answer: "accepted" } }, now),
    "Đồng ý nhận việc",
  );
  assert.equal(
    offerResponseState({ offerResponse: { answer: "declined" } }, now),
    "Từ chối nhận việc",
  );
  assert.equal(isAcceptedOffer(record()), false);
  const data = { offerSentAt: "sent", offerResponse: { answer: "accepted" } };
  assert.equal(isAcceptedOffer(record(data)), true);
  assert.equal(isAcceptedOffer(record(data, "Bản nháp")), false);
  assert.equal(isAcceptedOffer({ ...record(data), module: "candidates" }), false);
  assert.equal(isAcceptedOffer(record({ offerResponse: { answer: "accepted" } })), false);
});
test("public offer and internal projection do not expose response tokens or copied PII", () => {
  const r = record({
    name: "QA",
    salary: 20000000,
    candidateId: "candidate-id",
    email: "private@example.com",
    cvFile: "cv-id",
    hrReview: "private review",
    offerResponseTokenHash: "secret",
    offerResponseExpiresAt: "expiry",
    offerSentAt: "sent",
  });
  const visible = publicOffer(r);
  assert.equal(visible.salary, 20000000);
  assert.equal(visible.responseExpiresAt, "expiry");
  for (const key of [
    "id",
    "candidateId",
    "email",
    "cvFile",
    "hrReview",
    "offerResponseTokenHash",
  ])
    assert.equal((visible as any)[key], undefined);
  assert.equal(projectRecord(r).data.offerResponseTokenHash, undefined);
  assert.equal(projectRecord(r).data.offerSentAt, "sent");
  assert.equal(r.data.offerResponseTokenHash, "secret");
});
