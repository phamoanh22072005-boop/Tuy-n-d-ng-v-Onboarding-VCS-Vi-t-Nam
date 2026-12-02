import { test, expect } from "@playwright/test";

for (const role of ["HR", "DEPT_MANAGER", "ADMIN"]) {
  for (const width of [1440, 390]) {
    test(`${role} draft visibility, totals, filters and direct links at ${width}px (mocked API)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      const records = [
        { id: "not-started", data: {} },
        { id: "draft", data: { probationEvaluationDraft: { formVersion: 2 } } },
        { id: "legacy", data: { probationHrAssessmentDraft: { comments: "Legacy HR note" } } },
        { id: "pending", data: { probationEvaluation: { formVersion: 2 } } },
        { id: "concluded", data: { probationDecision: { outcome: "official" } } },
      ].map(record => ({
        ...record, code: `HN-${record.id}`, module: "onboarding", version: 1,
        status: "Đang hội nhập", createdBy: 1,
        data: { name: record.id, managerId: 1, department: "IT", ...record.data },
      }));
      let draftsOnly = false;
      await page.route("**/api/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ json: {
          user: { id: 1, name: role, role, department: "IT" },
          permissions: { onboarding: { view: true, edit: !(role === "HR" && width === 390) } },
        } });
        const rows = draftsOnly ? records.slice(0, 3) : records;
        return route.fulfill({ json: path.endsWith("/records/onboarding") ? rows : path.endsWith("/dashboard") ? { records: rows } : [] });
      });
      // Deliberately return drafts from the mocked API to verify the UI's defensive filtering.
      await page.goto("/onboardingEvaluations?id=draft&mode=view");
      if (role !== "HR") {
        await expect(page.getByRole("dialog")).toHaveCount(1);
        await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).first().click();
      }
      const metrics = page.getByRole("region", { name: "Thống kê đánh giá hội nhập", exact: true });
      const status = page.getByRole("combobox", { name: "Lọc trạng thái đánh giá hội nhập", exact: true });
      await expect(metrics.getByRole("button", { name: `Tổng phiếu đánh giá: ${role === "HR" ? 2 : 5}`, exact: true })).toBeVisible();
      if (role === "HR") {
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(page.locator("tbody tr")).toHaveCount(2);
        await expect(page.getByText("2 / 2 kế hoạch hội nhập", { exact: true })).toBeVisible();
        await expect(status.locator("option")).toHaveText(["Tất cả", "Chờ kết luận", "Đã kết luận"]);
        await expect(metrics.getByRole("button", { name: /^Nháp:/ })).toHaveCount(0);
        for (const id of ["draft", "not-started", "legacy"])
          await expect(page.getByRole("button", { name: `Xem HN-${id}`, exact: true })).toHaveCount(0);
        await metrics.getByRole("button", { name: "Chờ kết luận: 1", exact: true }).click();
        await expect(status).toHaveValue("pending");
        await expect(page.locator("tbody tr")).toHaveCount(1);
        await status.selectOption("all");
        await page.getByRole("textbox", { name: "Tìm nhân viên hội nhập", exact: true }).fill("draft");
        await expect(page.getByText("Không có nhân viên phù hợp bộ lọc", { exact: true })).toBeVisible();
        await page.getByRole("textbox", { name: "Tìm nhân viên hội nhập", exact: true }).fill("");
        await page.screenshot({ path: `../test-results/hr-hide-drafts/hr-${width}.png`, fullPage: true });
        draftsOnly = true;
        await page.getByRole("button", { name: "Tải lại", exact: true }).click();
        await expect(metrics.getByRole("button", { name: "Tổng phiếu đánh giá: 0", exact: true })).toBeVisible();
        await expect(page.getByText("Chưa có kế hoạch hội nhập để đánh giá", { exact: true })).toBeVisible();
      } else {
        await expect(status.locator("option")).toHaveText(["Tất cả", "Nháp", "Chờ kết luận", "Đã kết luận"]);
        await metrics.getByRole("button", { name: "Nháp: 3", exact: true }).click();
        await expect(status).toHaveValue("draft");
        await expect(page.locator("tbody tr")).toHaveCount(3);
        await expect(page.getByRole("button", { name: "Sửa HN-draft", exact: true })).toBeVisible();
      }
    });
  }
}

for (const role of ["DEPT_MANAGER", "DEPT_MANAGER_SENT", "HR", "ADMIN", "DIRECTOR"])
  test(`dedicated onboarding evaluation page exposes appropriate ${role} actions (mocked API)`, async ({
    page,
  }) => {
    const assessment: any = {
      formVersion: 2,
      reportCount: 1,
      version: 2,
      by: "Trưởng phòng",
      at: "2026-10-01T00:00:00Z",
      recommendation: "pass",
      total: 8,
      ratings: Array.from({ length: 5 }, (_, i) => ({
        score: 8,
        completion: i === 4 ? "yes" : "good",
      })),
    };
    const plan = {
      id: "plan",
      code: "HN-ROLE",
      module: "onboarding",
      version: 3,
      status: "Đang hội nhập",
      data: {
        name: "Nhân viên kiểm thử",
        planName: "Kế hoạch kiểm thử",
        department: "IT",
        position: "Kỹ sư",
        probationWorkflowVersion: 1,
        probationReports: [
          {
            id: "r",
            at: "2026-10-01",
            source: "employee-link",
            results: "Kết quả công việc",
          },
        ],
        ...(["HR", "ADMIN", "DEPT_MANAGER_SENT"].includes(role)
          ? { probationEvaluation: assessment }
          : { probationEvaluationDraft: { formVersion: 2 } }),
      },
    };
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const reply = (json: any) => route.fulfill({ json });
      if (path.endsWith("/auth/me"))
        return reply({
          user: {
            id: 1,
            name: role,
            role: role === "DEPT_MANAGER_SENT" ? "DEPT_MANAGER" : role,
            department: "IT",
          },
          permissions: { onboarding: { view: true, edit: role !== "DIRECTOR" } },
        });
      if (path.endsWith("/dashboard")) return reply({ records: [plan] });
      if (path.endsWith("/records/onboarding")) return reply([plan]);
      if (path.endsWith("/employee-info")) return reply({});
      return reply([]);
    });
    await page.goto("/onboardingEvaluations");
    await expect(
      page
        .getByRole("navigation")
        .getByRole("link", { name: "Đánh giá hội nhập", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Đánh giá hội nhập", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Tìm nhân viên hội nhập", { exact: true }).fill("nhan vien");
    await expect(
      page.getByRole("button", { name: "Xem HN-ROLE", exact: true }),
    ).toBeVisible();
    if (role === "DEPT_MANAGER") {
      await page.getByLabel("Lọc trạng thái đánh giá hội nhập").selectOption("pending");
      await expect(
        page.getByText("Không có nhân viên phù hợp bộ lọc", { exact: true }),
      ).toBeVisible();
      await page.getByLabel("Lọc trạng thái đánh giá hội nhập").selectOption("all");
      await page.screenshot({
        path: "test-results/onboarding-evaluations-page.png",
        fullPage: true,
      });
    }
    await page.getByRole("button", { name: "Xem HN-ROLE", exact: true }).click();
    await expect(page).toHaveURL(/onboardingEvaluations\?id=plan/);
    await expect(page.getByRole("dialog").getByRole("button", { name: "Kết luận", exact: true })).toHaveCount(["HR", "ADMIN"].includes(role) ? 1 : 0);
    if (role === "DEPT_MANAGER_SENT") {
      await expect(
        page.getByText(
          "Đã gửi HR. Đánh giá Trưởng phòng và báo cáo đợt này đã khóa sửa.",
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sửa HN-ROLE", exact: true }),
      ).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(
        0,
      );
    }
    if (!["DIRECTOR", "DEPT_MANAGER_SENT"].includes(role)) {
      await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toHaveCount(0);
      if (["HR", "ADMIN"].includes(role)) {
        await page.getByRole("dialog").getByRole("button", { name: "Kết luận", exact: true }).click();
        await expect(page.getByRole("dialog")).toHaveCount(1);
        await expect(page.getByRole("form", { name: "Đánh giá của đơn vị / quản lý trực tiếp", exact: true })).toHaveCount(0);
      } else {
        await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();
        await page.getByRole("button", { name: "Sửa HN-ROLE", exact: true }).click();
      }
    }
    if (role === "DEPT_MANAGER") {
      await expect(
        page.getByRole("button", { name: "Lưu và gửi HR", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Gửi yêu cầu báo cáo hội nhập", exact: true }),
      ).toHaveCount(0);
    } else if (["HR", "ADMIN"].includes(role)) {
      await expect(page.getByRole("tab", { name: "Đánh giá Phòng nhân sự", exact: true })).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(
        0,
      );
    } else {
      await expect(page.getByRole("button", { name: /^Lưu đánh giá/ })).toHaveCount(0);
    }
    await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).first().click();
    await expect(page).toHaveURL(/onboardingEvaluations$/);
  });

for (const kind of ["INTERVIEWER", "HR_NO_VIEW"])
  test(`evaluation menu and route deny ${kind} even with edit permission (mocked API)`, async ({
    page,
  }) => {
    let readRequests = 0;
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/auth/me"))
        return route.fulfill({
          json: {
            user: { id: 1, name: kind, role: kind === "HR_NO_VIEW" ? "HR" : kind },
            permissions: { onboarding: { view: kind !== "HR_NO_VIEW", edit: true } },
          },
        });
      if (path.endsWith("/dashboard")) return route.fulfill({ json: { records: [] } });
      if (path.endsWith("/records/onboarding")) readRequests++;
      return route.fulfill({ json: [] });
    });
    await page.goto("/onboardingEvaluations");
    await expect(
      page.getByText("Bạn không có quyền truy cập", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation")
        .getByRole("link", { name: "Đánh giá hội nhập", exact: true }),
    ).toHaveCount(0);
    expect(readRequests).toBe(0);
  });

test("empty evaluation list offers creating a new evaluation (mocked API)", async ({
  page,
}) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: { user: { id: 1, name: "Admin", role: "ADMIN" }, permissions: {} },
      });
    return route.fulfill({ json: path.endsWith("/dashboard") ? { records: [] } : [] });
  });
  await page.goto("/onboardingEvaluations");
  await expect(
    page.getByText("Chưa có kế hoạch hội nhập để đánh giá", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Thêm phiếu đánh giá", exact: true }),
  ).toBeVisible();
});
