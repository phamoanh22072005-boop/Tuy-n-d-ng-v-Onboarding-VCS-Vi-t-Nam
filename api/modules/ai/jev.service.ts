import {
  evidenceQuestions,
  parseEvidenceResponse,
} from "../../shared/policies/ai-review.js";
import type { Data } from "../../shared/domain.js";
import { AiProviderError } from "./provider-error.js";
import { geminiConfigured } from "./gemini.service.js";
import { generateCvComments } from "./cv-comments.service.js";

export const jevConfigured = () =>
  process.env.TYPESAFE_ENABLED === "true" && !!process.env.TYPESAFE_API_KEY;

export async function reviewEvidence(evidence: string, jd: Data, requirements: string[]) {
  const response = await fetch("https://api.typesafe.ai/v1/systemone", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: `Bearer ${process.env.TYPESAFE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.TYPESAFE_MODEL || "jev-latest",
      state: {
        evidence,
        jobSpecification: Object.fromEntries(
          [
            "duties",
            "responsibilities",
            "education",
            "specialty",
            "experience",
            "english",
            "computer",
            "otherRequirements",
            "softSkills",
            "certifications",
          ]
            .filter((key) => jd[key])
            .map((key) => [key, jd[key]]),
        ),
      },
      questions: evidenceQuestions(requirements),
    }),
  });
  if (!response.ok) throw new AiProviderError("jev", response.status);
  const result = parseEvidenceResponse(await response.json(), requirements);
  const withoutComments = () => ({
    ...result,
    items: result.items.map((item) => ({
      ...item,
      comment: "Chưa tạo được nhận xét chi tiết từ CV cho yêu cầu này. Vui lòng chạy lại nhận xét AI.",
      commentVersion: "unavailable" as const,
    })),
  });
  if (!geminiConfigured()) return withoutComments();
  try {
    const comments = await generateCvComments(evidence, requirements);
    return {
      ...result,
      commentModel: comments.model,
      items: result.items.map((item, index) => ({ ...item, ...comments.items[index] })),
    };
  } catch {
    // Keep the comparison result, but never substitute a score template for a
    // comment that actually describes the candidate's CV.
    return withoutComments();
  }
}
