import { test, expect } from "@playwright/test";
const headers = { "X-VCS-Request": "1" };
test("current reference forms and permissions work against the running API", async ({
  page,
  request,
}) => {
  await request.post("/api/auth/login", {
    headers,
    data: { username: "manager", password: "Vcs@2026Demo!" },
  });
  expect((await request.get("/api/records/candidates")).status()).toBe(403);
  const choices = await request.get("/api/records/proposals/form-options");
  expect(choices.status()).toBe(200);
  expect(Array.isArray((await choices.json()).refs.positions)).toBe(true);
  await request.post("/api/auth/login", {
    headers,
    data: { username: "hr", password: "Vcs@2026Demo!" },
  });
  const proposals = await (await request.get("/api/records/proposals")).json();
  expect(proposals.some((r: any) => r.status === "Bản nháp")).toBe(false);
  expect((await request.get("/api/records/permissions")).status()).toBe(403);
  for (const module of ["plans", "interviews", "offers"])
    expect((await request.get(`/api/records/${module}/form-options`)).status()).toBe(200);
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("hr");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: /một ngày tốt lành/ })).toBeVisible();
  await page.goto("/jobs");
  await page.getByRole("button", { name: "Thêm tin tuyển dụng", exact: true }).click();
  await expect(page.getByRole("button", { name: "JD/JS", exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Vị trí tuyển dụng", exact: true }),
  ).toBeVisible();
});
