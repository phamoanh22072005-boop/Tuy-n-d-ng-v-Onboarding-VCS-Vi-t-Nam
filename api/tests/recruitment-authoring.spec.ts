import { test, expect, request as requestFactory } from "@playwright/test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import "../config/load-env.js";
import { recordTable } from "../database/record-tables.mjs";
import { recruitmentProgress, jobDraftFromDescription } from "../shared/domain";
test("proposal approval through plan JD publishing and exact-link progress", async ({
  page,
}) => {
  if (process.env.SEED_DEMO !== "true" || process.env.NODE_ENV === "production")
    throw new Error("Development demo DB required");
  const { createApp } = await import("../app");
  const { query } = await import("../database/mysql");
  const server: Server = await new Promise((resolve) => {
    const s = createApp().listen(0, "127.0.0.1", () => resolve(s));
  });
  const client = await requestFactory.newContext({
    baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    extraHTTPHeaders: { "X-VCS-Request": "1" },
  });
  const fixtures: { id: string; module: string }[] = [];
  const fileIds: string[] = [];
  const login = async (username: string) => {
    const r = await client.post("/api/auth/login", {
      data: { username, password: "Vcs@2026Demo!" },
    });
    expect(r.status(), await r.text()).toBe(200);
  };
  const create = async (module: string, data: object, status?: string) => {
    const r = await client.post(`/api/records/${module}`, { data: { data, status } });
    expect(r.status(), await r.text()).toBe(201);
    const record = await r.json();
    fixtures.push({ id: record.id, module });
    return record;
  };
  const transition = async (record: any, action: string) => {
    const r = await client.post(`/api/records/${record.module}/${record.id}/transition`, {
      data: { action, version: record.version },
    });
    expect(r.status(), await r.text()).toBe(200);
    return r.json();
  };
  try {
    await login("admin");
    const roles = await (await client.get("/api/roles")).json();
    const rawDirector = roles.find((r: any) => r.code === "DIRECTOR");
    expect(typeof rawDirector.active).toBe("boolean");
    const director = rawDirector;
    const changed = structuredClone(director);
    changed.permissions.jobs = { ...changed.permissions.jobs, edit: !changed.permissions.jobs?.edit };
    try {
      const saved = await client.put("/api/roles/DIRECTOR", { data: changed });
      expect(saved.status(), await saved.text()).toBe(200);
      const updatedRoles = await (await client.get("/api/roles")).json();
      expect(updatedRoles.find((r: any) => r.code === "DIRECTOR").permissions.jobs.edit).toBe(changed.permissions.jobs.edit);
    } finally {
      const restored = await client.put("/api/roles/DIRECTOR", { data: director });
      expect(restored.status(), await restored.text()).toBe(200);
    }
    await login("hr");
    const position = await create("positions", {
      name: `QA Role ${Date.now()}`,
      department: "Phòng Công nghệ",
      level: "Nhân viên",
    });
    const other = await create("positions", {
      name: "QA Other Role",
      department: "Phòng Công nghệ",
      level: "Nhân viên",
    });
    await login("manager");
    const positionChoices = await client.get("/api/records/proposals/form-options");
    expect(positionChoices.status()).toBe(200);
    expect((await positionChoices.json()).refs.positions.some((r: any) => r.id === position.id)).toBe(true);
    let proposal = await create("proposals", {
      name: "QA Proposal",
      positionId: position.id,
      department: position.data.department,
      reason: "Need staffing",
      quantity: 2,
      neededDate: "2027-01-01",
      description: "Build modules",
      workingHours: "Giờ hành chính",
      experience: "3 years",
    });
    await login("hr");
    expect(
      (await (await client.get("/api/records/proposals")).json()).some(
        (r: any) => r.id === proposal.id,
      ),
    ).toBe(false);
    const options = await (await client.get("/api/records/plans/form-options")).json();
    expect(options.users.length).toBeGreaterThan(0);
    const planData = {
      name: "QA Plan",
      proposalId: proposal.id,
      owner: options.users[0].id,
      salaryMin: 11000000,
      salaryMax: 15000000,
      startDate: "2026-10-01",
      endDate: "2027-01-01",
      method: "Bên ngoài",
    };
    expect(
      (await client.post("/api/records/plans", { data: { data: planData } })).status(),
    ).toBe(403);
    await login("manager");
    proposal = await transition(proposal, "submit");
    await login("hr");
    const notifications = await (await client.get("/api/notifications")).json();
    expect(notifications.some((n: any) => n.record_id === proposal.id)).toBe(true);
    proposal = await transition(proposal, "approve");
    let plan = await create("plans", {
      ...planData,
      quantity: 999,
      department: "Forged",
      description: "Forged",
    });
    expect(plan.data.quantity).toBe(2);
    expect(plan.data.department).toBe(position.data.department);
    expect(plan.data.description).toBe("Build modules");
    const jdData = {
      name: "QA JD",
      positionId: position.id,
      department: position.data.department,
      planId: plan.id,
      duties: "Build modules",
      responsibilities: "Write tests",
      benefits: "Benefits",
      treatment: "Training",
      experience: "3 years",
    };
    plan = await transition(plan, "submit");
    await login("director");
    plan = await transition(plan, "approve");
    await login("hr");
    const jd = await create("jobDescriptions", jdData);
    expect(jd.data.planId).toBeUndefined();
    const jobData = {
      name: "QA Job",
      planId: plan.id,
      ...jobDraftFromDescription(jd.data),
      jobDescriptionId: jd.id,
      endDate: "2027-01-01",
    };
    expect(
      (
        await client.post("/api/records/jobs", {
          data: { data: { ...jobData, positionId: other.id } },
        })
      ).status(),
    ).toBe(400);
    const job = await create("jobs", jobData, "Đang đăng tuyển");
    expect(
      (await (await client.get("/api/public/jobs")).json()).some(
        (r: any) => r.id === job.id,
      ),
    ).toBe(true);
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      const response = await client.fetch(new URL(req.url()).pathname, {
        method: req.method(),
        ...(req.postDataBuffer() ? { data: req.postDataBuffer()! } : {}),
        headers: {
          ...(req.headers()["content-type"]
            ? { "Content-Type": req.headers()["content-type"] }
            : {}),
        },
      });
      await route.fulfill({
        status: response.status(),
        contentType: "application/json",
        body: await response.text(),
      });
    });
    // BUG_04/05: salary/date ranges share a row, and obsolete fields stay hidden.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/plans");
    await page.getByRole("button", { name: "Thêm kế hoạch", exact: true }).click();
    const planDialog = page.getByRole("dialog");
    await expect(planDialog.getByText("Vị trí tuyển dụng khác", { exact: true })).toHaveCount(0);
    for (const [from, to] of [["salaryMin", "salaryMax"], ["startDate", "endDate"], ["applicationStart", "applicationEnd"]]) {
      const left = await planDialog.locator(`input[name="${from}"]`).boundingBox();
      const right = await planDialog.locator(`input[name="${to}"]`).boundingBox();
      expect(left).not.toBeNull();
      expect(right).not.toBeNull();
      expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
      expect(right!.x).toBeGreaterThan(left!.x);
    }
    await planDialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await page.goto("/jobs");
    await page.getByRole("button", { name: "Thêm tin tuyển dụng", exact: true }).click();
    await page.getByRole("button", { name: "Vị trí tuyển dụng", exact: true }).click();
    await page
      .getByRole("listbox", { name: "Vị trí tuyển dụng", exact: true })
      .getByRole("option", { name: new RegExp(position.code) })
      .click();
    await expect(
      page.getByRole("textbox", { name: "Chi tiết công việc *", exact: true }),
    ).toHaveValue("Build modules\nWrite tests");
    await expect(page.getByRole("textbox", { name: "JD/JS", exact: true })).toHaveValue(`${jd.code} · ${jd.data.name}`);
    await expect(page.getByRole("textbox", { name: "JD/JS", exact: true })).toHaveAttribute("readonly", "");
    await expect(
      page.getByRole("textbox", { name: "Quyền lợi *", exact: true }),
    ).toHaveValue("Benefits\nTraining");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đóng", exact: true })
      .click();
    // BUG_01/11: public applicants cannot select/forge a campaign or skip screening.
    const uploaded = await client.post("/api/public/files", {
      multipart: { file: { name: "sheet-regression.pdf", mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF") } },
    });
    expect(uploaded.status(), await uploaded.text()).toBe(200);
    const file = await uploaded.json();
    fileIds.push(file.id);
    const applied = await client.post("/api/public/apply", {
      data: { jobId: job.id, fileToken: file.token, consent: true, data: {
        name: "Sheet regression applicant", email: `sheet-${Date.now()}@example.invalid`,
        phone: "0909999556", birthDate: "1998-01-01", gender: "Nam", address: "Test",
        cvFile: file.id, planId: other.id,
      } },
    });
    expect(applied.status(), await applied.text()).toBe(201);
    const receipt = await applied.json();
    const submitted = (await (await client.get("/api/records/candidates")).json())
      .find((r: any) => r.code === receipt.code);
    expect(submitted).toBeTruthy();
    fixtures.push({ id: submitted.id, module: "candidates" });
    expect(submitted.status).toBe("Chờ sàng lọc");
    expect(submitted.data.planId).toBe(plan.id);
    const candidate = await create("candidates", {
      planId: plan.id,
      name: "QA Linked Candidate",
      position: "Temporary",
      department: position.data.department,
      phone: "0909999555",
      email: "authoring@example.invalid",
      birthDate: "1998-01-01",
      gender: "Nam",
      address: "Test",
    });
    expect(candidate.data.position).toBe(position.data.name);
    const dashboard = await (await client.get("/api/dashboard")).json();
    const summary = recruitmentProgress(plan, dashboard.records);
    expect(summary.jobs).toBe(1);
    expect(summary.candidates).toBe(2);
    expect(summary.remaining).toBe(2);
    expect((await client.delete(`/api/records/jobDescriptions/${jd.id}`)).status()).toBe(
      400,
    );
    expect((await client.delete(`/api/records/positions/${position.id}`)).status()).toBe(
      400,
    );
  } finally {
    for (const { id, module } of fixtures.reverse()) {
      for (const table of ["mail_outbox", "notifications", "audit_logs"])
        await query(`DELETE FROM ${table} WHERE record_id=?`, [id]);
      await query(`DELETE FROM ${recordTable(module)} WHERE id=?`, [id]);
    }
    for (const id of fileIds) {
      const files = await query<any[]>("SELECT stored_name FROM files WHERE id=?", [id]);
      const { unlink } = await import("node:fs/promises");
      const { uploadDir } = await import("../config/env");
      const path = await import("node:path");
      for (const file of files) await unlink(path.join(uploadDir, file.stored_name)).catch(() => {});
      await query("DELETE FROM files WHERE id=?", [id]);
    }
    await client.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

