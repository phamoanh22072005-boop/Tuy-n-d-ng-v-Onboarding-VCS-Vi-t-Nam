import test from "node:test";
import assert from "node:assert/strict";
import {
  questionnaireAnswers,
  questionnaireProjection,
  validateQuestionnaire,
} from "../modules/candidate-portal/questionnaire.policy.js";
import { createResponseLink } from "../modules/responses/response-token.js";

test("questionnaire capability is scoped, expiring and rotated", () => {
  const link = createResponseLink("/employee-questionnaire");
  const token = new URL(link.url).hash.slice(1);
  const record: any = {
    module: "employeeFiles",
    version: 4,
    data: {
      questionnaireTokenHash: link.tokenHash,
      questionnaireExpiresAt: new Date(Date.now() + 60000).toISOString(),
      birthName: "Ứng viên",
      employeeDocuments: [{ fileId: "private" }],
      acceptedOfferId: "private",
    },
  };
  assert.notEqual(link.tokenHash, token);
  validateQuestionnaire(record, token);
  assert.throws(() => validateQuestionnaire(record, "0".repeat(64)));
  assert.throws(() => validateQuestionnaire({ ...record, module: "candidates" }, token));
  assert.deepEqual(questionnaireProjection(record), {
    version: 4,
    answers: { birthName: "Ứng viên" },
  });
  record.data.questionnaireTokenHash = createResponseLink(
    "/employee-questionnaire",
  ).tokenHash;
  assert.throws(() => validateQuestionnaire(record, token));
  record.data.questionnaireTokenHash = link.tokenHash;
  record.data.questionnaireExpiresAt = new Date(0).toISOString();
  assert.throws(() => validateQuestionnaire(record, token));
});
test("public answers reject workflow, attachment and identity-link writes", () => {
  for (const key of [
    "candidateId",
    "acceptedOfferId",
    "employeeDocuments",
    "status",
    "questionnaireTokenHash",
    "__proto__",
  ])
    assert.equal(
      questionnaireAnswers.safeParse(JSON.parse(`{"${key}":"forged"}`)).success,
      false,
      key,
    );
  assert.equal(questionnaireAnswers.safeParse({ birthName: "Ứng viên" }).success, true);
  assert.equal(
    questionnaireAnswers.safeParse({ personalEmail: "invalid" }).success,
    false,
  );
});

test("public questionnaire accepts and preserves the declaration and legacy free-text certificate answers", () => {
  const parsed = questionnaireAnswers.parse({
    agreed: "Tôi cam đoan",
    professionalCertificate: "AWS Solutions Architect",
    professionalCertificateDetails: "Cấp năm 2024",
    itCertificate: "MOS Word và Excel",
    languageCertificate: "IELTS 7.5",
  });
  assert.deepEqual(parsed, {
    agreed: "Tôi cam đoan",
    professionalCertificate: "Có",
    professionalCertificateDetails: "AWS Solutions Architect\nCấp năm 2024",
    itCertificate: "Có",
    itCertificateDetails: "MOS Word và Excel",
    languageCertificate: "Có",
    languageCertificateDetails: "IELTS 7.5",
  });
  assert.deepEqual(questionnaireAnswers.parse(parsed), parsed);
  assert.equal(questionnaireProjection({ module: "employeeFiles", version: 1, data: parsed } as any).answers.agreed, "Tôi cam đoan");
  assert.deepEqual(questionnaireAnswers.parse({ professionalCertificate: "không có", itCertificate: "có" }), {
    professionalCertificate: "Không", itCertificate: "Có",
  });
  assert.equal(questionnaireAnswers.safeParse({ agreed: true }).success, false);
  assert.equal(questionnaireAnswers.safeParse({ professionalCertificate: "AWS", professionalCertificateDetails: {} }).success, false);
});
