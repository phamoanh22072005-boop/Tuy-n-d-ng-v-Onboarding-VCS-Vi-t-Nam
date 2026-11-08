import { test, expect } from "@playwright/test";
const headers = { "X-VCS-Request": "1" };
async function login(page: any, username = "hr") {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: /một ngày tốt lành/ })).toBeVisible();
}
test("dashboard, navigation, form validation and responsive layout", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await expect(page.getByText("Tổng hồ sơ ứng viên", { exact: true })).toBeVisible();
  await page.screenshot({ path: "docs/dashboard-desktop.png", fullPage: true });
  await page.getByRole("link", { name: "Hồ sơ ứng viên", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Hồ sơ ứng viên", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Thêm ứng viên", exact: true }).click();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByText("Họ và tên là bắt buộc")).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Tìm kiếm ứng viên", exact: true })
    .fill("Nguyễn Minh Anh");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: /Xem UV-/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Đánh giá AI", exact: true }).click();
  await expect(page.getByText("Chưa kết nối dịch vụ đánh giá CV bằng AI")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đóng", exact: true })
    .last()
    .click();
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: /một ngày tốt lành/ })).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({ path: "docs/dashboard-mobile.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("RBAC, workflow transitions, invalid states and optimistic concurrency", async ({
  request,
}) => {
  const unauth = await request.get("/api/records/candidates");
  expect(unauth.status()).toBe(401);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "manager", password: "Vcs@2026Demo!" },
  });
  expect((await request.get("/api/records/users")).status()).toBe(403);
  const choices = await (await request.get("/api/records/proposals/form-options")).json();
  expect(choices.refs.positions.length).toBeGreaterThan(0);
  const data = {
    name: "Đề xuất kiểm thử",
    positionId: choices.refs.positions[0].id,
    department: "Phòng Công nghệ",
    position: "Frontend Developer",
    reason: "Kiểm thử quy trình",
    quantity: 1,
    neededDate: "2026-11-01",
    description: "Kiểm thử",
    workingHours: "Giờ hành chính",
  };
  const response = await request.post("/api/records/proposals", {
    headers,
    data: { data },
  });
  expect(response.status()).toBe(201);
  const r = await response.json();
  try {
    const wrongApproval = await request.post(
      `/api/records/proposals/${r.id}/transition`,
      {
        headers,
        data: { action: "approve", version: r.version },
      },
    );
    expect(wrongApproval.status()).toBe(403);
    const sent = await request.post(`/api/records/proposals/${r.id}/transition`, {
      headers,
      data: { action: "submit", version: r.version },
    });
    expect(sent.status()).toBe(200);
    expect((await sent.json()).status).toBe("Chờ phê duyệt");
    expect(
      (
        await request.put(`/api/records/proposals/${r.id}`, {
          headers,
          data: { data, version: 2 },
        })
      ).status(),
    ).toBe(400);
    await request.post("/api/auth/login", {
      headers,
      data: { username: "hr", password: "Vcs@2026Demo!" },
    });
    expect(
      (
        await request.post(`/api/records/proposals/${r.id}/transition`, {
          headers,
          data: { action: "revision", version: 2 },
        })
      ).status(),
    ).toBe(400);
    const revised = await request.post(`/api/records/proposals/${r.id}/transition`, {
      headers,
      data: {
        action: "revision",
        version: 2,
        reason: "Bổ sung mô tả công việc",
      },
    });
    expect(revised.status()).toBe(200);
    await request.post("/api/auth/login", {
      headers,
      data: { username: "manager", password: "Vcs@2026Demo!" },
    });
    expect(
      (
        await request.put(`/api/records/proposals/${r.id}`, {
          headers,
          data: { data, version: 2 },
        })
      ).status(),
    ).toBe(409);
    const updated = await request.put(`/api/records/proposals/${r.id}`, {
      headers,
      data: { data, version: 3 },
    });
    expect(updated.status()).toBe(200);
  } finally {
    await request.post("/api/auth/login", {
      headers,
      data: { username: "manager", password: "Vcs@2026Demo!" },
    });
    await request.delete(`/api/records/proposals/${r.id}`, { headers });
    const { query } = await import("../database/mysql");
    await query("DELETE FROM notifications WHERE record_id=?", [r.id]);
    await query("DELETE FROM audit_logs WHERE record_id=?", [r.id]);
    await query("DELETE FROM recruitment_proposals WHERE id=? AND module='proposals'", [r.id]);
  }
});
test("public job application with actual PDF upload, duplicate detection and email blocker", async ({
  request,
  page,
}) => {
  await page.goto("/careers");
  await expect(page.getByRole("heading", { name: "Cơ hội dành cho bạn" })).toBeVisible();
  await page.screenshot({ path: "docs/careers-desktop.png", fullPage: true });
  const jobs = await (await request.get("/api/public/jobs")).json();
  expect(jobs.length).toBeGreaterThan(0);
  const up = await request.post("/api/public/files", {
    headers,
    multipart: {
      file: {
        name: "cv-test.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF"),
      },
    },
  });
  expect(up.status()).toBe(200);
  const file = await up.json();
  const data = {
    name: "Ứng viên kiểm thử",
    phone: "0909999888",
    email: "qa@example.com",
    birthDate: "1997-01-01",
    gender: "Nam",
    address: "Hà Nội",
    cvFile: file.id,
  };
  const applied = await request.post("/api/public/apply", {
    headers,
    data: { jobId: jobs[0].id, data, fileToken: file.token, consent: true },
  });
  expect(applied.status()).toBe(201);
  expect(
    (
      await request.post("/api/public/apply", {
        headers,
        data: { jobId: jobs[0].id, data, fileToken: file.token, consent: true },
      })
    ).status(),
  ).toBe(400);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "hr", password: "Vcs@2026Demo!" },
  });
  const duplicate = await request.post("/api/records/candidates", {
    headers,
    data: {
      data: {
        ...data,
        cvFile: undefined,
        position: jobs[0].data.position,
        department: jobs[0].data.department,
      },
      status: "Không phù hợp",
    },
  });
  expect(duplicate.status()).toBe(201);
  const d = await duplicate.json();
  const list = await (await request.get("/api/records/candidates")).json();
  expect(
    list
      .filter((r: any) => r.data.email === "qa@example.com")
      .every((r: any) => r.duplicate),
  ).toBe(true);
  const mail = await request.post(`/api/records/candidates/${d.id}/mail`, {
    headers,
    data: { kind: "rejection" },
  });
  expect(mail.status()).toBe(503);
  expect((await mail.json()).message).toContain("cấu hình SMTP");
  for (const c of list.filter((r: any) => r.data.email === "qa@example.com"))
    await request.delete(`/api/records/candidates/${c.id}`, { headers });
});
test("all HR module screens render; admin permission editor renders", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  for (const key of [
    "proposals",
    "plans",
    "positions",
    "jobDescriptions",
    "jobs",
    "candidates",
    "interviews",
    "evaluations",
    "offers",
    "employeeFiles",
    "onboarding",
    "documents",
    "reports",
  ]) {
    await page.goto("/" + key);
    await expect(page.locator(".page-head h1")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    await expect(page.locator("main .error-box")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await login(page, "admin");
  await page.goto("/roles");
  await expect(page.getByRole("heading", { name: "Vai trò & phân quyền" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lưu phân quyền" })).toBeVisible();
  expect(errors).toEqual([]);
});
test("refactor regression: privacy, interviewer scope, status validation, atomic updates and unknown API", async ({
  request,
}) => {
  expect((await request.get("/api/unknown")).status()).toBe(404);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "hr", password: "Vcs@2026Demo!" },
  });
  const candidates = await (await request.get("/api/records/candidates")).json();
  const selected = candidates.find((r: any) => r.status === "Lên lịch phỏng vấn");
  expect(selected).toBeTruthy();
  const body = {
    candidateId: selected.id,
    interviewer: "Phạm Minh Tuấn",
    interviewerEmail: "interviewer@vcs.local",
    round: "Vòng 1",
    format: "Trực tiếp",
    scheduledAt: "2026-10-10T09:00",
  };
  const invalid = await request.post("/api/records/interviews", {
    headers,
    data: { data: body, status: "Đã gửi thư mời" },
  });
  expect(invalid.status()).toBe(400);
  const created = await request.post("/api/records/interviews", {
    headers,
    data: { data: body },
  });
  expect(created.status()).toBe(201);
  const interview = await created.json();
  expect(interview.data.phone).toBeUndefined();
  expect(interview.data.birthDate).toBeUndefined();
  expect(interview.data.cvFile).toBeUndefined();
  expect(
    (
      await request.put(`/api/records/interviews/${interview.id}`, {
        headers,
        data: { data: body },
      })
    ).status(),
  ).toBe(400);
  const history = await (
    await request.get(`/api/records/interviews/${interview.id}/history`)
  ).json();
  expect(history.some((h: any) => h.action === "create")).toBe(true);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "interviewer", password: "Vcs@2026Demo!" },
  });
  const scopedInterviews = await (await request.get("/api/records/interviews")).json();
  const scopedCandidates = await (await request.get("/api/records/candidates")).json();
  const assigned = new Set(
    scopedInterviews
      .filter((r: any) => r.status !== "Đã hủy")
      .map((r: any) => r.data.candidateId),
  );
  expect(scopedCandidates.every((r: any) => assigned.has(r.id))).toBe(true);
  expect(scopedCandidates.length).toBeLessThan(candidates.length);
  const dashboard = await (await request.get("/api/dashboard")).json();
  expect(
    dashboard.records
      .filter((r: any) => r.module === "interviews")
      .every((r: any) => r.data.cvFile === undefined),
  ).toBe(true);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "hr", password: "Vcs@2026Demo!" },
  });
  await request.delete(`/api/records/interviews/${interview.id}`, { headers });
  const jobs = await (await request.get("/api/public/jobs")).json();
  expect(
    jobs.every((r: any) => r.createdBy === null && r.data.approvedBy === undefined),
  ).toBe(true);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "admin", password: "Vcs@2026Demo!" },
  });
  const missing = await request.delete("/api/records/users/2147483000", { headers });
  expect(missing.status()).toBe(404);
  const username = `qa_structure_${Date.now()}`;
  const userBody = {
    username,
    name: "QA structure",
    email: `${username}@example.com`,
    department: "Phòng Công nghệ",
    role: "HR",
    password: "StrongQaPassword1!",
    confirmPassword: "StrongQaPassword1!",
  };
  const userCreated = await request.post("/api/records/users", {
    headers,
    data: { data: userBody },
  });
  expect(userCreated.status()).toBe(201);
  const { id } = await userCreated.json();
  try {
    const updated = await request.put(`/api/records/users/${id}`, {
      headers,
      data: {
        data: {
          ...userBody,
          name: "QA updated",
          password: "UpdatedQaPassword2!",
          confirmPassword: "UpdatedQaPassword2!",
        },
      },
    });
    expect(updated.status()).toBe(200);
    expect(
      (
        await request.post("/api/auth/login", {
          headers,
          data: { username, password: "UpdatedQaPassword2!" },
        })
      ).status(),
    ).toBe(200);
  } finally {
    await request.post("/api/auth/login", {
      headers,
      data: { username: "admin", password: "Vcs@2026Demo!" },
    });
    await request.delete(`/api/records/users/${id}`, { headers });
  }
});
