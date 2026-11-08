import test from "node:test";
import assert from "node:assert/strict";
import {
  applicationReceiptTemplate,
  sendApplicationReceipt,
} from "../modules/mail/application-receipt.js";
import {
  cvSummarySchema,
  geminiSummaryInput,
  summarizeCv,
} from "../modules/ai/gemini.service.js";
import type { RecordItem } from "../shared/domain.js";
test("receipt confirms reception, not employment; unconfigured SMTP does not fail application", async () => {
  const record = {
    code: "UV-2026-DEMO",
    data: { name: "Test", position: "Kế toán", email: "test@example.com" },
  } as unknown as RecordItem;
  const mail = applicationReceiptTemplate(record);
  assert.match(mail.body, /UV-2026-DEMO/);
  assert.match(mail.body, /không phải thông báo trúng tuyển/);
  const host = process.env.SMTP_HOST;
  delete process.env.SMTP_HOST;
  try {
    assert.equal(await sendApplicationReceipt(record), "not_configured");
  } finally {
    if (host !== undefined) process.env.SMTP_HOST = host;
  }
});
test("Gemini validates consent and factual-only structured output", () => {
  assert.equal(
    geminiSummaryInput.safeParse({
      version: 1,
      evidence: "Professional evidence text",
      consent: false,
    }).success,
    false,
  );
  assert.equal(
    cvSummarySchema.safeParse({
      education: [],
      skills: [],
      experience: [],
      certifications: [],
      missingInformation: [],
      score: 90,
    }).success,
    false,
  );
});
test("Gemini request uses server key, factual prompt and validates response without live calls", async () => {
  const originalFetch = globalThis.fetch,
    originalModel = process.env.GEMINI_MODEL,
    originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_MODEL = "gemini-2.5-flash";
  process.env.GEMINI_API_KEY = "test-key";
  const summary = {
    education: [],
    skills: ["Excel"],
    experience: [],
    certifications: [],
    missingInformation: [],
  };
  globalThis.fetch = async (url, init) => {
    assert.equal(
      String(url),
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    );
    assert.equal((init?.headers as Record<string, string>)["x-goog-api-key"], "test-key");
    const body = JSON.parse(init?.body as string);
    assert.match(body.systemInstruction.parts[0].text, /Never score, rank/);
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify(summary) }] },
          },
        ],
      }),
      { status: 200 },
    );
  };
  try {
    assert.deepEqual(
      (await summarizeCv("Documented professional information")).summary,
      summary,
    );
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS" }] }));
    await assert.rejects(summarizeCv("Documented professional information"));
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of [
      ["GEMINI_MODEL", originalModel],
      ["GEMINI_API_KEY", originalKey],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
