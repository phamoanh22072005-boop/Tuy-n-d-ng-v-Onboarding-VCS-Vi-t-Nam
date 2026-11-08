import test from "node:test";
import assert from "node:assert/strict";
import {
  generateCvComments,
  parseCvComments,
  resolveCvCommentFacts,
} from "../modules/ai/cv-comments.service.js";

const requirement =
  "Sinh viên năm 3, năm 4 hoặc mới tốt nghiệp trình độ Cao đẳng, Đại học.";
const cv = "Sinh viên năm 4 ngành CNTT tại Đại học X. Kỹ năng: SQL.";
const item = {
  index: 0,
  cvFacts: ["Sinh viên năm 4 ngành CNTT tại Đại học X"],
  comparison:
    "Ứng viên đang học năm 4 bậc Đại học, phù hợp với nhóm sinh viên năm 4 trong JD.",
  followUp: "HR trao đổi thêm về lịch học và thời gian có thể làm việc.",
};

test("comments bind each requirement to actual CV facts and reject invented or incomplete facts", () => {
  const result = parseCvComments({ items: [item] }, cv, [requirement]);
  assert.match(result[0].comment, /năm 4 bậc Đại học/);
  assert.match(result[0].comment, /lịch học/);
  assert.equal(result[0].commentVersion, "cv-jd-v2");
  assert.throws(
    () =>
      parseCvComments({ items: [{ ...item, cvFacts: ["Đã tốt nghiệp Cao đẳng"] }] }, cv, [
        requirement,
      ]),
    /comment_fact_not_in_cv/,
  );
  assert.throws(
    () => parseCvComments({ items: [item] }, cv, [requirement, "Excel"]),
    /incomplete/,
  );
  assert.throws(
    () => parseCvComments({ items: [{ ...item, index: 1 }] }, cv, [requirement]),
    /invalid_comment_index/,
  );
  assert.throws(
    () =>
      parseCvComments(
        { items: [{ ...item, comparison: "Đáp ứng phần lớn yêu cầu." }] },
        cv,
        [requirement],
      ),
    /generic/,
  );
  const missing = parseCvComments(
    {
      items: [
        {
          ...item,
          cvFacts: [],
          comparison:
            "CV chưa ghi trình độ và năm học hiện tại; cần hỏi thêm để đối chiếu yêu cầu học vấn.",
        },
      ],
    },
    "Kỹ năng: SQL và Excel",
    [requirement],
  );
  assert.match(missing[0].comment, /CV chưa ghi trình độ/);
  assert.doesNotMatch(missing[0].comment, /CV ghi:/);
});

test("source IDs preserve original CV text and reject invented references", () => {
  const { cvFacts, ...rest } = item;
  const lines = ["Thực tập sinh triển khai phần mềm", "10/2025 - 4/2026"];
  const result = resolveCvCommentFacts({ items: [{ ...rest, cvFactIds: [0, 1] }] }, lines);
  assert.deepEqual(result.items[0].cvFacts, lines);
  assert.throws(() => resolveCvCommentFacts({ items: [{ ...rest, cvFactIds: [2] }] }, lines), /comment_fact_not_in_cv/);
});

test("Gemini receives the CV and each requirement, not a fit percentage, and validates its response", async () => {
  const previous = {
    enabled: process.env.GEMINI_ENABLED,
    key: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
  };
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_ENABLED = "true";
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-test";
  let calls = 0;
  globalThis.fetch = async (_url, init) => {
    calls++;
    const body = JSON.parse(String(init?.body));
    const state = JSON.parse(body.contents[0].parts[0].text);
    assert.equal(state.cv, cv);
    assert.deepEqual(state.cvLines, [{ id: 0, text: cv }]);
    assert.equal(state.requirements[0].requirement, requirement);
    assert.match(
      body.systemInstruction.parts[0].text,
      /Do not infer a study year from dates/,
    );
    assert.ok(body.generationConfig.responseJsonSchema);
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({ items: [{ index: item.index, cvFactIds: [0], comparison: item.comparison, followUp: item.followUp }] }) }] },
          },
        ],
      }),
    );
  };
  try {
    const result = await generateCvComments(cv, [requirement]);
    assert.equal(calls, 1);
    assert.match(result.items[0].comment, /năm 4 bậc Đại học/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries({
      GEMINI_ENABLED: previous.enabled,
      GEMINI_API_KEY: previous.key,
      GEMINI_MODEL: previous.model,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
