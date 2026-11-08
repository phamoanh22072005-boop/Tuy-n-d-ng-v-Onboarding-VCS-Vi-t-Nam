import { test, expect, type Page } from "@playwright/test";
async function openCandidates(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("hr");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: /một ngày tốt lành/ })).toBeVisible();
  await page.goto("/candidates");
  await expect(page.locator("tbody tr").first()).toBeVisible();
}
test("candidate search and filters work together and toolbar fits desktop/mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openCandidates(page);
  const input = page.getByRole("textbox", { name: "Tìm kiếm ứng viên", exact: true });
  await input.fill("  NGUYEN   MINH ANH ");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Nguyễn Minh Anh");
  await page.getByRole("button", { name: "Xóa tìm kiếm", exact: true }).click();
  await page.getByRole("button", { name: "Lọc trạng thái", exact: true }).click();
  await page
    .getByRole("listbox", { name: "Lọc trạng thái" })
    .getByRole("option", { name: "Không phù hợp", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await page.getByRole("button", { name: "Lọc vị trí", exact: true }).click();
  await page
    .getByRole("listbox", { name: "Lọc vị trí" })
    .getByRole("option", { name: "Backend Developer", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await input.fill("KHONG CO UNG VIEN NAY");
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy kết quả" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xóa tìm kiếm", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("button", { name: "Lọc trạng thái", exact: true }).click();
  await page
    .getByRole("listbox", { name: "Lọc trạng thái" })
    .getByRole("option", { name: "Tất cả trạng thái", exact: true })
    .click();
  await page.getByRole("button", { name: "Lọc vị trí", exact: true }).click();
  await page
    .getByRole("listbox", { name: "Lọc vị trí" })
    .getByRole("option", { name: "Tất cả vị trí", exact: true })
    .click();
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(async () =>
        page
          .locator(".filter-bar .search-input,.filter-select-custom")
          .evaluateAll((nodes) =>
            nodes.every((node) => {
              const r = node.getBoundingClientRect();
              return r.left >= 0 && r.right <= window.innerWidth && r.width > 100;
            }),
          ),
      )
      .toBe(true);
    const bounds = await page
      .locator(".filter-bar .search-input,.filter-select-custom")
      .evaluateAll((nodes) =>
        nodes.map((n) => {
          const r = n.getBoundingClientRect();
          return { top: r.top, left: r.left, right: r.right, width: r.width };
        }),
      );
    expect(bounds.every((b) => b.left >= 0 && b.right <= width && b.width > 100)).toBe(
      true,
    );
    if (width >= 1280) {
      expect(Math.abs(bounds[0].top - bounds[1].top)).toBeLessThan(2);
      expect(Math.abs(bounds[1].top - bounds[2].top)).toBeLessThan(2);
    }
    await page.getByRole("button", { name: "Lọc vị trí", exact: true }).click();
    const listbox = page.getByRole("listbox", { name: "Lọc vị trí" });
    await expect(listbox).toBeVisible();
    const box = await listbox.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await listbox.getByRole("option", { name: "Tất cả vị trí", exact: true }).click();
    if (width === 1440 || width === 390)
      await page.screenshot({
        path: `docs/candidates-fixed-${width}.png`,
        fullPage: true,
      });
  }
});
