import "../config/load-env.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import { pool } from "../database/mysql.js";
import { evaluationFingerprint } from "../modules/interviews/evaluation.service.js";
import { summarizeEvaluations, interviewDecisions, type RecordItem } from "../shared/domain.js";

const browser = await chromium.launch({ channel: "chrome", headless: false });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const candidates: string[] = [];
const evaluationIds: string[] = [];
const stamp = Date.now();
const keepDemo = process.env.KEEP_OFFER_DEMO === "true";
let retainedCandidateId = "";
let retainedEvaluationId = "";
try {
  const [users]: any = await pool.query("SELECT id FROM users WHERE username='hr'");
  for (const kind of ["pass", "no-hr", "stale", "consider"]) {
    const id = randomUUID();
    const eid = randomUUID();
    const candidate = { id, createdBy: users[0].id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), code: `QA-OFFER-${kind}-${stamp}`, module: "candidates", status: "Phù hợp", version: 1,
      data: { name: `QA Offer ${kind} ${stamp}`, position: "Frontend Developer", department: "Phòng Công nghệ", email: `qa-${id}@example.invalid`, phone: "0909999000", birthDate: "1998-01-01", gender: "Nam", address: "Hà Nội" } } as RecordItem;
    const evaluation = { id: eid, createdBy: users[0].id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), code: `QA-EVAL-${kind}-${stamp}`, module: "evaluations", version: 1, status: "Đã hoàn thành", data: { candidateId: id, result: interviewDecisions[0] } } as RecordItem;
    if (kind !== "no-hr") candidate.data.interviewDecision = {
      result: kind === "consider" ? interviewDecisions[1] : interviewDecisions[0],
      position: candidate.data.position, positionId: null,
      fingerprint: evaluationFingerprint(summarizeEvaluations([evaluation]), candidate),
    };
    await pool.query("INSERT INTO candidates(id,code,module,data,status,created_by) VALUES(?,?,?,?,?,?)", [id, candidate.code, candidate.module, JSON.stringify(candidate.data), candidate.status, users[0].id]);
    candidates.push(id);
    await pool.query("INSERT INTO evaluations(id,code,module,data,status,created_by,version) VALUES(?,?,?,?,?,?,?)", [eid, evaluation.code, evaluation.module, JSON.stringify(evaluation.data), evaluation.status, users[0].id, kind === "stale" ? 2 : 1]);
    evaluationIds.push(eid);
    if (keepDemo && kind === "pass") {
      retainedCandidateId = id;
      retainedEvaluationId = eid;
      console.log(JSON.stringify({ demoName: candidate.data.name, demoCode: candidate.code, candidateId: id }));
    }
  }
  await page.goto("http://127.0.0.1:3000/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("hr");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("login"));
  await page.goto("http://127.0.0.1:3000/offers");
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/offers/form-options") && r.status() === 200),
    page.getByRole("button", { name: "Thêm offer", exact: true }).click(),
  ]);
  const dialog = page.getByRole("dialog");
  const combo = dialog.getByRole("button", { name: "Ứng viên", exact: true });
  await combo.click();
  const options = await page.locator('button[role="option"]').allTextContents();
  assert(options.some((text) => text.includes(`QA Offer pass ${stamp}`)), JSON.stringify(options));
  for (const kind of ["no-hr", "stale", "consider"]) assert(!options.some((text) => text.includes(`QA Offer ${kind} ${stamp}`)), `Unexpected option ${kind}`);
  await page.screenshot({ path: "test-results/offer-candidate-filter.png", fullPage: true });
  await page.locator('button[role="option"]').filter({ hasText: `QA Offer pass ${stamp}` }).click();
  assert((await combo.innerText()).includes(`QA Offer pass ${stamp}`));
  console.log("PASS Chrome UI: valid suitable HR candidate selectable; missing HR, stale evaluation, and consider excluded. Screenshot test-results/offer-candidate-filter.png");
} finally {
  await browser.close();
  for (const id of evaluationIds) if (id !== retainedEvaluationId) await pool.query("DELETE FROM evaluations WHERE id=?", [id]);
  for (const id of candidates) if (id !== retainedCandidateId) await pool.query("DELETE FROM candidates WHERE id=?", [id]);
  await pool.end();
}
