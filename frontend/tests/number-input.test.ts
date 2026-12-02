import test from "node:test";
import assert from "node:assert/strict";
import { numberInputText, numberInputValue } from "../src/lib/number-input";
test("numeric input groups thousands while preserving decimals and partial edits", () => {
  for (const [input, expected] of [
    ["12345678", "12,345,678"],
    ["1234567.8901", "1,234,567.8901"],
    ["-12345.6", "-12,345.6"],
    ["1234.", "1,234."],
    ["", ""],
    ["0", "0"],
  ])
    assert.equal(numberInputText(input), expected);
  assert.equal(numberInputValue("12,345,678"), 12345678);
  assert.equal(numberInputValue("1,234.50"), 1234.5);
  assert.equal(numberInputValue("-1,234"), -1234);
  for (const input of ["", "-", ".", "abc", "NaN", "Infinity"])
    assert.equal(numberInputValue(input), undefined);
});
