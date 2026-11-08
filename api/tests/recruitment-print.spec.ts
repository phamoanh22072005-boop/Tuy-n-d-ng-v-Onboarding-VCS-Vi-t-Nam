import { test, expect, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const record = (
  id: string,
  code: string,
  module: string,
  data: Record<string, any>,
  status = "Được chấp nhận",
) => ({
  id,
  code,
  module,
  data,
  status,
  version: 1,
  createdAt: "2026-10-01",
  updatedAt: "2026-10-01",
  createdBy: 1,
});
const plan1 = record("plan-1", "KH-A", "plans", {
  name: "Kế hoạch tháng 10",
  positionId: "engineer",
  position: "Kỹ sư",
  department: "IT",
  quantity: 2,
  proposalId: "proposal",
  proposalCode: "DX-A",
  proposalName: "Đề xuất kỹ sư",
  ownerName: "HR kiểm thử",
  salaryMin: 10000000,
  salaryMax: 20000000,
  startDate: "2026-10-01",
  endDate: "2026-10-31",
});
const plan2 = record("plan-2", "KH-B", "plans", {
  ...plan1.data,
  name: "Kế hoạch bổ sung",
  quantity: 3,
});
const plan3 = record("plan-3", "KH-C", "plans", {
  ...plan1.data,
  positionId: "accountant",
  position: "Kế toán",
  quantity: 1,
});
const offer = record("offer", "OF-A", "offers", {
  name: "Ứng viên kiểm thử",
  candidateId: "c1",
  position: "Kỹ sư",
  department: "IT",
  contract: "Hợp đồng dự án",
  probationMonths: 2,
  salary: 20000000,
  probationSalary: 17000000,
  startDate: "2026-10-10",
  probationStart: "2026-10-10",
  probationEnd: "2026-12-10",
  managerName: "Quản lý kiểm thử",
  offerSentAt: "2026-10-05",
});
const records = [
  plan1,
  plan2,
  plan3,
  offer,
  record(
    "c1",
    "UV-A",
    "candidates",
    { name: "Ứng viên 1", planId: "plan-1", source: "LinkedIn" },
    "Đang hội nhập",
  ),
  record(
    "c2",
    "UV-B",
    "candidates",
    { name: "Ứng viên 2", planId: "plan-2", source: "TopCV" },
    "Chờ sàng lọc",
  ),
  record(
    "c3",
    "UV-C",
    "candidates",
    { name: "Ứng viên 3", planId: "plan-3", source: "Facebook" },
    "Chờ sàng lọc",
  ),
  record(
    "orphan",
    "UV-D",
    "candidates",
    { name: "Chưa gắn kế hoạch", position: "Kỹ sư" },
    "Chờ sàng lọc",
  ),
];
async function mockApi(page: Page, limited = false) {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (json: any) => route.fulfill({ json });
    if (path.endsWith("/auth/me"))
      return reply({
        user: {
          id: 1,
          name: "HR kiểm thử",
          role: limited ? "HR" : "ADMIN",
          department: "IT",
        },
        permissions: limited ? { plans: { view: true }, candidates: { view: true } } : {},
      });
    if (path.endsWith("/dashboard"))
      return reply({
        records: limited
          ? records.filter((r) => ["plans", "candidates"].includes(r.module))
          : records,
        demo: true,
      });
    if (path.endsWith("/records/plans")) return reply([plan1, plan2, plan3]);
    if (path.endsWith("/records/offers")) return reply([offer]);
    return reply([]);
  });
}
async function checkPdf(page: Page, orientation: "portrait" | "landscape", name: string) {
  const html = await page
    .getByRole("dialog", { name: "Xem trước bản in", exact: true })
    .locator("iframe")
    .getAttribute("srcdoc");
  const pdfPage = await page.context().newPage();
  await pdfPage.setContent(html!);
  const bytes = await pdfPage.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    path: `test-results/${name}.pdf`,
  });
  await mkdir("docs/print-samples", { recursive: true });
  await writeFile(`docs/print-samples/${name}.pdf`, bytes);
  const box = bytes
    .toString("latin1")
    .match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  expect(box, "PDF contains a paper MediaBox").toBeTruthy();
  const width = Number(box![1]),
    height = Number(box![2]);
  expect(width).toBeCloseTo(orientation === "landscape" ? 842 : 595, 0);
  expect(height).toBeCloseTo(orientation === "landscape" ? 595 : 842, 0);
  await pdfPage.close();
}

for (const width of [1440, 390])
  test(`position report combines two plans, excludes other positions and prints A4 landscape (${width}px, mocked API)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 950 });
    await mockApi(page);
    await page.goto("/reports");
    await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01");
    await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-31");
    await page.getByRole("tab", { name: "Theo vị trí", exact: true }).click();
    await page
      .getByLabel("Vị trí báo cáo")
      .selectOption(JSON.stringify(["engineer", "IT"]));
    const picker = page.getByRole("group", {
      name: "Các kế hoạch tổng hợp",
      exact: true,
    });
    await expect(picker.getByRole("checkbox")).toHaveCount(2);
    await picker.getByRole("checkbox").nth(1).uncheck();
    await expect(picker.getByText("1 kế hoạch được chọn", { exact: true })).toBeVisible();
    await picker.getByRole("checkbox").nth(1).check();
    await expect(picker.getByText("2 kế hoạch được chọn", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2),
    ).toBe(false);
    await page.screenshot({
      path: `test-results/reports-redesign-${width}.png`,
      fullPage: true,
    });
    if (width === 390) {
      const table = page.locator(".reports-funnel-scroll").first();
      await table.evaluate((element) => {
        element.scrollLeft = 300;
      });
      const source = await table
        .getByRole("columnheader", { name: "Nguồn tuyển dụng", exact: true })
        .boundingBox();
      const received = await table
        .getByRole("columnheader", { name: "Tiếp nhận", exact: true })
        .boundingBox();
      expect(received!.x).toBeLessThan(source!.x - 50);
      await table.evaluate((element) => {
        element.scrollLeft = 0;
      });
    }
    await expect(
      page.getByText("Có 1 hồ sơ trong kỳ chưa liên kết", { exact: false }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Xem trước / In A4 ngang", exact: true })
      .click();
    const preview = page.getByRole("dialog", { name: "Xem trước bản in", exact: true });
    const frame = preview.frameLocator("iframe");
    await expect(
      frame.getByRole("heading", {
        name: "BÁO CÁO KẾT QUẢ TUYỂN DỤNG THEO VỊ TRÍ",
        exact: true,
      }),
    ).toBeVisible();
    await expect(frame.locator("body")).toContainText("KH-A");
    await expect(frame.locator("body")).toContainText("KH-B");
    await expect(frame.locator("body")).toContainText("Đơn vị lập báo cáo: IT");
    await expect(frame.locator("body")).not.toContainText("KH-C");
    await expect(
      frame.getByText("Tổng cộng 2 kế hoạch · Chỉ tiêu: 5", { exact: true }),
    ).toBeVisible();
    await expect(frame.locator("tbody > tr").last().locator("td").nth(2)).toHaveText("2");
    await frame.locator("html").evaluate((element) => {
      window.print = () => {
        element.dataset.printed = "true";
      };
    });
    await preview.getByRole("button", { name: "In / Lưu PDF", exact: true }).click();
    await expect(frame.locator("html")).toHaveAttribute("data-printed", "true");
    expect(
      await preview.evaluate((element) => element.scrollWidth > element.clientWidth + 2),
    ).toBe(false);
    await page.screenshot({
      path: `test-results/recruitment-report-${width}.png`,
      fullPage: true,
    });
    if (width === 1440) await checkPdf(page, "landscape", "recruitment-by-position");
  });

test("plan report prints weekly sources, totals and signature blocks in A4 landscape (mocked API)", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/reports");
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-31");
  await page.getByLabel("Kế hoạch báo cáo").selectOption("plan-1");
  await page
    .getByRole("button", { name: "Xem trước / In A4 ngang", exact: true })
    .click();
  const body = page
    .getByRole("dialog", { name: "Xem trước bản in", exact: true })
    .frameLocator("iframe")
    .locator("body");
  for (const text of [
    "BC-TDNS-01",
    "Tuần 1",
    "Tuần 5",
    "TỔNG HỢP KẾT QUẢ",
    "Người lập báo cáo",
    "Số lượng tham gia PV vòng 2",
  ])
    await expect(body).toContainText(text);
  await expect(body).not.toContainText("KH-B");
  await checkPdf(page, "landscape", "recruitment-by-plan");
});

for (const item of [
  {
    path: "/plans",
    code: "KH-A",
    button: "In kế hoạch tuyển dụng",
    marker: "BM-TDNS-02",
    text: "DX-A",
    name: "recruitment-plan",
  },
  {
    path: "/offers",
    code: "OF-A",
    button: "In đề xuất offer",
    marker: "BM-TDNS-03",
    text: "85%",
    name: "offer-letter",
  },
])
  test(`${item.button} opens the populated portrait template from record detail (mocked API)`, async ({
    page,
  }) => {
    await mockApi(page);
    await page.goto(item.path);
    await page.getByRole("button", { name: `Xem ${item.code}`, exact: true }).click();
    await page.getByRole("button", { name: item.button, exact: true }).click();
    const body = page
      .getByRole("dialog", { name: "Xem trước bản in", exact: true })
      .frameLocator("iframe")
      .locator("body");
    await expect(body).toContainText(item.marker);
    await expect(body).toContainText(item.text);
    await checkPdf(page, "portrait", item.name);
  });

test("incomplete module permissions and invalid date ranges disable report printing (mocked API)", async ({
  page,
}) => {
  await mockApi(page, true);
  await page.goto("/reports");
  await expect(
    page.getByText("Để lập đầy đủ báo cáo, cần quyền xem:", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Xem trước / In A4 ngang", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-11-01");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-01");
  await expect(page.getByRole("alert")).toContainText("Chọn khoảng ngày hợp lệ");
});

test("report presets, overview tabs and checkbox selection work without losing scope (mocked API)", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-25T05:00:00Z") });
  await mockApi(page);
  await page.goto("/reports");
  await expect(
    page.getByRole("button", { name: "Tháng này", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Quý này", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Tháng trước", exact: true }).click();
  await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-09-01");
  await expect(page.getByLabel("Đến ngày", { exact: true })).toHaveValue("2026-09-30");
  await page.getByRole("button", { name: "Tháng này", exact: true }).click();
  await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-10-01");
  await page.getByRole("tab", { name: "Theo vị trí", exact: true }).click();
  await page
    .getByLabel("Vị trí báo cáo")
    .selectOption(JSON.stringify(["engineer", "IT"]));
  const picker = page.getByRole("group", { name: "Các kế hoạch tổng hợp", exact: true });
  await picker.getByRole("button", { name: "Bỏ chọn", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Xem trước / In A4 ngang", exact: true }),
  ).toBeDisabled();
  await picker.getByRole("checkbox").first().check();
  await expect(picker.getByText("1 kế hoạch được chọn", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Tổng quan dữ liệu", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Nguồn ứng viên", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(4);
  await page.getByRole("tab", { name: "Báo cáo tuyển dụng", exact: true }).click();
  await expect(picker.getByText("1 kế hoạch được chọn", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Xem trước / In A4 ngang", exact: true }),
  ).toBeEnabled();
});
