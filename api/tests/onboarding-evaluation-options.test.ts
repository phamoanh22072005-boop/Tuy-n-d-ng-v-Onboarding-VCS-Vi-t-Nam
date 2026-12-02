import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { listRecords } from "../modules/records/records.controller.js";
import { onboardingEvaluationOptions, onboardingWithAcceptedOffers, ownsOnboardingEvaluation } from "../modules/probation/evaluation-options.js";
import type { RecordItem, User } from "../shared/domain.js";

const user: User = { id: 7, username: "manager", name: "Owner", email: "owner@example.com", role: "DEPT_MANAGER", department: "IT" };
const plan = (id: string, data = {}, status = "Đang hội nhập"): RecordItem => ({
  id, code: id, module: "onboarding", createdBy: 1, createdAt: "2026-11-11", updatedAt: "2026-11-11", version: 1,
  status, data: { candidateId: id, department: "IT", managerId: 7, ...data },
});
const acceptedOffer = (candidateId: string, id = `offer-${candidateId}`): RecordItem => ({
  ...plan(id), module: "offers", status: "Được chấp nhận",
  data: { candidateId, offerSentAt: "2026-10-01", offerResponse: { answer: "accepted" } },
});
const databaseRows = (rows: RecordItem[]) => rows.map(row => ({
  ...row, created_by: row.createdBy, created_at: row.createdAt, updated_at: row.updatedAt,
}));
const offersFor = (rows: RecordItem[]) => [...new Map(rows.map(row => {
  const offer = acceptedOffer(row.data.candidateId);
  return [offer.id, offer] as const;
})).values()];

test("new evaluation options exclude drafts, submitted and previous sheets, closed plans, duplicate candidates and other owners", () => {
  const rows = [
    plan("eligible"),
    plan("draft", { probationEvaluationDraft: {} }),
    plan("sent", { probationEvaluation: {} }),
    plan("hr-only", { probationHrAssessment: {} }),
    plan("hr-history-only", { probationExtensions: [{ hrAssessment: {} }] }),
    plan("decided", { probationDecision: {} }),
    plan("extended", { probationExtensions: [{ evaluation: {} }] }),
    plan("ended", {}, "Kết thúc hội nhập"),
    plan("other-manager", { managerId: 8 }),
    plan("old-plan", { candidateId: "previous", managerId: 8, probationEvaluation: {} }, "Kết thúc hội nhập"),
    plan("new-plan", { candidateId: "previous" }),
    plan("duplicate", { candidateId: "eligible" }),
  ];
  assert.deepEqual(onboardingEvaluationOptions(rows, user).map(row => row.id), ["eligible", "hr-only", "hr-history-only"]);
  for (const [key, value] of [["manager", "7"], ["managerName", " Owner "], ["managerEmail", "OWNER@example.com"], ["manager", "manager"]])
    assert.equal(ownsOnboardingEvaluation(plan("assigned", { managerId: null, [key]: value }), user), true);
  assert.equal(ownsOnboardingEvaluation(plan("same-role", { managerId: 8 }), user), false);
});

test("options API enforces current role, record scope and prior sheets across all onboarding plans", async () => {
  const rows = [plan("eligible"), plan("draft", { probationEvaluationDraft: {} }),
    plan("other-department", { department: "Sales" }), plan("other-owner", { managerId: 8 }),
    plan("unassigned-other-department", { department: "Sales", managerId: 8 }),
    plan("blocked"), plan("historical", { candidateId: "blocked", department: "Sales", probationEvaluation: {} }, "Kết thúc hội nhập")];
  const execute = mock.method(pool, "execute", (async (sql: string) => [databaseRows(
    sql.includes("module='offers'") ? offersFor(rows) : rows,
  ), []]) as any);
  const req: any = { user, params: { module: "onboarding" }, query: { view: "evaluation-options" },
    permissions: { onboarding: { view: true, edit: true } }, assignedCandidateIds: new Set() };
  let response: RecordItem[] = [];
  const res: any = { json: (value: RecordItem[]) => { response = value; } };
  try {
    await listRecords(req, res);
    assert.deepEqual(response.map(row => row.id), ["eligible", "other-department"]);
    req.query.view = "evaluations";
    await listRecords(req, res);
    assert.deepEqual(response.map(row => row.id), ["eligible", "draft", "other-department", "blocked", "historical"]);
    req.query.view = "evaluation-options";
    req.permissions.onboarding.edit = false;
    await assert.rejects(listRecords(req, res), { status: 403 });
    req.permissions.onboarding.edit = true;
    req.user = { ...user, role: "HR" };
    await assert.rejects(listRecords(req, res), { status: 403 });
  } finally { execute.mock.restore(); }
});

test("HR and admin can see submitted evaluations from other managers, including with view-only permission", async () => {
  const rows = [
    plan("sent", { managerId: 88, probationEvaluation: { professionalKnowledge: "Đánh giá đã gửi" } }),
    plan("sent-other-department", { department: "Sales", managerId: 99, probationEvaluation: {} }),
    plan("private-draft", { managerId: 88, probationEvaluationDraft: {} }),
    plan("not-evaluated", { managerId: 88 }),
  ];
  const execute = mock.method(pool, "execute", (async (sql: string) => [databaseRows(
    sql.includes("module='offers'") ? offersFor(rows) : rows,
  ), []]) as any);
  const req: any = {
    user: { ...user, id: 100, name: "HR reader", username: "hr-reader", role: "HR" },
    params: { module: "onboarding" }, query: { view: "evaluations" },
    permissions: { onboarding: { view: true, edit: false } }, assignedCandidateIds: new Set(),
  };
  let response: RecordItem[] = [];
  const res: any = { json: (value: RecordItem[]) => { response = value; } };
  try {
    for (const role of ["HR", "ADMIN"]) {
      req.user.role = role;
      await listRecords(req, res);
      assert.deepEqual(response.map(row => row.id), ["sent", "sent-other-department"]);
      assert.equal(response[0].data.probationEvaluation.professionalKnowledge, "Đánh giá đã gửi");
    }
    req.user.role = "DEPT_MANAGER";
    await listRecords(req, res);
    assert.deepEqual(response, []);
    req.user.role = "HR";
    req.permissions.onboarding.view = false;
    await assert.rejects(listRecords(req, res), { status: 403 });
  } finally { execute.mock.restore(); }
});

test("HR evaluation list excludes every unsubmitted draft even when HR owns it or legacy HR notes exist", async () => {
  const rows = [
    plan("assigned-draft", { managerId: 100, probationEvaluationDraft: {} }),
    { ...plan("created-draft", { managerId: 88, probationEvaluationDraft: {} }), createdBy: 100 },
    plan("legacy-hr-draft", { managerId: 100, probationHrAssessmentDraft: { comments: "Old notes" } }),
    plan("other-manager-draft", { managerId: 88, probationHrAssessmentDraft: {} }),
    plan("not-started", { managerId: 100 }),
    plan("pending", { managerId: 88, probationEvaluation: {} }),
    plan("submitted-with-old-draft", { managerId: 88, probationEvaluation: {}, probationEvaluationDraft: {} }),
    plan("concluded", { managerId: 88, probationDecision: { outcome: "official" } }),
  ];
  const execute = mock.method(pool, "execute", (async (sql: string) => [databaseRows(
    sql.includes("module='offers'") ? offersFor(rows) : rows,
  ), []]) as any);
  const req: any = {
    user: { ...user, id: 100, role: "HR" }, params: { module: "onboarding" },
    query: { view: "evaluations" }, permissions: { onboarding: { view: true, edit: false } },
    assignedCandidateIds: new Set(),
  };
  let response: RecordItem[] = [];
  const res: any = { json: (value: RecordItem[]) => { response = value; } };
  try {
    for (const edit of [false, true]) {
      req.permissions.onboarding.edit = edit;
      await listRecords(req, res);
      assert.deepEqual(response.map(row => row.id), ["pending", "submitted-with-old-draft", "concluded"]);
    }
    req.user.role = "ADMIN";
    await listRecords(req, res);
    assert.ok(response.some(row => row.id === "assigned-draft"));
    assert.ok(response.some(row => row.id === "created-draft"));
    req.user.role = "HR";
    req.query = {};
    await listRecords(req, res);
    assert.equal(response.length, rows.length, "The separate onboarding-plan list stays unchanged");
  } finally { execute.mock.restore(); }
});

test("onboarding requires the same candidate's accepted offer, never approval alone or another candidate's offer", () => {
  const approvedOnly = acceptedOffer("approved-only");
  delete approvedOnly.data.offerResponse;
  const declined = acceptedOffer("declined");
  declined.data.offerResponse.answer = "declined";
  const pending = { ...acceptedOffer("pending"), status: "Chờ phê duyệt" };
  const rows = [
    plan("eligible", { acceptedOfferId: "offer-eligible" }),
    plan("legacy-eligible"),
    plan("missing"), plan("approved-only"), plan("declined"), plan("pending"),
    plan("wrong-link", { acceptedOfferId: "offer-eligible" }),
    plan("stale-link", { acceptedOfferId: "deleted-offer" }),
    plan("ambiguous"),
  ];
  const offers = [acceptedOffer("eligible"), acceptedOffer("legacy-eligible"), approvedOnly, declined, pending,
    acceptedOffer("wrong-link"), acceptedOffer("stale-link"),
    acceptedOffer("ambiguous", "offer-a"), acceptedOffer("ambiguous", "offer-b")];
  const eligible = onboardingWithAcceptedOffers(rows, offers);
  assert.deepEqual(eligible.map(row => row.id), ["eligible", "legacy-eligible"]);
  assert.equal(eligible[1].data.acceptedOfferId, "offer-legacy-eligible");
  assert.equal(rows[1].data.acceptedOfferId, undefined);
});

test("both evaluation list and employee picker exclude legacy plans without an accepted offer", async () => {
  const rows = [plan("eligible"), plan("no-offer"), plan("approved-only")];
  const approved = acceptedOffer("approved-only");
  delete approved.data.offerResponse;
  const execute = mock.method(pool, "execute", (async (sql: string) => [databaseRows(
    sql.includes("module='offers'") ? [acceptedOffer("eligible"), approved] : rows,
  ), []]) as any);
  const req: any = { user, params: { module: "onboarding" }, query: { view: "evaluations" },
    permissions: { onboarding: { view: true, edit: true } }, assignedCandidateIds: new Set() };
  let response: RecordItem[] = [];
  const res: any = { json: (value: RecordItem[]) => { response = value; } };
  try {
    for (const view of ["evaluations", "evaluation-options"]) {
      req.query.view = view;
      await listRecords(req, res);
      assert.deepEqual(response.map(row => row.id), ["eligible"]);
      assert.equal(response[0].data.acceptedOfferId, "offer-eligible");
    }
  } finally { execute.mock.restore(); }
});
