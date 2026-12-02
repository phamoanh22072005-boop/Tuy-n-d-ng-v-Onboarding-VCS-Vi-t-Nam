import { test, expect } from "@playwright/test";

for (const role of ["DEPT_MANAGER", "ADMIN"])
for (const workflow of [undefined, 1]) {
  test(`${role} can type, check and save a draft (workflow ${workflow ?? "legacy"})`, async ({ page }) => {
    let plan: any = {
      id: "entry-plan", code: "HN-ENTRY", module: "onboarding", version: 1,
      status: "Đang hội nhập",
      data: { name: "Nhân viên nhập phiếu", department: "IT", position: "Kỹ sư", probationWorkflowVersion: workflow },
    };
    let submitted: any;
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      const reply = (json: any) => route.fulfill({ json });
      if (path.endsWith("/auth/me")) return reply({
        user: { id: 1, name: "Trưởng phòng", role, department: "IT" },
        permissions: { onboarding: { view: true, edit: true } },
      });
      if (path.endsWith("/dashboard")) return reply({ records: [plan] });
      if (path.endsWith("/records/onboarding")) {
        if (new URL(route.request().url()).searchParams.get("view") === "evaluation-options")
          return reply(plan.data.probationEvaluationDraft ? [] : [plan]);
        return reply([plan]);
      }
      if (path.endsWith("/employee-info")) return reply({
        probationMonths: 2, probationStart: "2026-10-05", probationEnd: "2026-12-04", probationSalary: 15000000,
      });
      if (path.endsWith("/draft")) {
        submitted = route.request().postDataJSON();
        plan = { ...plan, version: plan.version + 1, data: { ...plan.data, probationEvaluationDraft: submitted.data } };
        return reply(plan);
      }
      return reply([]);
    });
    await page.goto("/onboardingEvaluations");
    await expect(page.getByRole("cell", { name: "Chưa lập phiếu", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Xem HN-ENTRY", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Thêm phiếu đánh giá", exact: true }).click();
    await expect(page.getByRole("button", { name: "Mở biểu mẫu đánh giá", exact: true })).toHaveCount(0);
    const form = page.getByRole("form", { name: "Đánh giá của đơn vị / quản lý trực tiếp", exact: true });
    const employeeSelect = form.getByRole("button", { name: "Chọn nhân viên đánh giá hội nhập", exact: true });
    await expect(employeeSelect).toContainText("Chọn nhân viên");
    await expect(form.getByLabel("Nhóm kiến thức chuyên môn", { exact: true })).toBeVisible();
    await expect(page.getByText("Nhân viên / Kế hoạch hội nhập", { exact: false })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Lưu", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Lưu", exact: true })).toBeInViewport();
    await employeeSelect.click();
    await page.getByRole("listbox", { name: "Chọn nhân viên đánh giá hội nhập", exact: true })
      .getByRole("option", { name: "HN-ENTRY · Nhân viên nhập phiếu", exact: false }).click();
    await expect(employeeSelect).toContainText("Nhân viên nhập phiếu");
    await expect(form.getByLabel("Thời gian thử việc (tháng)", { exact: true })).toHaveValue("2");
    await expect(form.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-10-05");
    await expect(form.getByLabel("Đến ngày", { exact: true })).toHaveValue("2026-12-04");
    await expect(form.getByLabel("Mức lương thử việc (VNĐ)", { exact: true })).toHaveValue("15000000");
    await form.getByLabel("Nhóm kiến thức chuyên môn", { exact: true }).fill("Nội dung đánh giá đã nhập");
    const good = form.getByRole("group", { name: "Mức độ hoàn thành 1", exact: true }).getByRole("radio", { name: "Tốt", exact: true });
    await good.check();
    await expect(good).toBeChecked();
    await expect(form.getByLabel("Điểm tiêu chí 1", { exact: true })).toHaveCount(0);
    await expect(form.getByLabel("Xếp loại tiêu chí 1", { exact: true })).toHaveCount(0);
    await form.getByRole("button", { name: "Xếp loại chung", exact: true }).click();
    await page.getByRole("listbox", { name: "Xếp loại chung", exact: true }).getByRole("option", { name: "Tốt", exact: true }).click();
    if (workflow == null) await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toBeDisabled();
    else await expect(page.getByRole("button", { name: "Lưu và gửi HR", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect.poll(() => submitted?.data?.professionalKnowledge).toBe("Nội dung đánh giá đã nhập");
    expect(submitted.data.employeeInfo).toBeUndefined();
    expect(submitted.data.ratings[0]).toMatchObject({ completion: "good" });
    expect(submitted.data.overallRating).toBe("Tốt");
    await expect(page.getByRole("cell", { name: "Nháp", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Xem HN-ENTRY", exact: true }).click();
    await expect(form.getByLabel("Nhân viên", { exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Nhập đánh giá", exact: true })).toBeInViewport();
    await page.getByRole("button", { name: "Nhập đánh giá", exact: true }).click();
    await expect(form.getByLabel("Nhân viên", { exact: true })).toBeDisabled();
    await expect(form.getByLabel("Nhân viên", { exact: true })).toHaveValue("Nhân viên nhập phiếu");
    await expect(form.getByLabel("Nhóm kiến thức chuyên môn", { exact: true })).toBeEditable();
    await expect(form.getByLabel("Nhóm kiến thức chuyên môn", { exact: true })).toHaveValue("Nội dung đánh giá đã nhập");
    await expect(good).toBeChecked();
    await form.getByRole("button", { name: "Hủy", exact: true }).click();
    await page.getByRole("button", { name: "Thêm phiếu đánh giá", exact: true }).click();
    await expect(page.getByText("Không có nhân viên đủ điều kiện lập phiếu. Nhân viên cần có offer đã được đồng ý nhận việc, đang hội nhập, thuộc phạm vi của bạn và chưa có phiếu đánh giá Trưởng phòng.", { exact: true })).toBeVisible();
    await expect(employeeSelect).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Lưu", exact: true })).toBeDisabled();
  });
}
