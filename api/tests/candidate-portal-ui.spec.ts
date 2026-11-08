import { test, expect } from "@playwright/test";
test("private portal clears token from URL and shows only its projection", async ({
  page,
}) => {
  await page.route("**/api/public/candidate-portal", (route) =>
    route.fulfill({
      json: {
        code: "UV-TEST",
        name: "Portal Candidate",
        position: "Developer",
        status: "Pending",
        interviews: [],
        offers: [],
        onboarding: [],
      },
    }),
  );
  await page.goto("/candidate-portal#" + "a".repeat(64));
  await expect(page).toHaveURL(/candidate-portal$/);
  await page.getByRole("button", { name: "Xem hồ sơ của tôi", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Portal Candidate ? UV-TEST" }),
  ).toBeVisible();
});
