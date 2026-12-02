import { test } from "node:test";
import assert from "node:assert/strict";
import { ensureOfferOnboarding } from "../modules/offers/offer-onboarding.service.js";
import { onboardingWithAcceptedOffers, ownsOnboardingEvaluation } from "../modules/probation/evaluation-options.js";
import { inScope } from "../middleware/auth.js";
import type { RecordItem } from "../shared/domain.js";

const candidate: RecordItem = {
  id: "candidate", code: "UV-TEST", module: "candidates", status: "Chuẩn bị hội nhập",
  createdBy: 1, createdAt: "", updatedAt: "", version: 1,
  data: { name: "Candidate", department: "HR", position: "Specialist" },
};
const offer: RecordItem = {
  ...candidate, id: "offer", code: "OF-TEST", module: "offers", status: "Được chấp nhận",
  data: { candidateId: candidate.id, manager: "27", department: "HR", probationStart: "2026-11-11", probationEnd: "2027-01-10",
    offerResponse: { answer: "accepted", source: "hr" } },
};

test("accepted assigned offers create one onboarding plan visible to the assigned manager across departments", async () => {
  let plan: RecordItem | undefined;
  let auditCount = 0;
  const manager: any = { id: 27, name: "Manager", email: "manager@example.com", role: "DEPT_MANAGER", department: "IT" };
  const conn: any = { execute: async (sql: string, params: any[]) => {
    if (sql.startsWith("SELECT id FROM onboarding")) return [plan ? [{ id: plan.id }] : [], []];
    if (sql.startsWith("SELECT id,name,email FROM users")) return [[manager], []];
    if (sql.startsWith("INSERT INTO onboarding")) {
      plan = { ...candidate, id: params[0], code: params[1], module: "onboarding", status: "Đang hội nhập", data: JSON.parse(params[2]) };
      return [{ affectedRows: 1 }, []];
    }
    if (sql.startsWith("INSERT INTO audit_logs")) { auditCount++; return [{ affectedRows: 1 }, []]; }
    assert.fail(sql);
  } };
  assert.equal((await ensureOfferOnboarding(conn, offer, candidate))?.created, true);
  assert(plan);
  assert.equal(plan.data.acceptedOfferId, offer.id);
  assert.equal(plan.data.manager, "27");
  assert.equal(plan.data.managerName, manager.name);
  assert.equal(plan.data.startDate, "2026-11-11");
  assert.equal(plan.data.probationDueOn, "2027-01-10");
  assert.equal(plan.data.probationWorkflowVersion, 1);
  assert.equal(onboardingWithAcceptedOffers([plan], [offer]).length, 1);
  assert(ownsOnboardingEvaluation(plan, manager));
  assert(inScope({ user: manager, assignedCandidateIds: new Set() } as any, plan));
  assert.equal((await ensureOfferOnboarding(conn, offer, candidate))?.created, false);
  assert.equal(auditCount, 1);
});

test("unaccepted, unassigned or mismatched offers never create onboarding plans", async () => {
  const conn: any = { execute: async () => assert.fail("Unexpected database write or lookup") };
  for (const data of [{ ...offer.data, offerResponse: undefined }, { ...offer.data, manager: undefined }, { ...offer.data, candidateId: "other" }])
    assert.equal(await ensureOfferOnboarding(conn, { ...offer, data }, candidate), null);
  assert.equal(await ensureOfferOnboarding(conn, { ...offer, status: "Chờ phê duyệt" }, candidate), null);
});
