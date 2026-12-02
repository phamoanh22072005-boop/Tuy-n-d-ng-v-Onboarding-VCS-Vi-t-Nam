import { test, expect, type Page } from "@playwright/test";

const it = "Phòng Công nghệ";
const finance = "Phòng Tài chính, Kế toán và đầu tư";
const row = (module: string, id: string, status: string, data: any) => ({
  id, code: `${module}-${id}`, module, status, data, version: 1,
  createdBy: 1, createdAt: "2026-01-01", updatedAt: "2026-01-01",
});
const fixtures: Record<string, any[]> = {
  positions: [row("positions", "pos-a", "Đang sử dụng", { name: "Business Analyst", department: it, level: "Nhân viên" }), row("positions", "pos-b", "Ngừng sử dụng", { name: "Backend", department: finance, level: "Nhân viên" })],
  candidates: [
    row("candidates", "linh", "Chờ sàng lọc", { name: "Đỗ Ngọc Linh", position: "Business Analyst", department: it, source: "Website VCS", fit: null }),
    row("candidates", "waiting", "Chờ lên lịch phỏng vấn", { name: "Nguyễn Minh", position: "Backend", department: finance, source: "TopCV", fit: 100 }),
    row("candidates", "interview", "Đã lên lịch phỏng vấn", { name: "Trần An", position: "Backend", department: finance, source: "TopCV", fit: 0 }),
    row("candidates", "consider", "Cân nhắc", { name: "Lê Bình", position: "Business Analyst", department: it, source: "Website VCS", fit: 60 }),
    row("candidates", "official", "Nhân viên chính thức", { name: "Phạm Khang", position: "Business Analyst", department: it, source: "Website VCS", fit: 80 }),
  ],
  proposals: [row("proposals", "a", "Được chấp nhận", { name: "Đề xuất BA", department: it, position: "Business Analyst", quantity: 1 }), row("proposals", "b", "Chờ phê duyệt", { name: "Đề xuất Backend", department: finance, position: "Backend", quantity: 2 })],
  jobDescriptions: [row("jobDescriptions", "a", "Đang sử dụng", { name: "JD BA", department: it, position: "Business Analyst" }), row("jobDescriptions", "b", "Ngừng sử dụng", { name: "JD Backend", department: finance, position: "Backend" })],
  tests: [row("tests", "a", "Đang sử dụng", { name: "Bài test BA", positionIds: ["pos-a"], positionIdsName: "Business Analyst", contentVersion: "1.0.0" }), row("tests", "b", "Ngừng sử dụng", { name: "Bài test Backend", positionIds: ["pos-b"], positionIdsName: "Backend", contentVersion: "1.0.0" })],
  evaluations: [row("evaluations", "a", "Đã hoàn thành", { name: "Đánh giá đã chốt", department: it, position: "Business Analyst", totalScore: 74, hrReviewStatus: "Phù hợp" }), row("evaluations", "b", "Bản nháp", { name: "Đánh giá nháp", department: finance, position: "Backend" })],
  interviews: [row("interviews", "a", "Đã gửi thư mời", { name: "Đã mời", department: it, position: "Business Analyst" }), row("interviews", "b", "Chưa gửi thư mời", { name: "Chưa mời", department: finance, position: "Backend" }), row("interviews", "c", "Đã hoàn thành", { name: "Đã phỏng vấn", department: it, position: "Business Analyst" })],
  employeeFiles: [row("employeeFiles", "a", "Chưa đủ hồ sơ", { name: "Nhân viên BA", department: it }), row("employeeFiles", "b", "Chờ kiểm tra hồ sơ", { name: "Nhân viên Backend", department: finance })],
  documents: [row("documents", "a", "Đang sử dụng", { name: "Quy trình mới", type: "Quy trình", version: "1.0.0" }), row("documents", "b", "Ngừng sử dụng", { name: "Hướng dẫn cũ", type: "Hướng dẫn", version: "0.9.0" })],
};
async function fixture(page: Page) {
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const module = path.match(/\/records\/([^/]+)$/)?.[1];
    const json = path.endsWith("/auth/me") ? { user: { id: 1, name: "Filter tester", role: "ADMIN", department: it }, permissions: {} }
      : path.endsWith("/dashboard") ? { records: Object.values(fixtures).flat() }
      : path.endsWith("/form-options") ? { users: [], refs: fixtures } : fixtures[module || ""] || [];
    await route.fulfill({ json });
  });
}
async function choose(page: Page, label: string, option: string) {
  await page.getByRole("button", { name: label, exact: true }).click();
  const menu = page.getByRole("listbox", { name: label, exact: true });
  await expect(menu).toBeVisible();
  const bounds = await menu.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  await menu.getByRole("option", { name: option, exact: true }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("button", { name: label, exact: true })).toContainText(option);
}

for (const width of [1440, 390, 320]) {
  test(`record filter combinations, reset and dropdown bounds across 8 modules at ${width}px (mocked API)`, async ({ page }) => {
    await fixture(page);
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const module of ["positions", "proposals", "jobDescriptions", "tests", "evaluations", "interviews", "employeeFiles", "documents"]) {
      await page.goto(`/${module}`);
      await expect(page.locator("tbody tr")).toHaveCount(fixtures[module].length);
      const bounds = await page.locator(".filter-controls-row input, .filter-controls-row .custom-select-trigger").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
      expect(bounds.every(b => b.width > 100 && b.left >= 0 && b.right <= width + 1)).toBe(true);
      await choose(page, "Lọc trạng thái", fixtures[module][0].status);
      await expect(page.locator("tbody tr")).toHaveCount(1);
      if (module === "documents") await choose(page, "Lọc loại tài liệu", "Quy trình");
      else await choose(page, "Lọc phòng ban", it);
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await page.getByRole("button", { name: "Đặt lại", exact: true }).click();
      await expect(page.locator("tbody tr")).toHaveCount(fixtures[module].length);
      if (module === "tests") {
        await choose(page, "Lọc phòng ban", finance);
        await expect(page.locator("tbody tr")).toHaveCount(1);
        await expect(page.locator("tbody")).toContainText("Bài test Backend");
      }
      if (module === "interviews") {
        await page.getByRole("button", { name: "Sắp tới / Đã mời: 2", exact: true }).click();
        await expect(page.locator("tbody tr")).toHaveCount(2);
        await expect(page.getByRole("button", { name: "Lọc trạng thái", exact: true })).toContainText("Sắp tới / Đã mời");
      }
    }
    expect(errors).toEqual([]);
  });

  test(`candidate filters agree with summary counts and Vietnamese search at ${width}px (mocked API)`, async ({ page }) => {
    await fixture(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/candidates");
    await expect(page.locator("tbody tr")).toHaveCount(5);
    const search = page.getByRole("textbox", { name: "Tìm kiếm ứng viên", exact: true });
    await search.fill("  DO   LINH analyst ");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText("Đỗ Ngọc Linh");
    await search.fill("");
    for (const [label, count] of [["Chờ sàng lọc CV", 2], ["Đang phỏng vấn", 2], ["Offer & Hội nhập", 1]] as const) {
      await page.locator(".candidate-kpi-card").filter({ hasText: label }).click();
      await expect(page.locator("tbody tr")).toHaveCount(count);
      await expect(page.getByRole("button", { name: "Lọc theo trạng thái", exact: true })).toContainText(label);
      await page.getByRole("button", { name: /^Đặt lại/ }).click();
    }
    await choose(page, "Lọc theo điểm Fit", "Chưa chấm điểm");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText("Đỗ Ngọc Linh");
    await choose(page, "Lọc theo điểm Fit", "Cần cân nhắc (<60%)");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText("Trần An");
    await page.getByRole("button", { name: /^Đặt lại/ }).click();
    await choose(page, "Lọc theo phòng ban", it);
    await choose(page, "Lọc theo nguồn tuyển dụng", "Website VCS");
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await page.getByRole("button", { name: /^Đặt lại/ }).click();
    await expect(page.locator("tbody tr")).toHaveCount(5);
    await page.locator(".candidate-filter-container").screenshot({ path: `../test-results/filter-fix/candidate-filters-${width}.png`, animations: "disabled" });
  });
}

test("searchable dropdown handles Vietnamese, upward resizing, keyboard selection and Escape inside a modal (mocked API)", async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/candidates");
  const trigger = page.getByRole("button", { name: "Lọc theo trạng thái", exact: true });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().bottom - innerHeight + 70));
  await trigger.click();
  const menu = page.getByRole("listbox", { name: "Lọc theo trạng thái", exact: true });
  const input = menu.getByRole("textbox");
  await input.fill("can nhac");
  await expect(menu.getByRole("option")).toHaveCount(1);
  await expect(menu.getByRole("option", { name: "Cân nhắc", exact: true })).toBeVisible();
  await expect.poll(async () => {
    const m = await menu.boundingBox(), t = await trigger.boundingBox();
    return Math.min(Math.abs(m!.y + m!.height + 5 - t!.y), Math.abs(m!.y - t!.y - t!.height - 5));
  }).toBeLessThan(4);
  await input.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toContainText("Cân nhắc");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await trigger.click();
  await menu.getByRole("textbox").press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.goto("/positions");
  await page.getByRole("button", { name: "Thêm vị trí", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Cấp bậc", exact: true }).click();
  const levels = dialog.getByRole("listbox", { name: "Cấp bậc", exact: true });
  await expect(levels).toBeVisible();
  await levels.getByRole("option", { name: "Giám đốc", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Cấp bậc", exact: true })).toContainText("Giám đốc");
  await dialog.getByRole("button", { name: "Cấp bậc", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(levels).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("switching modules clears previous filters and ignores an older delayed response (mocked API)", async ({ page }) => {
  await fixture(page);
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/records/proposals", async route => {
    await delayed;
    await route.fulfill({ json: fixtures.proposals });
  });
  await page.goto("/proposals");
  await page.getByRole("textbox", { name: "Tìm kiếm đề xuất", exact: true }).fill("Từ khóa trang trước");
  await page.getByRole("navigation").getByRole("link", { name: "Vị trí tuyển dụng", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Tìm kiếm vị trí", exact: true })).toHaveValue("");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  const oldResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith("/records/proposals"));
  release();
  await (await oldResponse).json();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page.locator("tbody")).toContainText("Business Analyst");
  await expect(page.locator("tbody")).not.toContainText("Đề xuất BA");
});

test("Other source includes empty legacy values as displayed in the candidate table (mocked API)", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/records/candidates", route => route.fulfill({ json: [
    row("candidates", "legacy", "Chờ sàng lọc", { name: "Ứng viên nguồn trống", position: "Business Analyst" }),
    row("candidates", "website", "Chờ sàng lọc", { name: "Ứng viên Website", position: "Business Analyst", source: "Website VCS" }),
  ] }));
  await page.goto("/candidates");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await choose(page, "Lọc theo nguồn tuyển dụng", "Khác");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Ứng viên nguồn trống");
});
