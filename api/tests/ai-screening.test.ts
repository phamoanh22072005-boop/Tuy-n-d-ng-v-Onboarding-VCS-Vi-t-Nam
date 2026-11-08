import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aiSourceFingerprint,
  aiSourceIsStale,
  bindCanonicalCriteria,
  canonicalCriteria,
  evidenceCoverage,
  screeningComment,
  screeningRecommendation,
  structuredScreeningInput,
} from "../shared/policies/ai-screening.js";
import {
  aiReviewInput,
  evidenceQuestions,
  parseEvidenceResponse,
} from "../shared/policies/ai-review.js";

test("screening proposals distinguish conflicts from missing or uncertain evidence", () => {
  const item = {
    requirement: "Three years experience",
    label: "Kinh nghiệm",
    choice: "documented",
    confidence: 0.9,
  };
  assert.equal(screeningRecommendation([]).status, "needs_review");
  assert.equal(screeningRecommendation([item]).status, "documented");
  assert.equal(
    screeningRecommendation([{ ...item, choice: "insufficient" }]).status,
    "needs_review",
  );
  assert.equal(
    screeningRecommendation([{ ...item, choice: "conflicting", confidence: 0.79 }])
      .status,
    "needs_review",
  );
  const result = screeningRecommendation([
    { ...item, choice: "conflicting", confidence: 0.8 },
    { ...item, choice: "insufficient" },
  ]);
  assert.equal(result.status, "propose_rejection");
  assert.equal(result.conflicts[0].requirement, item.requirement);
  assert.equal(result.uncertain.length, 1);
});

test("canonical professional criteria are deterministic, labeled and exclude personal/duty fields", () => {
  const data = {
    gender: "Nam",
    age: "25",
    duties: "Do work",
    education: " Degree ",
    specialty: "Accounting",
    experience: "3 years",
    computer: "Excel",
    softSkills: "Communication",
    english: "B2",
    certifications: "CPA",
    otherRequirements: "Travel",
  };
  const criteria = canonicalCriteria(data);
  assert.equal(criteria.length, 8);
  assert.equal(criteria[0].requirement, "Degree");
  assert.deepEqual(
    criteria.map((c) => c.id),
    [
      "education",
      "specialty",
      "experience",
      "computer",
      "softSkills",
      "english",
      "certifications",
      "otherRequirements",
    ],
  );
  assert.ok(criteria.every((c) => c.label));
  assert.deepEqual(
    bindCanonicalCriteria(
      data,
      criteria.map((c) => c.requirement),
    ),
    criteria,
  );
  assert.throws(() => bindCanonicalCriteria(data, ["Custom hiring rubric"]));
  assert.throws(() =>
    bindCanonicalCriteria(data, criteria.map((c) => c.requirement).reverse()),
  );
  assert.throws(() =>
    bindCanonicalCriteria(
      data,
      criteria.slice(1).map((c) => c.requirement),
    ),
  );
  assert.deepEqual(
    canonicalCriteria({ age: "25", gender: "Nam", education: "  ", experience: 3 }),
    [],
  );
  assert.throws(() => bindCanonicalCriteria({}, []));
  assert.throws(() =>
    bindCanonicalCriteria({ education: "x".repeat(1001) }, ["x".repeat(1001)]),
  );
});

test("structured requests require JD revision and exact canonical binding; legacy remains accepted", () => {
  const legacy = {
    version: 1,
    jdId: "123e4567-e89b-42d3-a456-426614174000",
    consent: true,
    evidence: "Documented professional experience",
    requirements: ["Manual criterion"],
  };
  assert.equal(aiReviewInput.safeParse(legacy).success, true);
  assert.equal(structuredScreeningInput.safeParse(legacy).success, false);
  const input = { ...legacy, mode: "structured", jdVersion: 2 };
  assert.equal(structuredScreeningInput.safeParse(input).success, true);
  for (const invalid of [
    { ...input, consent: false },
    { ...input, jdVersion: 0 },
    { ...input, sourceFingerprint: "forged" },
    { ...input, requirements: [] },
  ])
    assert.equal(structuredScreeningInput.safeParse(invalid).success, false);
});

test("mock Choice results produce coverage over all JS criteria, not provider confidence or HR fit", () => {
  const requirements = ["Degree", "Excel", "B2"];
  const choices = ["documented", "conflicting", "insufficient"] as const;
  assert.equal(Object.keys(evidenceQuestions(requirements)).length, 6);
  const parsed = parseEvidenceResponse(
    {
      model: "mock",
      answers: Object.fromEntries(
        choices.flatMap((choice, i) => [
          [
            `criterion${i}`,
            {
              type: "choice",
              choice,
              confidence: 0.8,
              probabilities: Object.fromEntries(
                choices.map((key) => [key, key === choice ? 0.8 : 0.1]),
              ),
            },
          ],
          [
            `criterion${i}Fit`,
            {
              type: "score",
              score: 3,
              confidence: 0.6,
              probabilities: { "0": 0, "1": 0, "2": 0, "3": 1, "4": 0 },
            },
          ],
        ]),
      ),
    },
    requirements,
  );
  assert.equal(evidenceCoverage(parsed.items), 33);
  assert.equal(evidenceCoverage([]), null);
  assert.equal(evidenceCoverage([{ choice: "insufficient" }]), 0);
  assert.equal(evidenceCoverage([{ choice: "documented" }]), 100);
  assert.match(screeningComment("insufficient"), /CV chưa mô tả rõ.*trước khi kết luận/);
  assert.match(screeningComment("conflicting"), /HR nên trao đổi/);
});

const candidate = {
  id: "candidate",
  version: 1,
  data: {
    cvFile: "file-1",
    position: "Accountant",
    school: "University",
    specialty: "Accounting",
    skills: "Excel",
  },
};
const jd = { id: "jd", version: 4, data: {} };
test("Gemini and Jev writes, workflow, HR fit and personal fields do not invalidate either source", () => {
  for (const sourceJd of [undefined, jd]) {
    const saved = { sourceFingerprint: aiSourceFingerprint(candidate, sourceJd) };
    const changed = {
      ...candidate,
      version: 20,
      data: {
        ...candidate.data,
        geminiSummary: { model: "mock" },
        aiReview: { model: "mock" },
        fit: 99,
        fitPercent: 80,
        notes: "HR",
        gender: "Nữ",
        birthDate: "2000-01-01",
      },
    };
    assert.equal(aiSourceIsStale(saved, changed, sourceJd), false);
    assert.equal(aiSourceIsStale({}, changed, sourceJd), true);
    assert.equal(aiSourceIsStale(undefined, changed, sourceJd), true);
    for (const key of ["cvFile", "position", "school", "specialty", "skills"])
      assert.equal(
        aiSourceIsStale(
          saved,
          { ...candidate, data: { ...candidate.data, [key]: "new" } },
          sourceJd,
        ),
        true,
        key,
      );
  }
});
test("Jev follows JD identity/revision while Gemini is independent of JD", () => {
  const saved = { sourceFingerprint: aiSourceFingerprint(candidate, jd) };
  assert.equal(aiSourceIsStale(saved, candidate, { ...jd, version: 5 }), true);
  assert.equal(aiSourceIsStale(saved, candidate, { ...jd, id: "other" }), true);
  assert.equal(aiSourceIsStale(saved, candidate), true);
  assert.equal(
    aiSourceFingerprint({
      ...candidate,
      data: { ...candidate.data, cvFile: { fileId: "file-1" } },
    }),
    aiSourceFingerprint(candidate),
  );
});
test("both active shared policies and JS fields remain identical", () => {
  for (const path of ["policies/ai-screening.ts", "modules/fields.ts"])
    assert.equal(
      readFileSync(new URL(`../shared/${path}`, import.meta.url), "utf8"),
      readFileSync(new URL(`../../frontend/src/shared/${path}`, import.meta.url), "utf8"),
    );
});
