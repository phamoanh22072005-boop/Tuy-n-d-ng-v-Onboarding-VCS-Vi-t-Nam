import { test, expect } from "@playwright/test";
import { probationNarrativeFields, probationTemplateTotal, probationTemplateHrSchema } from "../shared/domain.js";

for (const width of [1440, 390]) {
  test(`department evaluation without HR tabs and separate HR conclusion UI (${width}px, mocked API)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 950 });
    let record: any = {
      id: "template-plan",
      code: "HN-TEMPLATE",
      module: "onboarding",
      version: 1,
      status: "Đang hội nhập",
      createdAt: "2026-01-01",
      data: {
        planName: "Kế hoạch hội nhập",
        name: "Nhân viên kiểm thử",
        position: "Kỹ sư",
        department: "IT",
        manager: "Quản lý",
        probationWorkflowVersion: 1,
        probationEvaluationDraft: { formVersion: 2 },
        probationReports: [
          {
            id: "report",
            results: "Hoàn thành công việc",
            source: "employee-link",
            at: "2026-01-01",
          },
        ],
      },
    };
    const submitted: any[] = [];
    const employeeInfo = {
      name: record.data.name,
      birthDate: "2000-01-01",
      probationMonths: "2",
      probationStart: "2026-01-01",
      probationEnd: "2026-03-01",
      probationSalary: "10000000",
    };
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const reply = (json: any) => route.fulfill({ json });
      if (path.endsWith("/auth/me"))
        return reply({
          user: { id: 1, name: "Admin", role: "ADMIN", department: "IT" },
          permissions: {},
        });
      if (path.endsWith("/dashboard")) return reply({ records: [record], demo: true });
      if (path.endsWith("/employee-info")) return reply(employeeInfo);
      if (path.endsWith("/records/onboarding")) return reply([record]);
      if (route.request().method() === "POST" && path.includes("/probation/")) {
        const body = route.request().postDataJSON();
        submitted.push({ path, ...body });
        const data = {
          ...body.data,
          at: "2026-10-25T00:00:00Z",
          by: "Admin",
          reportCount: 1,
        };
        if (path.endsWith("/draft")) record.data.probationEvaluationDraft = data;
        if (path.endsWith("/evaluate"))
          record.data.probationEvaluation = {
            ...data,
            employeeInfo: { ...employeeInfo, ...data.employeeInfo },
            total: probationTemplateTotal(data),
            version: record.version + 1,
          };
        if (path.endsWith("/hr-save")) {
          if (probationTemplateHrSchema.safeParse(body.data).success) {
            record.data.probationHrAssessment = {
              ...data,
              departmentEvaluatedAt: record.data.probationEvaluation.at,
              departmentEvaluationVersion: record.data.probationEvaluation.version,
            };
            delete record.data.probationHrAssessmentDraft;
          } else return route.fulfill({ status: 400, json: { message: "Cần hoàn tất kết luận HR" } });
        }
        if (path.endsWith("/decide")) {
          record.data.probationExtensions = [
            {
              ...data,
              evaluation: record.data.probationEvaluation,
              hrAssessment: record.data.probationHrAssessment,
            },
          ];
          delete record.data.probationEvaluation;
          delete record.data.probationHrAssessment;
          record.data.probationDueOn = data.extensionEnd;
        }
        record = { ...record, version: record.version + 1, data: { ...record.data } };
        return reply(record);
      }
      return reply([]);
    });
    await page.goto("/onboarding");
    if (width === 390)
      await page
        .getByRole("button", { name: "Đóng/mở thanh điều hướng", exact: true })
        .click();
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "Đánh giá hội nhập", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Đánh giá hội nhập", exact: true }),
    ).toBeVisible();
    if (width === 390) await page.getByRole("button", { name: "Đóng/mở thanh điều hướng", exact: true }).click();
    await page.getByRole("button", { name: "Nhân viên kiểm thử", exact: true }).click();
    await expect(page.getByLabel("Mức lương thử việc (VNĐ)", { exact: true })).toHaveValue("10000000");
    const department = page.getByRole("form", { name: "Đánh giá của đơn vị / quản lý trực tiếp", exact: true });
    await department.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(submitted).toHaveLength(0);
    await page.getByRole("button", { name: "Nhân viên kiểm thử", exact: true }).click();
    for (const heading of [
      "1. Kết quả công việc trong giai đoạn thử việc",
      "2. Đánh giá năng lực và phẩm chất cá nhân",
      "3. Nhận xét tổng quát về sự phù hợp",
      "4. Đề xuất của quản lý trực tiếp",
    ]) await expect(department.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(department.getByRole("group", { name: "Các tiêu chí đánh giá công việc", exact: true }).getByRole("article")).toHaveCount(5);
    await expect(department.getByLabel("Nhân viên", { exact: true })).toBeDisabled();
    await expect(department.getByLabel("Mức lương thử việc (VNĐ)", { exact: true })).toBeDisabled();
    await department
      .getByLabel("Nhóm kiến thức chuyên môn", { exact: true })
      .fill("Bản nháp chưa hoàn tất");
    await department.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect.poll(() => submitted.length).toBe(1);
    expect(submitted[0].path).toMatch(/\/draft$/);
    expect(submitted[0].data.employeeInfo).toBeUndefined();
    await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();
    await page.getByRole("button", { name: "Xem HN-TEMPLATE", exact: true }).click();
    await expect(
      department.getByLabel("Nhóm kiến thức chuyên môn", { exact: true }),
    ).toHaveValue("Bản nháp chưa hoàn tất");
    await expect(
      department.getByLabel("Nhóm kiến thức chuyên môn", { exact: true }),
    ).toBeDisabled();
    await expect(department.getByLabel("Nhân viên", { exact: true })).toHaveValue(record.data.name);
    await expect(department.getByLabel("Mức lương thử việc (VNĐ)", { exact: true })).toHaveValue("10000000");
    await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(
      0,
    );
    await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();
    await page.getByRole("button", { name: "Sửa HN-TEMPLATE", exact: true }).click();
    for (let i = 1; i <= 5; i++) {
      await department
        .getByRole("group", { name: `Mức độ hoàn thành ${i}`, exact: true })
        .getByRole("radio", { name: i === 5 ? "Có" : "Tốt", exact: true }).check();
      await expect(department.getByLabel(`Điểm tiêu chí ${i}`, { exact: true })).toHaveCount(0);
      await expect(department.getByLabel(`Xếp loại tiêu chí ${i}`, { exact: true })).toHaveCount(0);
    }
    await department.getByRole("button", { name: "Xếp loại chung", exact: true }).click();
    await page.getByRole("listbox", { name: "Xếp loại chung", exact: true })
      .getByRole("option", { name: "Tốt", exact: true }).click();
    for (const [, label] of probationNarrativeFields)
      await department.getByLabel(label, { exact: true }).fill(`Nhận xét ${label}`);
    await department.getByRole("button", { name: "Đề xuất của quản lý trực tiếp", exact: true }).click();
    await page.getByRole("listbox", { name: "Đề xuất của quản lý trực tiếp", exact: true })
      .getByRole("option", { name: "Gia hạn thời gian hội nhập", exact: true }).click();
    await expect(department.locator(".evaluation-score-summary")).toHaveCount(0);
    await page.locator(".modal-body").evaluate(element => { element.scrollTop = 0; });
    await page.getByRole("dialog").screenshot({ path: `test-results/department-evaluation-sheet-${width}.png` });
    await department.getByRole("button", { name: "Lưu và gửi HR" }).click();
    await expect.poll(() => submitted.length).toBe(2);
    expect(submitted[1].data.formVersion).toBe(2);
    expect(submitted[1].data.ratings.every((rating: any) => rating.score === undefined)).toBe(true);
    expect(submitted[1].data.employeeInfo).toBeUndefined();
    await expect(department.getByLabel("Nhân viên", { exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole("tab")).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).first().click();
    await page.getByRole("button", { name: "Kết luận HN-TEMPLATE", exact: true }).click();
    const hr = page.getByRole("form", {
      name: "Đánh giá của phòng Nhân sự",
      exact: true,
    });
    for (const heading of [
      "1. Kết quả công việc",
      "2. Đánh giá năng lực",
      "3. Nhận xét của bộ phận Nhân sự",
      "4. Đề xuất của bộ phận Nhân sự",
    ])
      await expect(hr.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    const chooseHr = async (label: string, option: string) => {
      await hr.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("listbox", { name: label, exact: true }).getByRole("option", { name: option, exact: true }).click();
    };
    await chooseHr("Kết quả công việc", "Không đồng ý (nêu lý do)");
    await chooseHr("Đánh giá năng lực", "Không đồng ý (nêu nội dung khác biệt)");
    await hr
      .getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true })
      .fill("Đề nghị gia hạn");
    await chooseHr("Đề xuất của bộ phận Nhân sự", "Ký hợp đồng chính thức");
    await chooseHr("Đề xuất của bộ phận Nhân sự", "Gia hạn thời gian hội nhập");
    await expect(
      hr.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true }),
    ).toHaveValue("Đề nghị gia hạn");
    await expect(
      hr.getByRole("button", { name: "Đề xuất của bộ phận Nhân sự", exact: true }),
    ).toContainText("Gia hạn thời gian hội nhập");
    await page.getByRole("dialog").getByRole("button", { name: "Lưu đánh giá HR", exact: true }).click();
    expect(submitted.length).toBe(2);
    await expect(page.getByRole("dialog")).toBeVisible();
    await hr
      .getByLabel("Lý do không đồng ý về kết quả công việc", { exact: true })
      .fill("Cần bổ sung kết quả");
    await hr
      .getByLabel("Nội dung khác biệt về năng lực", { exact: true })
      .fill("Cần thêm thời gian quan sát");
    await page.getByRole("dialog").getByRole("button", { name: "Lưu đánh giá HR", exact: true }).click();
    await expect.poll(() => submitted.length).toBe(3);
    expect(submitted[2].data).toMatchObject({
      workAgreement: "disagree",
      competencyAgreement: "disagree",
      workReason: "Cần bổ sung kết quả",
      competencyReason: "Cần thêm thời gian quan sát",
      comments: "Đề nghị gia hạn",
      recommendation: "extend",
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("tbody tr").filter({ hasText: "HN-TEMPLATE" }).locator("td").nth(4)).toHaveText("Đã kết luận");
    await page.getByRole("button", { name: "Kết luận HN-TEMPLATE", exact: true }).click();
    await expect(hr.getByLabel("Nhận xét của bộ phận Nhân sự", { exact: true })).toHaveValue("Đề nghị gia hạn");
    const overflow = await page
      .locator(".modal")
      .evaluate((element) => element.scrollWidth > element.clientWidth + 2);
    expect(overflow).toBe(false);
  });
}

test("questionnaire offers predefined choices and retains custom answers through editing (mocked API)", async ({
  page,
}) => {
  const dossier: any = {
    id: "dossier",
    code: "NV-TEMPLATE",
    module: "employeeFiles",
    version: 1,
    status: "Chưa đủ hồ sơ",
    data: {
      candidateId: "candidate",
      name: "Nhân viên kiểm thử",
      candidateCode: "UV-TEMPLATE",
      bankName: "Ngân hàng cũ tự nhập",
      documentWorkflowVersion: 1,
    },
  };
  let submitted: any;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (json: any) => route.fulfill({ json });
    if (path.endsWith("/auth/me"))
      return reply({
        user: { id: 1, name: "Admin", role: "ADMIN", department: "IT" },
        permissions: {},
      });
    if (path.endsWith("/dashboard")) return reply({ records: [dossier] });
    if (
      path.endsWith("/records/employeeFiles/dossier") &&
      route.request().method() === "PUT"
    ) {
      submitted = route.request().postDataJSON();
      return reply(dossier);
    }
    if (path.endsWith("/records/employeeFiles")) return reply([dossier]);
    if (path.endsWith("/records/candidates"))
      return reply([
        {
          id: "candidate",
          code: "UV-TEMPLATE",
          status: "Chuẩn bị hội nhập",
          data: { name: dossier.data.name },
        },
      ]);
    return reply([]);
  });
  await page.goto("/employeeFiles");
  await page.getByRole("button", { name: "Sửa NV-TEMPLATE", exact: true }).click();
  const bankOther = page.getByRole("textbox", { name: /Ngân hàng.*- Khác/ });
  await expect(bankOther).toHaveValue("Ngân hàng cũ tự nhập");
  const bank = page.getByRole("button", {
    name: "Ngân hàng (Khác: ghi rõ)",
    exact: true,
  });
  await bank.click();
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Techcombank", exact: true })
    .click();
  await expect(bankOther).toHaveCount(0);
  await bank.click();
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Khác: ghi rõ", exact: true })
    .click();
  await bankOther.fill("Khác: Ngân hàng mới");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect.poll(() => submitted?.data?.bankName).toBe("Khác: Ngân hàng mới");
});
