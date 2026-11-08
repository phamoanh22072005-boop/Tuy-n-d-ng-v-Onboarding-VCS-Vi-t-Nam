import { z } from "zod";
import { employeeQuestionnaireFields } from "../../shared/modules/employee-questionnaire.js";
import { dataSchema } from "../../shared/validation/record.schema.js";
import { hashResponseToken } from "../responses/response-token.js";
import { fail } from "../../utils/http-error.js";
import type { RecordItem } from "../../shared/domain.js";

export const questionnaireAnswers = z
  .object(
    Object.fromEntries(
      employeeQuestionnaireFields.map((field) => [field.key, z.unknown().optional()]),
    ),
  )
  .strict()
  .transform((input): Record<string, unknown> => ({
    ...input,
    candidateId: "public-questionnaire",
  }))
  .pipe(dataSchema("employeeFiles", true))
  .transform((validated) =>
    Object.fromEntries(
      employeeQuestionnaireFields
        .filter((field) => validated[field.key] !== undefined)
        .map((field) => [field.key, validated[field.key]]),
    ),
  );

export function validateQuestionnaire(record: RecordItem, token: string) {
  const expiry = Date.parse(record.data.questionnaireExpiresAt || "");
  if (
    record.module !== "employeeFiles" ||
    record.data.questionnaireTokenHash !== hashResponseToken(token) ||
    !Number.isFinite(expiry) ||
    expiry <= Date.now()
  )
    throw fail(
      "Liên kết đã hết hạn, đã gửi hoặc được thay thế. Vui lòng liên hệ HR.",
      410,
    );
}
export function questionnaireProjection(record: RecordItem) {
  return {
    version: record.version,
    answers: Object.fromEntries(
      employeeQuestionnaireFields
        .filter((f) => record.data[f.key] !== undefined)
        .map((f) => [f.key, record.data[f.key]]),
    ),
  };
}
