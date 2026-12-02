import { test, expect, request as requestFactory } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import "../config/load-env.js";
import { recordTable } from "../database/record-tables.mjs";
import { startTestSmtp } from "./helpers/smtp";
import { vietnamToday } from "../shared/domain";
const headers = { "X-VCS-Request": "1" };
test("employee reports, due-date evaluation and immutable official/termination decisions", async ({
  page,
}) => {
  test.setTimeout(45000);
  page.setDefaultTimeout(10000);
  if (process.env.SEED_DEMO !== "true" || process.env.NODE_ENV === "production")
    throw new Error("Probation tests require a demo development DB.");
  const smtp = await startTestSmtp();
  const { createApp } = await import("../app");
  const { query } = await import("../database/mysql");
  const servers: Server[] = [];
  async function appUrl() {
    const s: Server = await new Promise((resolve) => {
      const appServer = createApp().listen(0, "127.0.0.1", () => resolve(appServer));
    });
    servers.push(s);
    return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  }
  const apiBaseURL = await appUrl();
  let client = await requestFactory.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: headers,
  });
  const browser = await requestFactory.newContext({
    baseURL: await appUrl(),
    extraHTTPHeaders: headers,
  });
  const fixtures: { id: string; module: string }[] = [];
  const sessions = new Map<string, typeof client>();
  async function login(username = "hr", target?: typeof client) {
    if (!target && sessions.has(username)) {
      client = sessions.get(username)!;
      return;
    }
    if (!target) {
      if (sessions.size)
        client = await requestFactory.newContext({
          baseURL: apiBaseURL,
          extraHTTPHeaders: headers,
        });
      target = client;
    }
    const r = await target.post("/api/auth/login", {
      data: { username, password: "Vcs@2026Demo!" },
    });
    expect(r.status(), await r.text()).toBe(200);
    if (target === client) sessions.set(username, client);
  }
  const today = vietnamToday(),
    future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  async function create(module: string, data: any) {
    const response = await client.post(`/api/records/${module}`, { data: { data } });
    expect(response.status(), await response.text()).toBe(201);
    const r = await response.json();
    fixtures.push({ id: r.id, module });
    return r;
  }
  async function fixture(name: string, department = "Phòng Công nghệ") {
    await login();
    const candidate = await create("candidates", {
      name,
      position: "Frontend Developer",
      department,
      phone: "0909999666",
      email: "qa-probation@example.com",
      birthDate: "1998-01-01",
      gender: "Nam",
      address: "Hà Nội",
    });
    const offerId = randomUUID();
    fixtures.push({ id: offerId, module: "offers" });
    // Test-only prerequisites: end-to-end offer/document/handover steps are covered separately.
    await query(
      "INSERT INTO offers (id,code,module,data,status) VALUES (?,?,'offers',?,'Được chấp nhận')",
      [
        offerId,
        `QA-OF-${offerId.slice(0, 8)}`,
        JSON.stringify({
          candidateId: candidate.id,
          probationMonths: 2,
          startDate: "2026-01-01",
          probationEnd: today,
          offerSentAt: new Date().toISOString(),
          offerResponse: { answer: "accepted" },
        }),
      ],
    );
    await query("UPDATE candidates SET status='Chuẩn bị hội nhập' WHERE id=?", [
      candidate.id,
    ]);
    const file = await create("employeeFiles", { candidateId: candidate.id });
    await query(
      "UPDATE employee_files SET data=JSON_SET(data,'$.employeeDocuments',CAST(? AS JSON),'$.progress',100) WHERE id=?",
      [
        JSON.stringify(
          Object.fromEntries(
            [5, 6].map((i) => [
              i,
              {
                fileId: `test-fixture-${i}`,
                name: "fixture.pdf",
                status: "approved",
                revision: 1,
              },
            ]),
          ),
        ),
        file.id,
      ],
    );
    const plan = await create("onboarding", {
      planName: "QA Probation Plan",
      candidateId: candidate.id,
      manager: department === "Phòng Công nghệ" ? "manager" : "Outside mentor",
      startDate: "2026-01-01",
      task0: true,
      task2: true,
      task3: true,
    });
    await query(
      "UPDATE onboarding SET data=JSON_SET(data,'$.handovers',CAST(? AS JSON),'$.task1',true,'$.progress',100,'$.handoverEmployeeFileId',?) WHERE id=?",
      [
        JSON.stringify({
          equipment: { status: "received" },
          account: { status: "received" },
        }),
        file.id,
        plan.id,
      ],
    );
    return { candidate, file, plan, offerId };
  }
  async function getPlan(id: string) {
    const r = await client.get("/api/records/onboarding");
    expect(r.status(), await r.text()).toBe(200);
    return (await r.json()).find((item: any) => item.id === id);
  }
  async function action(id: string, name: string, data: object = {}, version?: number) {
    const plan = await getPlan(id);
    return client.post(`/api/records/onboarding/${id}/probation/${name}`, {
      data: { version: version ?? plan.version, ...data },
    });
  }
  const report = {
    results: "Hoàn thành module, kiểm thử và tài liệu",
    difficulties: "Cần hỗ trợ nghiệp vụ",
    proposals: "Bổ sung tài liệu",
  };
  const evaluation = {
    score0: 4,
    score1: 4,
    score2: 4,
    score3: 4,
    strengths: "Hoàn thành công việc tốt",
    improvements: "Tăng độ chủ động",
    recommendation: "pass",
    kpis: [
      {
        task: "Build module",
        target: "Complete tested module",
        weight: 60,
        result: "Completed",
        completion: 100,
        notes: "Verified tests",
      },
      {
        task: "Documentation",
        target: "Publish guide",
        weight: 40,
        result: "Draft ready",
        completion: 50,
        notes: "Needs review",
      },
    ],
  };
  const decision = {
    outcome: "official",
    reason: "Căn cứ đánh giá phòng ban và hồ sơ",
    effectiveDate: today,
    confirmed: true,
  };
  try {
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      const response = await browser.fetch(new URL(req.url()).pathname, {
        method: req.method(),
        headers: {
          ...(req.headers()["content-type"]
            ? { "Content-Type": req.headers()["content-type"] }
            : {}),
        },
        ...(req.postDataBuffer() ? { data: req.postDataBuffer()! } : {}),
      });
      await route.fulfill({
        status: response.status(),
        contentType: "application/json",
        body: await response.text(),
      });
    });
    const official = await fixture("QA Probation Official");
    let plan = await getPlan(official.plan.id);
    expect(
      (
        await client.put(`/api/records/onboarding/${plan.id}`, {
          data: {
            version: plan.version,
            status: "Kết thúc hội nhập",
            data: {
              candidateId: official.candidate.id,
              planName: "QA Probation Plan",
              manager: "manager",
              startDate: "2026-01-01",
              task0: true,
              task1: true,
              task2: true,
              task3: true,
              probationDecision: decision,
            },
          },
        })
      ).status(),
    ).toBe(400);
    expect((await action(plan.id, "decide", { data: decision })).status()).toBe(400);
    await login("manager");
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(400);
    await login();
    const oldHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    expect((await action(plan.id, "request")).status()).toBe(503);
    process.env.SMTP_HOST = oldHost;
    expect((await getPlan(plan.id)).data.probationReportSentAt).toBeUndefined();
    async function sendRequest(id: string) {
      smtp.messages.length = 0;
      const response = await action(id, "request");
      expect(response.status(), await response.text()).toBe(200);
      const token = smtp.messages
        .join("\n")
        .replace(/=\r?\n/g, "")
        .match(/probation-report#([a-f0-9]{64})/)?.[1];
      expect(token).toBeTruthy();
      return token!;
    }
    const token = await sendRequest(plan.id);
    expect(
      (
        await client.post("/api/public/probation-report", {
          data: { token: "0".repeat(64) },
        })
      ).status(),
    ).toBe(410);
    expect(
      (
        await client.post("/api/public/probation-report", { data: { token: "bad" } })
      ).status(),
    ).toBe(400);
    const preview = await client.post("/api/public/probation-report", {
      data: { token },
    });
    expect(preview.headers()["cache-control"]).toBe("no-store");
    expect((await preview.json()).email).toBeUndefined();
    await page.goto(`/probation-report#${token}`);
    await expect(
      page.getByRole("heading", { name: "Báo cáo kết quả hội nhập", exact: true }),
    ).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
    await page.getByLabel("Kết quả công việc").fill(report.results);
    await page.getByLabel("Khó khăn / vướng mắc").fill(report.difficulties);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Gửi báo cáo hội nhập", exact: true }).click();
    await expect(page.locator(".notice[role=status]")).toContainText("Đã nộp báo cáo");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.locator("body").evaluate((el) => el.scrollWidth))
      .toBe(390);
    await page.screenshot({ path: test.info().outputPath("probation-report-mobile.png"), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    expect(
      (
        await client.post("/api/public/probation-report/submit", {
          data: { token, reportCount: 0, data: report, consent: true },
        })
      ).status(),
    ).toBe(409);
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(403); // HR does not substitute for department assessment.
    await login("manager");
    expect((await action(plan.id, "request")).status()).toBe(403);
    expect((await action(plan.id, "decide", { data: decision })).status()).toBe(403);
    await query("UPDATE offers SET data=JSON_SET(data,'$.probationEnd',?) WHERE id=?", [
      future,
      official.offerId,
    ]);
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(400);
    await query("UPDATE offers SET data=JSON_SET(data,'$.probationEnd',?) WHERE id=?", [
      today,
      official.offerId,
    ]);
    // Verify readiness uses current documents/activities, not merely earlier receipts.
    await query(
      "UPDATE employee_files SET data=JSON_REMOVE(data,'$.employeeDocuments.\"5\".fileId') WHERE id=?",
      [official.file.id],
    );
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(400);
    await query(
      "UPDATE employee_files SET data=JSON_SET(data,'$.employeeDocuments.\"5\".fileId','test-fixture-5') WHERE id=?",
      [official.file.id],
    );
    await query("UPDATE onboarding SET data=JSON_SET(data,'$.task2',false) WHERE id=?", [
      plan.id,
    ]);
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(400);
    await query("UPDATE onboarding SET data=JSON_SET(data,'$.task2',true) WHERE id=?", [
      plan.id,
    ]);
    const beforeInvalid = await getPlan(plan.id);
    expect(
      (
        await action(plan.id, "evaluate", {
          data: { ...evaluation, kpis: [{ ...evaluation.kpis[0], weight: 50 }] },
        })
      ).status(),
    ).toBe(400);
    expect((await getPlan(plan.id)).version).toBe(beforeInvalid.version);
    const evaluated = await action(plan.id, "evaluate", { data: evaluation });
    expect(evaluated.status(), await evaluated.text()).toBe(200);
    const savedEvaluation = (await evaluated.json()).data.probationEvaluation;
    expect(savedEvaluation.total).toBe(16);
    expect(savedEvaluation.kpis).toEqual(evaluation.kpis);
    const afterEvaluation = await getPlan(plan.id);
    expect(
      (
        await action(plan.id, "evaluate", { data: evaluation }, beforeInvalid.version)
      ).status(),
    ).toBe(409);
    expect((await getPlan(plan.id)).version).toBe(afterEvaluation.version);
    await login();
    expect(
      (
        await client.post("/api/public/probation-report/submit", {
          data: {
            token,
            reportCount: 1,
            data: { results: "Bổ sung kết quả mới" },
            consent: true,
          },
        })
      ).status(),
    ).toBe(409); // Reports are frozen after the department sends its assessment.
    expect((await action(plan.id, "decide", { data: decision })).status()).toBe(400);
    await login("manager");
    expect((await action(plan.id, "evaluate", { data: evaluation })).status()).toBe(409);
    await login();
    expect(
      (
        await action(plan.id, "hr-assess", {
          data: (({ kpis, ...data }) => data)(evaluation),
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await action(plan.id, "decide", { data: { ...decision, outcome: "terminated" } })
      ).status(),
    ).toBe(400);
    expect(
      (
        await action(plan.id, "decide", {
          data: { ...decision, effectiveDate: "2020-01-01" },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await action(plan.id, "decide", {
          data: { ...decision, effectiveDate: "2026-02-30" },
        })
      ).status(),
    ).toBe(400);
    expect((await action(plan.id, "decide", { data: decision }, 1)).status()).toBe(409);
    plan = await getPlan(plan.id);
    const edit = await client.put(`/api/records/onboarding/${plan.id}`, {
      data: {
        version: plan.version,
        data: {
          candidateId: official.candidate.id,
          planName: "QA Probation Plan",
          manager: "manager",
          startDate: "2026-01-01",
          task0: true,
          task2: true,
          task3: true,
          notes: "Theo dõi",
          probationReports: [],
          probationEvaluation: { recommendation: "fail" },
          probationHrAssessment: { recommendation: "fail", by: "Forged" },
        },
      },
    });
    expect(edit.status(), await edit.text()).toBe(200);
    expect((await edit.json()).data.probationReports).toHaveLength(1);
    expect((await getPlan(plan.id)).data.probationHrAssessment.by).not.toBe("Forged");
    expect(
      (await client.post("/api/public/probation-report", { data: { token } })).status(),
    ).toBe(200);
    // HR assessment uses the dedicated conclusion screen; decisions remain guarded by the API.
    await login("hr", browser);
    await page.goto("/onboardingEvaluations");
    await page.getByRole("button", { name: `Xem ${plan.code}`, exact: true }).click();
    await expect(page.getByText("Build module ? 60%", { exact: true })).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Xuất phiếu CSV (Excel)", exact: true })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`danh-gia-hoi-nhap-${plan.code}.csv`);
    const stream = await download.createReadStream();
    if (!stream) throw new Error("Missing CSV download stream");
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const csv = Buffer.concat(chunks).toString("utf8");
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("Build module");
    expect(csv).toContain('"80"');
    expect(csv).not.toContain(token);
    await page.getByRole("dialog").getByRole("button", { name: "Kết luận", exact: true }).click();
    const hrForm = page.getByRole("form", { name: "Đánh giá của phòng Nhân sự", exact: true });
    const choose = async (label: string, option: string) => {
      await hrForm.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("listbox", { name: label, exact: true }).getByRole("option", { name: option, exact: true }).click();
    };
    await choose("Kết quả công việc", "Đồng ý với đánh giá của đơn vị");
    await choose("Đánh giá năng lực", "Đồng ý");
    await choose("Đề xuất của bộ phận Nhân sự", "Ký hợp đồng chính thức");
    await hrForm.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true }).fill("Nhận xét độc lập từ HR");
    const saved = page.waitForResponse(response => response.url().endsWith("/probation/hr-assess") && response.request().method() === "POST");
    await hrForm.getByRole("button", { name: "Lưu đánh giá HR", exact: true }).click();
    expect((await saved).status()).toBe(200);
    expect((await getPlan(plan.id)).data.probationHrAssessment.comments).toBe("Nhận xét độc lập từ HR");
    expect((await action(plan.id, "decide", { data: { ...decision, reason: "" } })).status()).toBe(400);
    expect((await action(plan.id, "decide", { data: { ...decision, confirmed: false } })).status()).toBe(400);
    const decided = await action(plan.id, "decide", { data: decision });
    expect(decided.status(), await decided.text()).toBe(200);
    plan = await getPlan(plan.id);
    expect(plan.status).toBe("Kết thúc hội nhập");
    expect(plan.data.probationDecision.outcome).toBe("official");
    expect(plan.data.probationReportTokenHash).toBeUndefined();
    expect((await action(plan.id, "decide", { data: decision })).status()).toBe(409);
    expect(
      (
        await client.post("/api/public/probation-report/submit", {
          data: { token, reportCount: 2, data: report, consent: true },
        })
      ).status(),
    ).toBe(409);
    const result = await (
      await client.post("/api/public/probation-report", { data: { token } })
    ).json();
    expect(result.decision.reason).toBeUndefined();
    expect(result.probationEvaluation).toBeUndefined();
    expect(result.probationHrAssessment).toBeUndefined();
    expect(result.state).toBe("Nhân viên chính thức");
    expect((await client.delete(`/api/records/onboarding/${plan.id}`)).status()).toBe(
      400,
    );
    const history = await (
      await client.get(`/api/records/onboarding/${plan.id}/history`)
    ).json();
    expect(history.some((h: any) => h.action === "decide_probation")).toBe(true);
    // Workflow events are stored even though the bell only lists new application alerts.
    const notifications = await query<any[]>("SELECT record_id,title FROM notifications WHERE record_id=?", [plan.id]);
    expect(
      notifications.some(
        (n: any) => n.record_id === plan.id && n.title.includes("nhân viên chính thức"),
      ),
    ).toBe(true);
    // Same candidate cannot obtain a second final outcome via another plan.
    const duplicate = await create("onboarding", {
      planName: "QA Duplicate Plan",
      candidateId: official.candidate.id,
      manager: "manager",
      startDate: "2026-01-01",
      task0: true,
      task2: true,
      task3: true,
    });
    await query(
      "UPDATE onboarding SET data=JSON_SET(data,'$.handovers',CAST(? AS JSON),'$.probationReports',CAST(? AS JSON),'$.probationEvaluation',CAST(? AS JSON)) WHERE id=?",
      [
        JSON.stringify({
          equipment: { status: "received" },
          account: { status: "received" },
        }),
        JSON.stringify([{ results: "fixture" }]),
        JSON.stringify({ ...evaluation, reportCount: 1, at: "2026-01-01T00:00:00Z" }),
        duplicate.id,
      ],
    );
    expect(
      (
        await action(duplicate.id, "hr-assess", {
          data: (({ kpis, ...data }) => data)(evaluation),
        })
      ).status(),
    ).toBe(200);
    expect((await action(duplicate.id, "decide", { data: decision })).status()).toBe(409);
    const failed = await fixture("QA Probation Failed");
    expect(
      (await action(failed.plan.id, "report", { data: report, consent: true })).status(),
    ).toBe(201);
    await login("interviewer");
    expect(
      (
        await client.post(
          `/api/records/onboarding/${failed.plan.id}/probation/evaluate`,
          { data: { version: 1, data: evaluation } },
        )
      ).status(),
    ).toBe(403);
    await login("manager");
    await login("manager", browser);
    await page.goto("/onboarding");
    await page
      .getByRole("button", { name: `Xem ${failed.plan.code}`, exact: true })
      .click();
    expect(
      (
        await action(failed.plan.id, "evaluate", {
          data: { ...evaluation, recommendation: "fail" },
        })
      ).status(),
    ).toBe(200);
    await page.reload();
    // Reload restores the manager's open assessment from the URL.
    await expect(
      page.getByRole("heading", { name: "Kết quả phòng ban", exact: true }),
    ).toBeVisible();
    expect((await getPlan(failed.plan.id)).data.probationEvaluation.recommendation).toBe(
      "fail",
    );
    await login();
    expect(
      (
        await action(failed.plan.id, "hr-assess", {
          data: { ...(({ kpis, ...data }) => data)(evaluation), recommendation: "fail" },
        })
      ).status(),
    ).toBe(200);
    const terminated = await action(failed.plan.id, "decide", {
      data: { ...decision, outcome: "terminated", reason: "Không đạt yêu cầu công việc" },
    });
    expect(terminated.status()).toBe(200);
    expect((await terminated.json()).status).toBe("Chấm dứt hội nhập");
    const outside = await fixture(
      "QA Probation Outside",
      "Phòng Nghiên cứu - phát triển",
    );
    await login("manager");
    expect(
      (
        await client.post(
          `/api/records/onboarding/${outside.plan.id}/probation/evaluate`,
          { data: { version: 1, data: evaluation } },
        )
      ).status(),
    ).toBe(403);
    await login();
    const pending = await fixture("QA Probation Tokens");
    await query(
      "UPDATE onboarding SET data=JSON_REMOVE(data,'$.probationWorkflowVersion','$.probationReports') WHERE id=?",
      [pending.plan.id],
    );
    expect(
      (await action(pending.plan.id, "report", { data: report, consent: true })).status(),
    ).toBe(400);
    const first = await sendRequest(pending.plan.id),
      second = await sendRequest(pending.plan.id);
    expect(
      (
        await client.post("/api/public/probation-report", { data: { token: first } })
      ).status(),
    ).toBe(410);
    await query(
      "UPDATE onboarding SET data=JSON_SET(data,'$.probationReportExpiresAt',?) WHERE id=?",
      [new Date(Date.now() - 1000).toISOString(), pending.plan.id],
    );
    expect(
      (
        await client.post("/api/public/probation-report", { data: { token: second } })
      ).status(),
    ).toBe(410);
    expect(
      (
        await client.post("/api/public/probation-report/submit", {
          data: { token: second, reportCount: 0, data: report, consent: true },
        })
      ).status(),
    ).toBe(410);
    expect((await getPlan(pending.plan.id)).data.probationWorkflowVersion).toBe(1);
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" }).catch(() => undefined);
    for (const { id, module } of fixtures.reverse()) {
      await query("DELETE FROM mail_outbox WHERE record_id=?", [id]);
      await query("DELETE FROM notifications WHERE record_id=?", [id]);
      await query("DELETE FROM audit_logs WHERE record_id=?", [id]);
      await query(`DELETE FROM ${recordTable(module)} WHERE id=?`, [id]);
    }
    for (const session of new Set(sessions.values())) await session.dispose();
    await browser.dispose();
    for (const server of servers)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    await smtp.close();
  }
});
