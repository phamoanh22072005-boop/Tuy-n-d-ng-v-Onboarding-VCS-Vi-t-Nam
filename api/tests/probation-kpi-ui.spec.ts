import { test, expect } from "@playwright/test";
test("manager can add KPI rows in assessment without changing database", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("manager");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: /một ngày tốt lành/ })).toBeVisible();
  const record = {
    id: "test-kpi",
    code: "HN-KPI",
    module: "onboarding",
    status: "Đang hội nhập",
    version: 1,
    createdBy: 1,
    createdAt: "2026-10-10",
    data: {
      name: "KPI Employee",
      department: "Phòng Công nghệ",
      probationWorkflowVersion: 1,
      probationReports: [{ id: "report", results: "Report", at: "2026-10-10" }],
    },
  };
  await page.route("**/api/records/onboarding", (route) =>
    route.fulfill({ json: [record] }),
  );
  await page.route("**/api/records/onboarding/test-kpi/history", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Xem HN-KPI", exact: true }).click();
  await page.getByRole("button", { name: "Thêm KPI", exact: true }).click();
  await expect(page.getByText("KPI #1", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Chỉ tiêu", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xóa KPI #1", exact: true }).click();
  await expect(page.getByText("KPI #1", { exact: true })).toHaveCount(0);
});
