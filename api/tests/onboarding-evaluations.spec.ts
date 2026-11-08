import { test, expect } from "@playwright/test";

for (const role of ["DEPT_MANAGER", "DEPT_MANAGER_SENT", "HR", "DIRECTOR"])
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
        ...(["HR", "DEPT_MANAGER_SENT"].includes(role)
          ? { probationEvaluation: assessment }
          : {}),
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
      await page.getByLabel("Lọc bước đánh giá hội nhập").selectOption("hr");
      await expect(
        page.getByText("Không có nhân viên phù hợp bộ lọc", { exact: true }),
      ).toBeVisible();
      await page.getByLabel("Lọc bước đánh giá hội nhập").selectOption("all");
      await page.screenshot({
        path: "test-results/onboarding-evaluations-page.png",
        fullPage: true,
      });
    }
    await page.getByRole("button", { name: "Xem HN-ROLE", exact: true }).click();
    await expect(page).toHaveURL(/onboardingEvaluations\?id=plan/);
    if (role === "DEPT_MANAGER_SENT") {
      await expect(
        page.getByText(
          "Đã gửi HR. Đánh giá Trưởng phòng và báo cáo đợt này đã khóa sửa.",
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sửa HN-ROLE", exact: true }),
      ).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Gửi HR", exact: true })).toHaveCount(
        0,
      );
    }
    if (!["DIRECTOR", "DEPT_MANAGER_SENT"].includes(role)) {
      await expect(page.getByRole("button", { name: "Gửi HR", exact: true })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toHaveCount(0);
      await page.getByRole("button", { name: "Đóng đánh giá", exact: true }).click();
      await page.getByRole("button", { name: "Sửa HN-ROLE", exact: true }).click();
    }
    if (role === "DEPT_MANAGER") {
      await expect(
        page.getByRole("button", { name: "Gửi HR", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Gửi yêu cầu báo cáo hội nhập", exact: true }),
      ).toHaveCount(0);
    } else if (role === "HR") {
      await expect(
        page.getByRole("heading", { name: "Kết quả phòng ban", exact: true }),
      ).toBeVisible();
      await page
        .getByRole("tab", { name: "Đánh giá Phòng nhân sự", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Lưu đánh giá HR", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Gửi HR", exact: true })).toHaveCount(
        0,
      );
    } else {
      await expect(page.getByRole("button", { name: /^Lưu đánh giá/ })).toHaveCount(0);
    }
    await page.getByRole("button", { name: "Đóng đánh giá", exact: true }).click();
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

test("empty evaluation list explains that HR must create an onboarding plan (mocked API)", async ({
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
    page.getByRole("link", { name: "Quản lý kế hoạch hội nhập", exact: true }),
  ).toHaveAttribute("href", "/onboarding");
});
