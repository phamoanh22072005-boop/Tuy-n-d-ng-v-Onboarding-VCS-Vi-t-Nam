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
