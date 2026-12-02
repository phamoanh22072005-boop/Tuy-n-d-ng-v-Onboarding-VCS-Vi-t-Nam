import { test, expect } from "@playwright/test";
import { questionnaireAnswers } from "../modules/candidate-portal/questionnaire.policy.js";

for (const legacy of [false, true]) {
  test(`public questionnaire submits declaration and certificates (${legacy ? "existing draft" : "new answers"})`, async ({ page }) => {
    const token = "b".repeat(64);
    const answers = {
      birthName: "Ứng viên kiểm thử", birthDate: "1998-04-15", gender: "Nữ",
      identityNumber: "001098000001", identityIssuedOn: "2021-01-01",
      personalPhone: "0901234567", personalEmail: "questionnaire@example.com",
      permanentAddress: "Hà Nội", currentAddress: "Hà Nội", bankName: "BIDV",
      bankAccountNumber: "123456789", bankAccountOwner: "UNG VIEN",
      emergencyContact: "Người thân - 0901234568", emergencyRelationship: "Bố",
      highestTrainingLevel: "Đại học", trainingSchool: "Đại học", trainingSpecialty: "CNTT",
      ...(legacy ? { professionalCertificate: "AWS", itCertificate: "MOS", languageCertificate: "IELTS 7.5" } : {}),
    };
    let submitted: Record<string, unknown> | undefined;
    await page.route("**/api/public/employee-questionnaire/preview", route => route.fulfill({ json: { version: 1, answers } }));
    await page.route("**/api/public/employee-questionnaire/submit", route => {
      const parsed = questionnaireAnswers.safeParse(route.request().postDataJSON().answers);
      if (!parsed.success) return route.fulfill({ status: 400, json: { message: parsed.error.message } });
      submitted = parsed.data;
      return route.fulfill({ json: { message: "Đã gửi thông tin thành công." } });
    });
    await page.goto(`/employee-questionnaire#${token}`);
    await expect(page.locator("#gf-card-birthName input")).toHaveValue(answers.birthName);
    await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    await expect(page.locator("#gf-card-professionalCertificate select")).toBeVisible();
    if (!legacy) {
      for (const key of ["professional", "it", "language"]) {
        await page.locator(`#gf-card-${key}Certificate select`).selectOption("Có");
        await page.locator(`#gf-card-${key}CertificateDetails textarea`).fill(`${key} certificate details`);
      }
    }
    await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    await page.locator("#gf-card-agreed input").fill("Tôi cam đoan");
    await page.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(page.getByText(/Câu trả lời của bạn đã được ghi lại/)).toBeVisible();
    expect(submitted?.agreed).toBe("Tôi cam đoan");
    expect(submitted?.professionalCertificate).toBe("Có");
    expect(submitted?.itCertificate).toBe("Có");
    expect(submitted?.languageCertificate).toBe("Có");
    if (legacy) expect(submitted?.languageCertificateDetails).toBe("IELTS 7.5");
    expect(await page.evaluate(token => localStorage.getItem(`vcs_eq_draft_${token}`), token)).toBeNull();
  });
}
