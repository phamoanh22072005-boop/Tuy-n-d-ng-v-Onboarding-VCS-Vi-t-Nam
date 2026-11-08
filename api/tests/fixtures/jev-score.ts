/** Mock only: a score distribution independent of choice confidence. */
export function jevScore(score = 3, confidence = 0.6) {
  return {
    type: "score",
    score,
    confidence,
    probabilities: Object.fromEntries(
      [0, 1, 2, 3, 4].map((level) => [
        String(level),
        Math.max(0, 1 - Math.abs(level - score)),
      ]),
    ),
  };
}
