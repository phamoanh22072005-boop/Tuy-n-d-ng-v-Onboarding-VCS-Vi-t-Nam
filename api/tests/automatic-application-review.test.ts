import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { jevScore } from "./fixtures/jev-score.js";
import {
  automaticallyReviewApplication,
  isAutomaticApplication,
  reviewApplicationFile,
  publicScreeningResult,
} from "../modules/ai/automatic-application-review.js";
import { pool } from "../database/mysql.js";
import type { RecordItem } from "../shared/domain.js";
import { extractCvText } from "../modules/ai/cv-text.js";

test("opt-in OCR transcribes image CV before Jev and rejects provider failures", async () => {
  const enabled = process.env.GEMINI_ENABLED;
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_ENABLED = "true";
  process.env.GEMINI_API_KEY = "mock";
  const fetchMock = mock.method(globalThis, "fetch", async (_url: any, init: any) => {
    const body = JSON.parse(init.body);
    assert.equal(body.contents[0].parts[0].inlineData.mimeType, "image/png");
    assert.match(body.systemInstruction.parts[0].text, /Do not invent/);
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [
                { text: "Three years professional TypeScript development experience." },
              ],
            },
          },
        ],
      }),
    );
  });
  try {
    const text = await extractCvText(
      { mime: "image/png", buffer: Buffer.from("mock image") },
      { allowOcr: true },
    );
    assert.match(text, /TypeScript/);
    assert.equal(fetchMock.mock.callCount(), 1);
    await assert.rejects(
      extractCvText({ mime: "image/png", buffer: Buffer.from("mock") }),
      /unsupported_cv_format/,
    );
    process.env.GEMINI_ENABLED = "false";
    await assert.rejects(
      extractCvText(
        { mime: "image/png", buffer: Buffer.from("mock") },
        { allowOcr: true },
      ),
      /cv_ocr_not_configured/,
    );
  } finally {
    fetchMock.mock.restore();
    if (enabled === undefined) delete process.env.GEMINI_ENABLED;
    else process.env.GEMINI_ENABLED = enabled;
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  }
});

test("public submission result shows evidence classification without leaking internal review metadata", () => {
  const record = {
    data: { automaticAiReview: { status: "failed" } },
  } as unknown as RecordItem;
  assert.equal(publicScreeningResult(record).status, "needs_review");
  record.data.automaticAiReview = {
    status: "needs_review",
    reason: "cv_no_professional_content",
  };
  assert.match(publicScreeningResult(record).message, /chọn đúng CV/);
  record.data.automaticAiReview = { status: "completed" };
  record.data.automaticAiReview.status = "completed";
  record.data.aiReview = {
    by: "Internal HR",
    sourceFingerprint: "private",
    evidenceCoveragePercent: 0,
    items: [
      {
        label: "Kinh nghiệm",
        requirement: "Three years",
        choice: "conflicting",
        confidence: 0.9,
        internal: "private",
        fitRubric: "professional-requirement-v1",
        fitPercent: 25,
        fitConfidence: 0.6,
        probabilities: { private: true },
        comment: "Mức đáp ứng còn hạn chế",
      },
    ],
  };
  const result = publicScreeningResult(record);
  assert.equal(result.status, "propose_rejection");
  assert.match(result.message, /chưa phải quyết định loại/);
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(result.items?.[0].fitPercent, 25);
  assert.equal(result.items?.[0].comment, "Mức đáp ứng còn hạn chế");
  assert.equal("fitConfidence" in result.items![0], false);
  assert.equal("fitRubric" in result.items![0], false);
  record.data.aiReview.items[0].choice = "insufficient";
  assert.equal(publicScreeningResult(record).status, "needs_review");
  record.data.aiReview.items[0].choice = "documented";
  assert.equal(publicScreeningResult(record).status, "documented");
});

test("local CV parser extracts PDF text and rejects image files instead of sending binary to Jev", async () => {
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const stream =
    "BT /F1 12 Tf 50 150 Td (Professional experience with Excel and accounting) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  assert.match(
    await extractCvText({ mime: "application/pdf", buffer: Buffer.from(pdf) }),
    /experience with Excel/,
  );
  await assert.rejects(
    extractCvText({ mime: "image/png", buffer: Buffer.from("image") }),
    /unsupported_cv_format/,
  );
});

test("only public web submissions trigger automatic AI, not HR choosing Website source", () => {
  const record = {
    module: "candidates",
    createdBy: null,
    data: { applicationChannel: "public_web", jobId: "job", source: "Website VCS" },
  } as unknown as RecordItem;
  assert.equal(isAutomaticApplication(record), true);
  assert.equal(isAutomaticApplication({ ...record, createdBy: 7 }), false);
  assert.equal(
    isAutomaticApplication({ ...record, data: { source: "Website VCS" } }),
    false,
  );
});

test("automatic processing skips HR records and records missing configuration without provider calls", async () => {
  let createdBy: number | null = 7;
  const writes: any[] = [];
  const execute = mock.method(pool, "execute", (async (sql: string, params: any[]) => {
    if (sql.startsWith("SELECT"))
      return [
        [
          {
            id: "candidate",
            module: "candidates",
            created_by: createdBy,
            version: 1,
            data: {
              applicationChannel: "public_web",
              jobId: "job",
              automaticAiReview: { status: "pending" },
            },
          },
        ],
        [],
      ];
    writes.push(params);
    return [{ affectedRows: 1 }, []];
  }) as any);
  const fetchMock = mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected provider call");
  });
  const previous = process.env.TYPESAFE_ENABLED;
  process.env.TYPESAFE_ENABLED = "false";
  try {
    await automaticallyReviewApplication("candidate");
    assert.equal(writes.length, 0);
    createdBy = null;
    await automaticallyReviewApplication("candidate");
    assert.equal(JSON.parse(writes[0][0]).status, "not_configured");
    assert.equal(fetchMock.mock.callCount(), 0);
  } finally {
    execute.mock.restore();
    fetchMock.mock.restore();
    if (previous === undefined) delete process.env.TYPESAFE_ENABLED;
    else process.env.TYPESAFE_ENABLED = previous;
  }
});

test("automatic review sends the CV and professional JD criteria and rejects incomplete responses", async () => {
  const original = globalThis.fetch;
  const previousGemini = process.env.GEMINI_ENABLED;
  process.env.GEMINI_ENABLED = "false";
  const jd = {
    data: { skills: "ignored", education: "Đại học", gender: "Nam" },
  } as unknown as RecordItem;
  let answers: Record<string, unknown> = {
    criterion0Fit: jevScore(),
    criterion0: {
      type: "choice",
      choice: "documented",
      confidence: 0.9,
      probabilities: { documented: 0.9, conflicting: 0.05, insufficient: 0.05 },
    },
  };
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init?.body as string);
    assert.equal(String(url), "https://api.typesafe.ai/v1/systemone");
    assert.equal(body.model, process.env.TYPESAFE_MODEL || "jev-latest");
    assert.equal(body.state.evidence, "Professional CV evidence");
    assert.deepEqual(body.state.jobSpecification, { education: "Đại học" });
    assert.equal(body.questions.criterion0.instructions.requirement, "Đại học");
    return new Response(JSON.stringify({ model: "jev-test", answers }));
  };
  try {
    const result = await reviewApplicationFile("Professional CV evidence", jd);
    assert.equal(result.evidenceCoveragePercent, 100);
    assert.equal(result.items[0].label, "Trình độ học vấn");
    assert.equal(result.items[0].fitPercent, 75);
    assert.equal(result.items[0].commentVersion, "unavailable");
    assert.match(result.items[0].comment, /Chưa tạo được nhận xét chi tiết từ CV/);
    delete answers.criterion0Fit;
    await assert.rejects(reviewApplicationFile("Professional CV evidence", jd));
    answers = {};
    await assert.rejects(reviewApplicationFile("Professional CV evidence", jd));
  } finally {
    globalThis.fetch = original;
    if (previousGemini === undefined) delete process.env.GEMINI_ENABLED;
    else process.env.GEMINI_ENABLED = previousGemini;
  }
});
