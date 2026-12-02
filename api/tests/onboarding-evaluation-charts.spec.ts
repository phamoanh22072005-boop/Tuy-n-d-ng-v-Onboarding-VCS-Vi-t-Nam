import { test, expect } from "@playwright/test";

const department = {
  formVersion: 2, recommendation: "pass", reportCount: 1, at: "2026-01-01", version: 2,
};
const current = { probationWorkflowVersion: 1, probationReports: [{}], probationEvaluation: department };
const hr = {
  formVersion: 2, recommendation: "extend", reportCount: 1,
  departmentEvaluatedAt: "2026-01-01", departmentEvaluationVersion: 2,
};
const rows = [
  {}, { probationWorkflowVersion: 1 },
  { probationWorkflowVersion: 1, probationReports: [{}], probationEvaluationDraft: { recommendation: "fail" } },
  current, { ...current, probationHrAssessment: hr }, { probationDecision: { outcome: "official" } },
].map((data, index) => ({
  id: `chart-${index}`, code: `HN-CHART-${index}`, module: "onboarding", version: 1,
  status: "Đang hội nhập", data: { name: `Nhân viên biểu đồ ${index}`, department: "Phòng Công nghệ", ...data },
}));

for (const width of [1440, 390]) {
  test(`onboarding summary cards filter assessments and handle empty/error states at ${width}px (mocked API)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    let failed = false;
    let empty = false;
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/auth/me")) return route.fulfill({ json: {
        user: { id: 1, name: "Chart Admin", role: "ADMIN" }, permissions: { onboarding: { view: true, edit: true } },
      } });
      if (path.endsWith("/records/onboarding") && failed) return route.fulfill({ status: 500, json: { message: "Lỗi tải dữ liệu kiểm thử" } });
      return route.fulfill({ json: path.endsWith("/records/onboarding") ? (empty ? [] : rows) : path.endsWith("/dashboard") ? { records: rows } : [] });
    });
    await page.goto("/onboardingEvaluations");
    const metrics = page.getByRole("region", { name: "Thống kê đánh giá hội nhập", exact: true });
    await expect(metrics).toBeVisible();
    await expect(metrics.getByRole("button")).toHaveCount(4);
    const total = metrics.getByRole("button", { name: "Tổng phiếu đánh giá: 6", exact: true });
    const pending = metrics.getByRole("button", { name: "Chờ kết luận: 1", exact: true });
    await expect(total).toHaveAttribute("aria-pressed", "true");
    await expect(metrics.getByRole("button", { name: "Nháp: 3", exact: true })).toBeVisible();
    await expect(metrics.getByRole("button", { name: "Đã kết luận: 2", exact: true })).toBeVisible();
    await expect(page.locator(".recharts-wrapper")).toHaveCount(0);
    const columns = await metrics.evaluate(e => getComputedStyle(e).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(width === 1440 ? 4 : 1);
    const sizes = await metrics.getByRole("button").evaluateAll(els => els.map(e => ({
      width: e.clientWidth, scrollWidth: e.scrollWidth, right: e.getBoundingClientRect().right, viewport: innerWidth,
    })));
    for (const size of sizes) {
      expect(size.scrollWidth).toBeLessThanOrEqual(size.width + 1);
      expect(size.right).toBeLessThanOrEqual(size.viewport + 1);
    }
    await page.screenshot({ path: `../test-results/onboarding-metric-cards/cards-${width}.png`, fullPage: true, animations: "disabled" });
    const statusFilter = page.getByRole("combobox", { name: "Lọc trạng thái đánh giá hội nhập", exact: true });
    await expect(statusFilter.locator("option")).toHaveText(["Tất cả", "Nháp", "Chờ kết luận", "Đã kết luận"]);
    await pending.click();
    await expect(statusFilter).toHaveValue("pending");
    await expect(pending).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(total).toBeVisible();
    await statusFilter.selectOption("concluded");
    await expect(metrics.getByRole("button", { name: "Đã kết luận: 2", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("tbody tr")).toHaveCount(2);
    await total.focus();
    await page.keyboard.press("Enter");
    await expect(statusFilter).toHaveValue("all");
    await expect(page.locator("tbody tr")).toHaveCount(6);
    await metrics.getByRole("button", { name: "Nháp: 3", exact: true }).focus();
    await page.keyboard.press("Space");
    await expect(statusFilter).toHaveValue("draft");
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await statusFilter.selectOption("all");
    await page.getByRole("textbox", { name: "Tìm nhân viên hội nhập", exact: true }).fill("Không có nhân viên này");
    await expect(page.getByText("Không có nhân viên phù hợp bộ lọc", { exact: true })).toBeVisible();
    await expect(total).toBeVisible();
    await page.getByRole("textbox", { name: "Tìm nhân viên hội nhập", exact: true }).fill("");
    empty = true;
    await page.getByRole("button", { name: "Tải lại", exact: true }).click();
    await expect(metrics.getByRole("button", { name: "Tổng phiếu đánh giá: 0", exact: true })).toBeVisible();
    await expect(metrics.getByRole("button", { name: "Nháp: 0", exact: true })).toBeVisible();
    await expect(metrics.getByRole("button", { name: "Chờ kết luận: 0", exact: true })).toBeVisible();
    await expect(metrics.getByRole("button", { name: "Đã kết luận: 0", exact: true })).toBeVisible();
    failed = true;
    await page.getByRole("button", { name: "Tải lại", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Lỗi tải dữ liệu kiểm thử");
    await expect(metrics).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
