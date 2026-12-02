import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import mysql from "mysql2/promise";
import { chromium, expect, request, type APIResponse } from "@playwright/test";
import { migrateRecords } from "../database/migrate-records.mjs";
import { recordTable } from "../database/record-tables.mjs";
import { employeeDocumentSlots, probationNarrativeFields, vietnamToday } from "../shared/domain.js";

// An explicit local test endpoint is required. Never use the application schema.
test(
  "real MySQL and Chrome: manager draft, pending HR conclusion and concluded are the only assessment states",
  {
    skip: !process.env.BUGFIX_TEST_MYSQL_URL,
    timeout: 150000,
  },
  async () => {
    const endpoint = new URL(process.env.BUGFIX_TEST_MYSQL_URL!);
    assert.ok(["localhost", "127.0.0.1"].includes(endpoint.hostname));
    const schema = `vcs_readiness_${randomUUID().replaceAll("-", "")}`;
    const connection = {
      host: endpoint.hostname,
      port: Number(endpoint.port || 3306),
      user: decodeURIComponent(endpoint.username),
      password: decodeURIComponent(endpoint.password),
    };
    const conn = await mysql.createConnection({
      ...connection,
      multipleStatements: true,
    });
    let server: Server | undefined;
    let appPool: typeof import("../database/mysql.js").pool | undefined;
    let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
    let admin: Awaited<ReturnType<typeof request.newContext>> | undefined;
    let manager: Awaited<ReturnType<typeof request.newContext>> | undefined;
    let hr: Awaited<ReturnType<typeof request.newContext>> | undefined;
    try {
      await conn.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4`);
      await conn.query(`USE \`${schema}\``);
      await conn.query(
        await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"),
      );
      await migrateRecords(conn);
      Object.assign(process.env, {
        DB_HOST: connection.host,
        DB_PORT: String(connection.port),
        DB_USER: connection.user,
        DB_PASSWORD: connection.password,
        DB_NAME: schema,
        JWT_SECRET: randomUUID() + randomUUID(),
        NODE_ENV: "development",
      });
      appPool = (await import("../database/mysql.js")).pool;
      const { default: bcrypt } = await import("bcryptjs");
      const password = randomUUID();
      const hash = await bcrypt.hash(password, 4);
      for (const [id, role, username] of [
        [1, "ADMIN", "readiness-admin"],
        [2, "DEPT_MANAGER", "readiness-manager"],
        [3, "HR", "readiness-hr"],
      ] as const) {
        await conn.execute("INSERT INTO roles(code,name,permissions) VALUES(?,?,?)", [
          role,
          role,
          JSON.stringify({
            onboarding: { view: true, create: true, edit: true },
            candidates: { view: true },
          }),
        ]);
        await conn.execute(
          "INSERT INTO users(id,username,name,email,password_hash,role,department,data) VALUES(?,?,?,?,?,?,?,?)",
          [
            id,
            username,
            username,
            `${username}@example.com`,
            hash,
            role,
            "Phòng Công nghệ",
            "{}",
          ],
        );
      }
      async function insert(module: string, code: string, data: any, status: string) {
        const id = randomUUID();
        await conn.execute(
          `INSERT INTO ${recordTable(module)}(id,code,data,status,created_by) VALUES(?,?,?,?,1)`,
          [id, code, JSON.stringify(data), status],
        );
        return id;
      }
      const candidateId = await insert(
        "candidates",
        "UV-READINESS",
        {
          name: "Nhân viên kiểm thử readiness",
          position: "Kỹ sư",
          department: "Phòng Công nghệ",
        },
        "Đang hội nhập",
      );
      const offerId = await insert(
        "offers",
        "OF-READINESS",
        {
          candidateId,
          offerSentAt: "2020-01-01",
          offerResponse: { answer: "accepted" },
          probationMonths: 0,
          startDate: "2020-01-01",
          probationSalary: 10000000,
        },
        "Được chấp nhận",
      );
      const dossierId = await insert(
        "employeeFiles",
        "HS-READINESS",
        {
          candidateId,
          acceptedOfferId: offerId,
          documentWorkflowVersion: 1,
          documentChecklistVersion: 2,
          employeeDocuments: Object.fromEntries(
            employeeDocumentSlots({})
              .filter((slot) => slot.required)
              .map((slot) => [
                slot.index,
                { fileId: `fixture-${slot.index}`, status: "approved" },
              ]),
          ),
        },
        "Đã đủ hồ sơ",
      );
      const planId = await insert(
        "onboarding",
        "HN-READINESS",
        {
          candidateId,
          acceptedOfferId: offerId,
          name: "Nhân viên kiểm thử readiness",
          position: "Kỹ sư",
          department: "Phòng Công nghệ",
          planName: "Kế hoạch kiểm thử readiness",
          manager: "2",
          startDate: "2020-01-01",
          probationWorkflowVersion: 1,
          handoverWorkflowVersion: 1,
          handovers: {},
          task0: false,
          task1: false,
          task2: false,
          task3: false,
          progress: 0,
          probationReports: [{ id: "fixture-report", results: "Báo cáo kiểm thử" }],
          probationHrAssessmentDraft: {
            formVersion: 2, workAgreement: "agree", workReason: "", competencyAgreement: "agree", competencyReason: "",
            comments: "Nhận xét HR được lưu từ phiên bản trước", recommendation: "pass",
          },
        },
        "Đang hội nhập",
      );
      const { createApp } = await import("../app.js");
      await conn.execute("UPDATE onboarding SET created_by=3 WHERE id=?", [planId]);
      server = createApp().listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const headers = { "X-VCS-Request": "1" };
      admin = await request.newContext({ baseURL: base, extraHTTPHeaders: headers });
      manager = await request.newContext({ baseURL: base, extraHTTPHeaders: headers });
      hr = await request.newContext({ baseURL: base, extraHTTPHeaders: headers });
      for (const [client, username] of [
        [admin, "readiness-admin"],
        [manager, "readiness-manager"],
        [hr, "readiness-hr"],
      ] as const) {
        const response = await client.post("/api/auth/login", {
          data: { username, password },
        });
        assert.equal(response.status(), 200, await response.text());
      }
      const planPath = `/api/records/onboarding/${planId}`;
      const getPlan = async () => {
        const response = await admin!.get("/api/records/onboarding");
        assert.equal(response.status(), 200, await response.text());
        return (await response.json()).find((row: any) => row.id === planId);
      };
      const answers: Record<string, any> = {
        formVersion: 2,
        ratings: Array.from({ length: 5 }, (_, index) => ({
          completion: index === 4 ? "yes" : "good",
        })),
        ...Object.fromEntries(
          probationNarrativeFields.map(([key]) => [key, `Nội dung kiểm thử ${key}`]),
        ),
        overallRating: "Tốt",
        recommendation: "pass",
      };
      async function evaluate(expected: number) {
        const plan = await getPlan();
        const response = await manager!.post(`${planPath}/probation/evaluate`, {
          data: { version: plan.version, data: {
            score0: 4, score1: 4, score2: 4, score3: 4,
            strengths: "Legacy end-of-probation assessment", improvements: "Follow up", recommendation: "pass",
          } },
        });
        assert.equal(response.status(), expected, await response.text());
        if (expected === 400)
          assert.match((await response.json()).message, /4 hoạt động/);
      }
      await evaluate(400);
      console.log(
        "PASS: incomplete onboarding is rejected, independently of completed evaluation answers.",
      );
      let plan = await getPlan();
      const draft = await manager.post(`${planPath}/probation/draft`, {
        data: { version: plan.version, data: answers },
      });
      assert.equal(draft.status(), 200, await draft.text());
      plan = await getPlan();
      assert.equal(plan.data.progress, 0);
      assert.deepEqual(plan.data.handovers, {});
      console.log(
        "PASS: saving an evaluation draft does not falsely complete onboarding activities or handovers.",
      );
      browser = await chromium.launch({ channel: "chrome", headless: true });
      const hrContext = await browser.newContext({ storageState: await hr.storageState() });
      const hrPage = await hrContext.newPage();
      await hrPage.route("**/api/**", async route => {
        const url = new URL(route.request().url());
        const response = await hr!.fetch(`${url.pathname}${url.search}`, {
          method: route.request().method(),
          ...(route.request().postDataBuffer() ? { data: route.request().postDataBuffer()!, headers: { "Content-Type": "application/json" } } : {}),
        });
        await route.fulfill({ response });
      });
      const frontend = process.env.E2E_BASE_URL || "http://127.0.0.1:5180";
      const openHr = async () => {
        await hrPage.goto(`${frontend}/onboardingEvaluations`);
        await hrPage.getByRole("button", { name: "Kết luận HN-READINESS", exact: true }).click();
      };
      await hrPage.goto(`${frontend}/onboardingEvaluations`);
      await expect(hrPage.getByRole("heading", { name: "Đánh giá hội nhập", exact: true })).toBeVisible();
      await expect(hrPage.getByText("Chưa có kế hoạch hội nhập để đánh giá", { exact: true })).toBeVisible();
      await expect(hrPage.getByRole("button", { name: "Xem HN-READINESS", exact: true })).toHaveCount(0);
      await expect(hrPage.getByRole("button", { name: "Kết luận HN-READINESS", exact: true })).toHaveCount(0);
      const hrDraftList = await hr.get("/api/records/onboarding?view=evaluations");
      assert.equal(hrDraftList.status(), 200);
      assert.equal((await hrDraftList.json()).some((record: any) => record.id === plan.id), false);
      const retiredDraft = await hr.post(`${planPath}/probation/hr-draft`, { data: { version: plan.version, data: {} } });
      assert.equal(retiredDraft.status(), 409);
      assert.equal((await getPlan()).version, plan.version);
      console.log("PASS: department draft stays visible to its manager but is absent from the HR list API, table and actions; the old HR draft endpoint rejects writes without changing the record.");
      const edited = await admin.put(planPath, {
        data: {
          version: plan.version,
          data: {
            candidateId,
            planName: "Kế hoạch kiểm thử readiness",
            manager: "2",
            startDate: "2020-01-01",
            task0: true,
            task2: true,
            task3: true,
          },
        },
      });
      assert.equal(edited.status(), 200, await edited.text());
      assert.equal((await getPlan()).data.progress, 75);
      assert.equal((await getPlan()).data.probationHrAssessmentDraft.comments, plan.data.probationHrAssessmentDraft.comments);
      async function handover(action: string, kind: string) {
        const current = await getPlan();
        const response = await admin!.post(`${planPath}/handover`, {
          data: {
            version: current.version,
            action,
            kind,
            ...(action === "plan"
              ? {
                  data: {
                    description: `Fixture ${kind}`,
                    reference: `fixture-${kind}`,
                    owner: "readiness-admin",
                    recipient: "Nhân viên kiểm thử readiness",
                    notes: "",
                  },
                }
              : {}),
            ...(action === "receive"
              ? { receiptNote: `Fixture receipt ${kind}`, confirmed: true }
              : {}),
          },
        });
        assert.equal(response.status(), 200, await response.text());
      }
      for (const action of ["plan", "deliver", "receive"])
        await handover(action, "equipment");
      plan = await getPlan();
      assert.equal(plan.data.progress, 100);
      assert.equal(plan.data.handoverProgress, 50);
      await evaluate(400);
      console.log(
        "PASS: 100% activities still require receipt of the work account; equipment alone is insufficient.",
      );
      for (const action of ["plan", "deliver"]) await handover(action, "account");
      await evaluate(400);
      await handover("receive", "account");
      plan = await getPlan();
      assert.equal(plan.data.progress, 100);
      assert.equal(plan.data.handoverProgress, 100);
      console.log(
        "PASS: activity updates and both handover receipts persist through real HTTP and MySQL.",
      );

      const context = await browser.newContext({
        storageState: await manager.storageState(),
      });
      const page = await context.newPage();
      await page.route("**/api/**", async (route) => {
        const url = new URL(route.request().url());
        const response = await manager!.fetch(`${url.pathname}${url.search}`, {
          method: route.request().method(),
          ...(route.request().postDataBuffer()
            ? {
                data: route.request().postDataBuffer()!,
                headers: { "Content-Type": "application/json" },
              }
            : {}),
        });
        await route.fulfill({ response });
      });
      await page.goto(
        `${process.env.E2E_BASE_URL || "http://127.0.0.1:5180"}/onboardingEvaluations`,
      );
      await page.getByRole("button", { name: "Sửa HN-READINESS", exact: true }).click();
      await expect(
        page.getByLabel("Nhóm kiến thức chuyên môn", { exact: true }),
      ).toHaveValue(answers.professionalKnowledge);
      const sent = page.waitForResponse(
        (response) =>
          response.url().endsWith("/probation/evaluate") &&
          response.request().method() === "POST",
      );
      await page.getByRole("button", { name: "Lưu và gửi HR", exact: true }).click();
      const response = await sent;
      assert.equal(response.status(), 200, await response.text());
      plan = await getPlan();
      assert.equal(plan.data.probationEvaluation.by, "readiness-manager");
      assert.equal(
        plan.data.probationEvaluation.professionalKnowledge,
        answers.professionalKnowledge,
      );
      assert.equal(plan.data.probationEvaluationDraft, undefined);
      await page.goto(
        `${process.env.E2E_BASE_URL || "http://127.0.0.1:5180"}/onboardingEvaluations`,
      );
      await page.getByRole("button", { name: "Xem HN-READINESS", exact: true }).click();
      await expect(
        page.getByText(
          "Đã gửi HR. Đánh giá Trưởng phòng và báo cáo đợt này đã khóa sửa.",
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Lưu và gửi HR", exact: true }),
      ).toHaveCount(0);
      const replay = await manager.post(`${planPath}/probation/evaluate`, {
        data: { version: plan.version, data: answers },
      });
      assert.equal(replay.status(), 409, await replay.text());
      assert.equal((await getPlan()).version, plan.version);
      await page
        .getByText("Đã gửi HR. Đánh giá Trưởng phòng và báo cáo đợt này đã khóa sửa.")
        .scrollIntoViewIfNeeded();
      await page.getByRole("dialog").evaluate(async (element) => {
        await Promise.all(
          element.getAnimations({ subtree: true }).map((animation) => animation.finished),
        );
      });
      await mkdir(new URL("../../test-results/readiness/", import.meta.url), {
        recursive: true,
      });
      await page.getByRole("dialog").screenshot({
        path: fileURLToPath(
          new URL("../../test-results/readiness/sent-to-hr.png", import.meta.url),
        ),
      });
      const [notifications] = await conn.execute<any[]>(
        "SELECT id FROM notifications WHERE record_id=? AND user_id=3 AND title LIKE '%Phòng ban đã đánh giá cuối thử việc%'",
        [planId],
      );
      assert.ok(notifications.length > 0);
      console.log(
        "PASS: Chrome Lưu và gửi HR returns 200, persists the evaluation, removes the draft, notifies HR and locks editing.",
      );
      // Reproduce the reported error: the manager already submitted, but the linked dossier is incomplete.
      const incompleteDossier = {
        candidateId, acceptedOfferId: offerId, documentWorkflowVersion: 1,
        documentChecklistVersion: 2, employeeDocuments: {},
      };
      await conn.execute(`UPDATE ${recordTable("employeeFiles")} SET data=?,status=?,version=version+1 WHERE id=?`, [
        JSON.stringify(incompleteDossier), "Chưa đủ hồ sơ", dossierId,
      ]);
      await hrPage.goto(`${frontend}/onboardingEvaluations`);
      await expect(hrPage.locator("tbody tr").filter({ hasText: "HN-READINESS" }).locator("td").nth(4)).toHaveText("Chờ kết luận");
      await expect(hrPage.getByRole("combobox", { name: "Lọc trạng thái đánh giá hội nhập", exact: true }).locator("option")).toHaveText(["Tất cả", "Chờ kết luận", "Đã kết luận"]);
      await openHr();
      await expect(hrPage.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true })).toHaveValue("Nhận xét HR được lưu từ phiên bản trước");
      await expect(hrPage.getByRole("button", { name: "Lưu đánh giá HR", exact: true })).toHaveCount(1);
      for (const [label, option] of [
        ["Kết quả công việc", "Đồng ý với đánh giá của đơn vị"],
        ["Đánh giá năng lực", "Đồng ý"],
        ["Đề xuất của bộ phận Nhân sự", "Ký hợp đồng chính thức"],
      ]) {
        await hrPage.getByRole("button", { name: label, exact: true }).click();
        await hrPage.getByRole("listbox", { name: label, exact: true }).getByRole("option", { name: option, exact: true }).click();
      }
      const final = hrPage.waitForResponse(r => r.url().endsWith("/probation/hr-save") && r.request().method() === "POST");
      await hrPage.getByRole("button", { name: "Lưu đánh giá HR", exact: true }).click();
      const finalized = await final;
      assert.equal(finalized.status(), 200, await finalized.text());
      await expect(hrPage.getByRole("dialog")).toHaveCount(0);
      await expect(hrPage.locator("tbody tr").filter({ hasText: "HN-READINESS" }).locator("td").nth(4)).toHaveText("Đã kết luận");
      plan = await getPlan();
      assert.equal(plan.data.probationHrAssessment.by, "readiness-hr");
      assert.equal(plan.data.probationHrAssessmentDraft, undefined);
      assert.equal(plan.data.probationDecision, undefined);
      assert.equal(plan.data.probationHrAssessment.departmentEvaluatedAt, plan.data.probationEvaluation.at);
      assert.equal(plan.data.probationHrAssessment.departmentEvaluationVersion, plan.data.probationEvaluation.version);
      const [dossiersAfter] = await conn.execute<any[]>(`SELECT data,status FROM ${recordTable("employeeFiles")} WHERE id=?`, [dossierId]);
      assert.deepEqual(typeof dossiersAfter[0].data === "string" ? JSON.parse(dossiersAfter[0].data) : dossiersAfter[0].data, incompleteDossier);
      assert.equal(dossiersAfter[0].status, "Chưa đủ hồ sơ");
      const decisionWithMissingDocuments = await admin.post(`${planPath}/probation/decide`, { data: {
        version: plan.version,
        data: { outcome: "official", reason: "Test missing dossier guard", effectiveDate: vietnamToday(), confirmed: true },
      } });
      assert.equal(decisionWithMissingDocuments.status(), 400, await decisionWithMissingDocuments.text());
      assert.match((await decisionWithMissingDocuments.json()).message, /hồ sơ nhân viên/);
      assert.equal((await getPlan()).version, plan.version, "blocked decision must not change the saved HR conclusion");
      await openHr();
      await expect(hrPage.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true })).toHaveValue(plan.data.probationHrAssessment.comments);
      await expect(hrPage.getByText(/^Đã lưu nháp\./)).toHaveCount(0);
      await mkdir(new URL("../../test-results/hr-save/", import.meta.url), { recursive: true });
      await hrPage.screenshot({ path: fileURLToPath(new URL("../../test-results/hr-save/final-reopened.png", import.meta.url)), fullPage: true, animations: "disabled" });
      console.log("PASS: the single HR save button completes the conclusion, immediately changes the list to Đã kết luận without a separate employment decision, clears legacy draft metadata, and persists after reload.");
      console.log("PASS: HR conclusion saves despite missing dossier uploads; no documents, task completion or handover receipts are fabricated, and a formal probation decision still rejects missing documents.");

      // Reproduce the manager's reported case: future probation end, no dossier,
      // no handover receipts or self-report. Only the full assessment is submitted.
      const earlyCandidateId = await insert("candidates", "UV-EARLY", {
        name: "Nhân viên kiểm thử gửi sớm", department: "Phòng Công nghệ", position: "Kỹ sư",
      }, "Đang hội nhập");
      const earlyOfferId = await insert("offers", "OF-EARLY", {
        candidateId: earlyCandidateId, offerSentAt: "2020-01-01", offerResponse: { answer: "accepted" },
        probationMonths: 0, startDate: "2099-01-01",
      }, "Được chấp nhận");
      const earlyId = await insert("onboarding", "HN-EARLY", {
        candidateId: earlyCandidateId, acceptedOfferId: earlyOfferId, manager: "2",
        name: "Nhân viên kiểm thử gửi sớm", department: "Phòng Công nghệ", position: "Kỹ sư",
        planName: "Kiểm thử gửi trước hoàn tất hội nhập", startDate: "2099-01-01",
        probationWorkflowVersion: 1, handoverWorkflowVersion: 1, handovers: {},
        task0: false, task1: false, task2: false, task3: false, progress: 0,
      }, "Đang hội nhập");
      const earlyPath = `/api/records/onboarding/${earlyId}`;
      const getEarly = async () => {
        const response = await admin!.get("/api/records/onboarding");
        assert.equal(response.status(), 200);
        return (await response.json()).find((record: any) => record.id === earlyId);
      };
      let early = await getEarly();
      const earlyDraft = await manager.post(`${earlyPath}/probation/draft`, { data: { version: early.version, data: answers } });
      assert.equal(earlyDraft.status(), 200, await earlyDraft.text());
      await page.goto(`${frontend}/onboardingEvaluations`);
      await page.getByRole("button", { name: "Sửa HN-EARLY", exact: true }).click();
      const earlySent = page.waitForResponse(response => response.url().endsWith(`${earlyId}/probation/evaluate`) && response.request().method() === "POST");
      await page.getByRole("button", { name: "Lưu và gửi HR", exact: true }).click();
      const earlyResponse = await earlySent;
      assert.equal(earlyResponse.status(), 200, await earlyResponse.text());
      await expect(page.getByRole("dialog").getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(0);
      await expect(page.getByLabel("Nhóm kiến thức chuyên môn", { exact: true })).toBeDisabled();
      early = await getEarly();
      const publishedEarly = structuredClone(early.data.probationEvaluation);
      assert.equal(publishedEarly.reportCount, 0);
      assert.equal(early.data.probationReports, undefined, "sending must not invent an employee report");
      assert.equal(early.data.progress, 0);
      assert.deepEqual(early.data.handovers, {});
      assert.equal(early.data.probationEvaluationDraft, undefined);
      for (const action of ["draft", "evaluate"]) {
        const lockedResponse: APIResponse = await manager.post(`${earlyPath}/probation/${action}`, { data: {
          version: early.version, data: { ...answers, professionalKnowledge: "Forbidden edit" },
        } });
        assert.equal(lockedResponse.status(), 409, await lockedResponse.text());
      }
      const genericEdit = await manager.put(earlyPath, { data: { version: early.version, data: { candidateId: earlyCandidateId } } });
      assert.equal(genericEdit.status(), 403);
      const lateReport = await hr.post(`${earlyPath}/probation/report`, { data: {
        version: early.version, consent: true, data: { results: "Forbidden report after sending" },
      } });
      assert.equal(lateReport.status(), 409, await lateReport.text());
      assert.equal((await getEarly()).version, early.version);
      await page.goto(`${frontend}/onboardingEvaluations?id=${earlyId}&mode=edit`);
      await expect(page.getByLabel("Nhóm kiến thức chuyên môn", { exact: true })).toBeDisabled();
      await expect(page.getByRole("dialog").getByRole("button", { name: "Lưu", exact: true })).toHaveCount(0);
      await expect(page.getByRole("dialog").getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(0);
      await hrPage.goto(`${frontend}/onboardingEvaluations`);
      await expect(hrPage.locator("tbody tr").filter({ hasText: "HN-EARLY" }).locator("td").nth(4)).toHaveText("Chờ kết luận");
      await hrPage.getByRole("button", { name: "Kết luận HN-EARLY", exact: true }).click();
      for (const [label, option] of [
        ["Kết quả công việc", "Đồng ý với đánh giá của đơn vị"],
        ["Đánh giá năng lực", "Đồng ý"],
        ["Đề xuất của bộ phận Nhân sự", "Ký hợp đồng chính thức"],
      ]) {
        await hrPage.getByRole("button", { name: label, exact: true }).click();
        await hrPage.getByRole("listbox", { name: label, exact: true }).getByRole("option", { name: option, exact: true }).click();
      }
      await hrPage.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true }).fill("Kết luận kiểm thử gửi sớm");
      const earlyHrSaved = hrPage.waitForResponse(response => response.url().endsWith(`${earlyId}/probation/hr-save`) && response.request().method() === "POST");
      await hrPage.getByRole("button", { name: "Lưu đánh giá HR", exact: true }).click();
      const earlyHrResponse = await earlyHrSaved;
      assert.equal(earlyHrResponse.status(), 200, await earlyHrResponse.text());
      await expect(hrPage.getByRole("dialog")).toHaveCount(0);
      await expect(hrPage.locator("tbody tr").filter({ hasText: "HN-EARLY" }).locator("td").nth(4)).toHaveText("Đã kết luận");
      early = await getEarly();
      assert.deepEqual(early.data.probationEvaluation, publishedEarly);
      assert.equal(early.data.probationHrAssessment.reportCount, 0);
      assert.equal(early.data.progress, 0);
      assert.deepEqual(early.data.handovers, {});
      const prematureDecision = await admin.post(`${earlyPath}/probation/decide`, { data: {
        version: early.version,
        data: { outcome: "official", reason: "Test formal decision guard", effectiveDate: vietnamToday(), confirmed: true },
      } });
      assert.equal(prematureDecision.status(), 400, await prematureDecision.text());
      assert.match((await prematureDecision.json()).message, /4 hoạt động/);
      await hrPage.reload();
      await expect(hrPage.locator("tbody tr").filter({ hasText: "HN-EARLY" }).locator("td").nth(4)).toHaveText("Đã kết luận");
      console.log("PASS: manager sends a full sheet before the probation deadline with zero onboarding progress, missing dossier and no self-report; HR can conclude it, while draft/evaluate replay, generic manager edits, later reports and an early formal decision are blocked; the published manager sheet stays unchanged after HR saves and reload.");
      await hrPage.unrouteAll({ behavior: "wait" });
      await page.unrouteAll({ behavior: "wait" });
      await hrContext.close();
      await context.close();
    } finally {
      await browser?.close();
      await admin?.dispose();
      await manager?.dispose();
      await hr?.dispose();
      if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
      await appPool?.end();
      assert.match(schema, /^vcs_readiness_[a-f0-9]+$/);
      await conn.query(`DROP DATABASE IF EXISTS \`${schema}\``);
      await conn.end();
      console.log(
        "CLEANUP: removed the isolated readiness schema; application records were not used.",
      );
    }
  },
);
