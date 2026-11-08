import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deriveHandover,
  handoverComplete,
  handoverProgress,
  handoverDraftSchema,
} from "../shared/domain";
test("handover is complete only after both equipment and accounts are received", () => {
  assert.equal(handoverComplete({}), false);
  assert.equal(
    handoverProgress({ handovers: { equipment: { status: "delivered" } } }),
    0,
  );
  assert.equal(
    handoverProgress({ handovers: { equipment: { status: "received" } } }),
    50,
  );
  const data = {
    handovers: { equipment: { status: "received" }, account: { status: "received" } },
  };
  assert.equal(handoverComplete(data), true);
  assert.equal(handoverProgress(data), 100);
});
test("new onboarding derives equipment receipt and progress without trusting checkboxes", () => {
  const data = {
    handoverWorkflowVersion: 1,
    task0: true,
    task1: true,
    task2: true,
    task3: true,
  };
  assert.equal(deriveHandover(data).task1, false);
  assert.equal(deriveHandover(data).progress, 75);
  const received = deriveHandover({
    ...data,
    task1: false,
    handovers: { equipment: { status: "received" } },
  });
  assert.equal(received.task1, true);
  assert.equal(received.progress, 100);
  assert.equal(received.handoverProgress, 50);
  assert.equal(handoverComplete(received), false);
  const legacy = { task1: true };
  assert.equal(deriveHandover(legacy), legacy);
});
test("handover drafts require accountable owner, recipient and asset/account reference", () => {
  const data = {
    description: "Laptop",
    reference: "VCS-001",
    owner: "HR",
    recipient: "QA",
    notes: "",
  };
  assert.equal(handoverDraftSchema.safeParse(data).success, true);
  for (const key of ["description", "reference", "owner", "recipient"])
    assert.equal(handoverDraftSchema.safeParse({ ...data, [key]: " " }).success, false);
  assert.equal(
    handoverDraftSchema.safeParse({ ...data, password: "secret" }).success,
    false,
  );
  assert.equal(
    handoverDraftSchema.safeParse({ ...data, owner: "x".repeat(151) }).success,
    false,
  );
});
