import { test, expect, type Page } from "@playwright/test";
import { workingHours, dataSchema } from "../shared/domain.js";

const record = (module: string, data: any, status = "Bản nháp") => ({
  id: module,
  code: `${module}-FIX`,
  module,
  data,
  status,
  version: 1,
  createdBy: 1,
  createdAt: "2026-11-01",
  updatedAt: "2026-11-01",
});
const candidate = record("candidates", {
  name: "Ứng viên kiểm thử",
  position: "Kỹ sư",
  department: "Phòng Công nghệ",
});
const interview = record(
  "interviews",
  {
    candidateId: candidate.id,
    interviewer: "1",
    interviewerName: "Quản lý",
    interviewerTitle: "Trưởng phòng",
    round: "Vòng 1",
    scheduledAt: "2026-11-01T09:00",
    format: "Trực tiếp",
  },
  "Đã hoàn thành",
);
async function fixture(page: Page, initial: any) {
  let current = initial;
  const saves: any[] = [];
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (json: any) => route.fulfill({ json });
    if (path.endsWith("/auth/me"))
      return reply({
        user: { id: 1, name: "Quản lý", role: "ADMIN", department: "Phòng Công nghệ" },
        permissions: {},
      });
    if (path.endsWith("/dashboard")) return reply({ records: [current] });
    if (path.endsWith("/form-options"))
      return reply({
        users: [
          {
            id: "1",
            name: "Quản lý",
            department: "Phòng Công nghệ",
            email: "manager@example.com",
          },
        ],
        refs: { candidates: [candidate], interviews: [interview] },
      });
    if (path.endsWith("/interview-summary"))
      return reply({ items: [], decision: { notes: "Phù hợp" } });
    if (path.endsWith("/documents/12/upload")) {
      current = {
        ...current,
        version: current.version + 1,
        data: {
          ...current.data,
          employeeDocuments: {
            12: { fileId: "portrait", name: "portrait.png", status: "approved" },
          },
        },
      };
      saves.push({ portrait: true });
      return reply(current);
    }
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      const parsed = dataSchema(current.module, true).safeParse(body.data);
      if (!parsed.success)
        return route.fulfill({ status: 400, json: { message: parsed.error.message } });
      saves.push(body);
      current = {
        ...current,
        data: parsed.data,
        status: body.status,
        version: current.version + 1,
      };
      return reply(current);
    }
    if (path === `/api/records/${current.module}`) return reply([current]);
    return reply([]);
  });
  return saves;
}

for (const module of ["jobs", "jobDescriptions"])
  test(`${module} displays fixed working hours when editing old data`, async ({
    page,
  }) => {
    const row = record(module, {
      name: "Giờ làm việc cũ",
      positionId: "position",
      department: "Phòng Công nghệ",
      workingHours: "Giờ hành chính",
    });
    await fixture(page, row);
    await page.goto(`/${module}`);
    await page.getByRole("button", { name: `Sửa ${row.code}`, exact: true }).click();
    const hours = page.getByRole("textbox", { name: "Thời gian làm việc", exact: true });
    await expect(hours).toHaveValue(workingHours);
    await expect(hours).not.toBeEditable();
  });

test("offer numbers group while typing and save numeric amounts; director signature is aligned right", async ({
  page,
}) => {
  const offer = record("offers", {
    name: candidate.data.name,
    candidateId: candidate.id,
    position: "Kỹ sư",
    department: "Phòng Công nghệ",
    contract: "Hợp đồng dự án",
    manager: "1",
    salary: 20000000,
    probationSalary: 17000000,
    probationMonths: 2,
    startDate: "2026-12-01",
    probationStart: "2026-12-01",
    probationEnd: "2027-01-31",
  });
  const saves = await fixture(page, offer);
  await page.goto("/offers");
  await page
    .getByRole("button", { name: `Xem trước bản in ${offer.code}`, exact: true })
    .click();
  const frame = page.frameLocator('iframe[title="THƯ MỜI NHẬN VIỆC"]');
  await expect(frame.locator(".signatures")).toHaveCSS("justify-content", "flex-end");
  const signature = await frame.locator(".signatures > div").boundingBox();
  const main = await frame.locator("main").boundingBox();
  expect(signature!.x).toBeGreaterThan(main!.x + main!.width / 2);
  await page.getByRole("button", { name: "Đóng bản in", exact: true }).click();
  await page.getByRole("button", { name: `Sửa ${offer.code}`, exact: true }).click();
  const salary = page.getByRole("textbox", {
    name: "Lương chính thức Gross (VNĐ)",
    exact: true,
  });
  await expect(salary).toHaveValue("20,000,000");
  await salary.fill("");
  await salary.pressSequentially("12345678");
  await expect(salary).toHaveValue("12,345,678");
  await page
    .getByRole("textbox", { name: "Phụ cấp ăn trưa / đi lại", exact: true })
    .fill("1000000");
  await page.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0].data.salary).toBe(12345678);
  expect(saves[0].data.probationSalary).toBe(Math.round(12345678 * 0.85));
  expect(saves[0].data.mealAllowance).toBe(1000000);
});

test("candidate evaluation fills title from the selected interview and hides the status field", async ({
  page,
}) => {
  const evaluation = record("evaluations", {
    candidateId: candidate.id,
    interviewId: interview.id,
    name: candidate.data.name,
    interviewer: "Quản lý",
    notes: "Đánh giá",
    result: "Phù hợp – Đề xuất tuyển dụng",
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`score${i}`, 3])),
  });
  const saves = await fixture(page, evaluation);
  await page.goto("/evaluations");
  await page.getByRole("button", { name: `Sửa ${evaluation.code}`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "Chức vụ", exact: true })).toHaveValue(
    "Trưởng phòng",
  );
  await expect(
    dialog.getByRole("button", { name: "Trạng thái", exact: true }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0].data.interviewerTitle).toBe("Trưởng phòng");
  expect(saves[0].status).toBe("Bản nháp");
});

test("dossier displays all six document categories and uploads a portrait to its own slot", async ({
  page,
}) => {
  const dossier = record(
    "employeeFiles",
    {
      name: candidate.data.name,
      candidateId: candidate.id,
      documentWorkflowVersion: 1,
      documentChecklistVersion: 2,
      employeeDocuments: {},
    },
    "Chưa đủ hồ sơ",
  );
  const saves = await fixture(page, dossier);
  await page.goto("/employeeFiles");
  await page.getByRole("button", { name: `Xem ${dossier.code}`, exact: true }).click();
  await page.getByRole("button", { name: "Checklist tài liệu", exact: true }).click();
  await expect(page.locator(".employee-document-card")).toHaveCount(6);
  await expect(
    page.getByRole("heading", { name: "Hồ sơ BHXH (nếu có)", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Tải Ảnh chân dung", { exact: true })
    .setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: Buffer.from([137, 80, 78, 71]),
    });
  await expect.poll(() => saves.length).toBe(1);
  await expect(
    page.getByRole("link", { name: "portrait.png", exact: true }),
  ).toBeVisible();
});
