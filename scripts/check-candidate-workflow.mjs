import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const base = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const created = new Set();
let api;
try {
  await page.goto(`${base}/login`);
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("hr");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("login"));
  api = async (path, method = "GET", body) => {
    const response = await page.request.fetch(`${base}/api${path}`, {
      method,
      headers: { "X-VCS-Request": "1" },
      ...(body ? { data: body } : {}),
    });
    return { status: response.status(), body: await response.json() };
  };
  const existing = await api("/records/candidates");
  assert.equal(existing.status, 200);
  const sample = existing.body[0].data;
  const newCandidate = async () => {
    const result = await api("/records/candidates", "POST", {
      data: {
        ...sample,
        name: "Kiểm tra quy trình ứng viên",
        email: `workflow-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
        cvFile: "",
        planId: "",
        source: "Khác",
      },
    });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    created.add(result.body.id);
    assert.equal(result.body.status, "Chờ sàng lọc");
    return result.body;
  };
  const move = async (record, status) => {
    const result = await api(`/records/candidates/${record.id}`, "PUT", {
      data: record.data,
      version: record.version,
      status,
    });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.status, status);
    return result.body;
  };
  let record = await newCandidate();
  const bad = await api(`/records/candidates/${record.id}`, "PUT", {
    data: record.data,
    version: record.version,
    status: "Nhân viên chính thức",
  });
  assert.equal(bad.status, 400);
  await page.goto(`${base}/candidates`);
  const row = page.locator("tbody tr").filter({ hasText: record.code });
  await row.waitFor();
  assert.deepEqual(await row.locator("select option").allTextContents(), [
    "Chờ sàng lọc",
    "Chờ lên lịch phỏng vấn",
    "Lên lịch phỏng vấn",
    "Không phù hợp - Vòng CV",
  ]);
  await row.locator("select").selectOption("Chờ lên lịch phỏng vấn");
  await page.waitForResponse(
    (r) => r.url().endsWith("/records/candidates") && r.request().method() === "GET",
  );
  record = (await api("/records/candidates")).body.find((item) => item.id === record.id);
  assert.equal(record.status, "Chờ lên lịch phỏng vấn");
  for (const status of [
    "Lên lịch phỏng vấn",
    "Đã lên lịch phỏng vấn",
    "Cân nhắc",
    "Phù hợp",
    "Đang được đề xuất offer",
    "Chuẩn bị hội nhập",
    "Đang hội nhập",
    "Tiếp tục hội nhập",
    "Nhân viên chính thức",
  ])
    record = await move(record, status);
  const reopen = await api(`/records/candidates/${record.id}`, "PUT", {
    data: record.data,
    version: record.version,
    status: "Chờ sàng lọc",
  });
  assert.equal(reopen.status, 400);
  for (const branch of [
    ["Không phù hợp - Vòng CV"],
    ["Lên lịch phỏng vấn", "Đã lên lịch phỏng vấn", "Không phù hợp - Vòng PV"],
    ["Lên lịch phỏng vấn", "Đã lên lịch phỏng vấn", "Kết thúc tuyển dụng"],
    [
      "Lên lịch phỏng vấn",
      "Đã lên lịch phỏng vấn",
      "Phù hợp",
      "Đang được đề xuất offer",
      "Chuẩn bị hội nhập",
      "Đang hội nhập",
      "Chấm dứt hợp đồng",
    ],
  ]) {
    let candidate = await newCandidate();
    for (const status of branch) candidate = await move(candidate, status);
  }
  console.log(
    "PASS: browser status options, full recruitment journey, separate CV/PV rejection, withdrawal, termination, and invalid transitions.",
  );
} finally {
  for (const id of created) {
    const result = await api(`/records/candidates/${id}`, "DELETE");
    assert.equal(result.status, 200, `Cleanup failed: ${id}`);
  }
  await page.goto(`${base}/candidates`);
  await page.locator("tbody tr").first().waitFor();
  await page.screenshot({
    path: "test-results/candidate-workflow-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/candidate-workflow-mobile.png",
    fullPage: true,
  });
  await browser.close();
}
