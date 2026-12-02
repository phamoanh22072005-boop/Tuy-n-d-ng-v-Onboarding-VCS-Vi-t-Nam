import { test, expect } from "@playwright/test";

test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

for (const width of [1440, 390]) {
  test(`interview calendar month controls and Today navigation at ${width}px (mocked API)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.clock.setFixedTime(new Date("2026-11-27T03:00:00Z"));
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const rows = [
      {
        id: "calendar-interview",
        code: "PV-CALENDAR",
        module: "interviews",
        version: 1,
        status: "Chưa gửi thư mời",
        createdBy: 1,
        createdAt: "2026-11-01",
        data: {
          name: "Ứng viên lịch",
          department: "IT",
          position: "Kỹ sư",
          scheduledAt: "2026-11-27T09:00",
        },
      },
    ];
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = path.endsWith("/auth/me")
        ? {
            user: { id: 1, name: "HR kiểm thử", role: "HR", department: "IT" },
            permissions: { interviews: { view: true, edit: true } },
          }
        : path.endsWith("/dashboard")
          ? { records: rows }
          : path.endsWith("/records/interviews")
            ? rows
            : [];
      await route.fulfill({ json });
    });
    await page.goto("/interviews", { waitUntil: "domcontentloaded" });
    await page.getByRole("tab", { name: "Lịch phỏng vấn", exact: true }).click();
    const month = page.getByRole("combobox", { name: "Chọn tháng", exact: true });
    const year = page.getByRole("combobox", { name: "Chọn năm", exact: true });
    const today = page.locator('.calendar-cell[aria-current="date"]');
    const todayButton = page.getByRole("button", { name: "Hôm nay", exact: true });
    await expect(month).toHaveValue("10");
    await expect(year).toHaveValue("2026");
    await expect(today).toHaveAttribute("aria-label", "27/11/2026");
    // The chevron needs its own space, including with two-digit month labels.
    for (const select of [month, year]) {
      const geometry = await select.evaluate((element: HTMLSelectElement) => {
        const style = getComputedStyle(element);
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d")!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        return {
          available:
            element.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight),
          text: context.measureText(element.selectedOptions[0].text).width,
          rightPadding: parseFloat(style.paddingRight),
        };
      });
      expect(geometry.rightPadding).toBeGreaterThanOrEqual(32);
      expect(geometry.available).toBeGreaterThanOrEqual(geometry.text - 1);
    }
    await page
      .locator(".calendar")
      .screenshot({
        path: `../test-results/interview-calendar-fix/calendar-${width}.png`,
      });
    await month.selectOption("11");
    await page.getByRole("button", { name: "Tháng sau", exact: true }).click();
    await expect(month).toHaveValue("0");
    await expect(year).toHaveValue("2027");
    await page.getByRole("button", { name: "Tháng trước", exact: true }).click();
    await expect(month).toHaveValue("11");
    await expect(year).toHaveValue("2026");
    // Navigating outside the original seven-year options must not blank the year.
    await year.selectOption("2023");
    await month.selectOption("0");
    await page.getByRole("button", { name: "Tháng trước", exact: true }).click();
    await expect(year).toHaveValue("2022");
    await expect(month).toHaveValue("11");
    await todayButton.click();
    await expect(month).toHaveValue("10");
    await expect(year).toHaveValue("2026");
    await expect(today).toBeFocused();
    await expect
      .poll(async () =>
        today.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return (
            rect.top >= 60 &&
            rect.bottom <= innerHeight &&
            rect.left >= 0 &&
            rect.right <= innerWidth
          );
        }),
      )
      .toBe(true);
    await expect(
      today.getByRole("button", { name: /09:00.*Ứng viên lịch/ }),
    ).toBeVisible();
    // Also respond when already in the current month, and after the clock moves to a new month.
    await todayButton.click();
    await expect(today).toBeFocused();
    await page.clock.setFixedTime(new Date("2026-12-01T03:00:00Z"));
    await todayButton.click();
    await expect(month).toHaveValue("11");
    await expect(today).toHaveAttribute("aria-label", "1/12/2026");
    await expect(today).toBeFocused();
    expect(errors).toEqual([]);
  });
}
