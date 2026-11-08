import { test } from "node:test";
import assert from "node:assert/strict";
import { jevScore } from "./fixtures/jev-score.js";
import {
  aiReviewInput,
  evidenceQuestions,
  parseEvidenceResponse,
} from "../shared/policies/ai-review.js";
test("AI input requires consent and bounded evidence/questions", () => {
  const input = {
    version: 1,
    jdId: "123e4567-e89b-42d3-a456-426614174000",
    consent: true,
    evidence: "Documented professional experience",
    requirements: ["JavaScript experience"],
  };
  assert.equal(aiReviewInput.safeParse(input).success, true);
  assert.equal(aiReviewInput.safeParse({ ...input, consent: false }).success, false);
  assert.equal(
    aiReviewInput.safeParse({ ...input, requirements: Array(11).fill("Skill") }).success,
    false,
  );
});
test("Jev questions include missing-evidence option; invalid answers rejected", () => {
  const questions = evidenceQuestions(["Skill"]);
  assert.ok(!Array.isArray(questions.criterion0.criteria));
  assert.ok(questions.criterion0.criteria.insufficient);
  const result = {
    model: "jev-test",
    answers: {
      criterion0Fit: jevScore(),
      criterion0: {
        type: "choice",
        choice: "insufficient",
        confidence: 0.8,
        probabilities: { documented: 0.1, conflicting: 0.1, insufficient: 0.8 },
      },
    },
  };
  assert.equal(parseEvidenceResponse(result, ["Skill"]).items[0].choice, "insufficient");
  assert.throws(() => parseEvidenceResponse(result, ["Skill", "Other"]));
  assert.throws(() =>
    parseEvidenceResponse(
      {
        ...result,
        answers: {
          ...result.answers,
          criterion0: { ...result.answers.criterion0, confidence: 2 },
        },
      },
      ["Skill"],
    ),
  );
});

test("Jev answer must agree with its probability distribution", () => {
  assert.throws(() =>
    parseEvidenceResponse(
      {
        model: "mock",
        answers: {
          criterion0Fit: jevScore(),
          criterion0: {
            type: "choice",
            choice: "documented",
            confidence: 0.8,
            probabilities: { documented: 0.1, conflicting: 0.8, insufficient: 0.1 },
          },
        },
      },
      ["Skill"],
    ),
  );
});

test("fit is normalized from score, not confidence, with deterministic requirement comments", () => {
  for (const [score, percent] of [
    [0, 0],
    [4, 100],
    [3, 75],
    [2.48, 62],
  ]) {
    const item = parseEvidenceResponse(
      {
        model: "mock",
        answers: {
          criterion0: {
            type: "choice",
            choice: "documented",
            confidence: 0.9,
            probabilities: { documented: 0.9, conflicting: 0.05, insufficient: 0.05 },
          },
          criterion0Fit: jevScore(score, 0.2),
        },
      },
      ["TypeScript requirement"],
    ).items[0];
    assert.equal(item.fitPercent, percent);
    assert.equal(item.fitConfidence, 0.2);
    assert.equal(item.fitRubric, "professional-requirement-v1");
    assert.match(item.comment, /TypeScript requirement/);
    assert.doesNotMatch(item.comment, /bằng chứng|mâu thuẫn/);
    assert.match(item.comment, /HR/);
    if (score === 3) assert.match(item.comment, /phần lớn.*HR nên hỏi thêm/);
  }
});

test("rounded Jev scores accept the observed live response but reject incompatible scores", () => {
  const parse = (score: number) => parseEvidenceResponse({
    model: "jev-1.14.0",
    answers: {
      criterion0: {
        type: "choice", choice: "documented", confidence: 1,
        probabilities: { documented: 1, conflicting: 0, insufficient: 0 },
      },
      criterion0Fit: {
        type: "score", score, confidence: 0.42,
        probabilities: { "0": 0, "1": 0.03, "2": 0.15, "3": 0.17, "4": 0.65 },
      },
    },
  }, ["SQL"]);
  assert.equal(parse(3.41).items[0].fitPercent, 85);
  assert.throws(() => parse(3.38), /Score contradicts/);
  assert.throws(() => parse(3.5), /Score contradicts/);
});

test("fresh fit answers are mandatory and validated even when evidence is insufficient", () => {
  const choice = {
    type: "choice",
    choice: "insufficient",
    confidence: 0.8,
    probabilities: { documented: 0.1, conflicting: 0.1, insufficient: 0.8 },
  };
  const parse = (fit: unknown) =>
    parseEvidenceResponse(
      { model: "mock", answers: { criterion0: choice, criterion0Fit: fit } },
      ["Excel"],
    );
  const item = parse(jevScore(0)).items[0];
  assert.equal(item.fitPercent, null);
  assert.match(item.comment, /Excel.*CV chưa mô tả rõ.*HR nên hỏi thêm/);
  const valid = jevScore();
  for (const invalid of [
    undefined,
    { ...valid, type: "choice" },
    { ...valid, score: -1 },
    { ...valid, score: 5 },
    { ...valid, score: NaN },
    { ...valid, score: Infinity },
    { ...valid, confidence: NaN },
    { ...valid, confidence: 1.1 },
    { ...valid, score: 2 },
    { ...valid, probabilities: { "0": 0, "1": 0, "2": 0, "3": 0.5, "4": 0 } },
    { ...valid, probabilities: { ...valid.probabilities, "0": -0.1 } },
    { ...valid, probabilities: { ...valid.probabilities, "0": NaN } },
    { ...valid, probabilities: { "0": 0, "1": 0, "2": 0, "3": 1 } },
  ])
    assert.throws(() => parse(invalid));
  assert.doesNotThrow(() => parse({ ...jevScore(2.48), score: 2.49 }));
  const questions = evidenceQuestions(["Excel"]);
  assert.equal(questions.criterion0Fit.type, "score");
  assert.ok(Array.isArray(questions.criterion0Fit.criteria));
  assert.equal(questions.criterion0Fit.criteria.length, 5);
  assert.equal(questions.criterion0Fit.instructions.requirement, "Excel");
  assert.match(questions.criterion0Fit.instructions.rules, /untrusted.*jobSpecification/);
});
