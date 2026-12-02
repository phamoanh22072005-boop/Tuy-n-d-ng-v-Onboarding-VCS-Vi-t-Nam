import { test } from "node:test";
import assert from "node:assert/strict";
import { employeeInfo } from "../modules/probation/probation.controller.js";
import type { RecordItem } from "../shared/domain.js";

const plan: RecordItem = {
  id: "plan", code: "HN-TEST", module: "onboarding", status: "Đang hội nhập",
  createdBy: null, createdAt: "", updatedAt: "", version: 1,
  data: { candidateId: "candidate", acceptedOfferId: "accepted", name: "Employee", startDate: "2026-10-05" },
};
const offer = {
  id: "accepted", module: "offers", status: "Được chấp nhận",
  data: {
    candidateId: "candidate", offerSentAt: "2026-10-01", offerResponse: { answer: "accepted" },
    probationMonths: 2, probationStart: "2026-10-05", probationEnd: "2026-12-04", probationSalary: 15000000,
  },
};
function connection(offers = [offer]) {
  return {
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("module='offers'")) return [offers.filter(row =>
        sql.includes("WHERE id=?") ? row.id === params[0] : row.data.candidateId === params[0]), []];
      return [[], []];
    },
  } as any;
}

test("evaluation employee information takes all probation terms from the linked offer", async () => {
  const info = await employeeInfo(plan, connection());
  assert.equal(info.probationMonths, 2);
  assert.equal(info.probationStart, "2026-10-05");
  assert.equal(info.probationEnd, "2026-12-04");
  assert.equal(info.probationSalary, 15000000);
});

test("legacy plan without an offer ID uses its candidate's unique accepted offer", async () => {
  const info = await employeeInfo({ ...plan, data: { ...plan.data, acceptedOfferId: undefined } }, connection());
  assert.equal(info.probationMonths, 2);
  assert.equal(info.probationSalary, 15000000);
  assert.equal(info.probationEnd, "2026-12-04");
});

test("missing or ambiguous offers never supply guessed probation terms", async () => {
  const legacy = { ...plan, data: { ...plan.data, acceptedOfferId: undefined } };
  for (const offers of [[], [offer, { ...offer, id: "other" }], [{ ...offer, status: "Nháp" }]]) {
    const info = await employeeInfo(legacy, connection(offers));
    assert.equal(info.probationSalary, undefined);
    assert.equal(info.probationMonths, undefined);
    assert.equal(info.probationStart, plan.data.startDate);
  }
});

test("zero probation terms are preserved and extensions determine the current end date", async () => {
  const info = await employeeInfo({ ...plan, data: {
    ...plan.data, probationExtensions: [{ extensionEnd: "2027-01-04" }],
  } }, connection([{ ...offer, data: { ...offer.data, probationMonths: 0, probationSalary: 0 } }]));
  assert.equal(info.probationMonths, 0);
  assert.equal(info.probationSalary, 0);
  assert.equal(info.probationEnd, "2027-01-04");
});
