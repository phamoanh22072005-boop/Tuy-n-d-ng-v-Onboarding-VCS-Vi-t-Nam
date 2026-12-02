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
  .transform((input): Record<string, unknown> => {
    const answers: Record<string, unknown> = { ...input, candidateId: "public-questionnaire" };
    for (const key of ["professionalCertificate", "itCertificate", "languageCertificate"]) {
      const value = answers[key];
      if (typeof value !== "string" || !value.trim()) continue;
      const text = value.trim();
      if (/^có$/iu.test(text)) answers[key] = "Có";
      else if (/^không(?:\s+có)?[.!]?$/iu.test(text)) answers[key] = "Không";
      else {
        answers[key] = /^không(?:\s|$)/iu.test(text) ? "Không" : "Có";
        const detailKey = `${key}Details`;
        const detail = answers[detailKey];
        if (detail != null && typeof detail !== "string") continue;
        answers[detailKey] = [...new Set([text, typeof detail === "string" ? detail.trim() : ""].filter(Boolean))].join("\n");
      }
    }
    return answers;
  })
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
