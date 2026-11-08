import test from "node:test";
import assert from "node:assert/strict";
import { candidates } from "../src/shared/modules/candidates";
import { candidates as apiCandidates } from "../../api/shared/modules/candidates";
import { candidateStatuses } from "../../api/modules/records/candidate-status";

test("candidate statuses preserve Vietnamese labels across UI and API", () => {
  assert.equal(candidates.states?.length, 15);
  assert.deepEqual(candidates.states, apiCandidates.states);
  for (const status of candidates.states || []) {
    assert.doesNotMatch(status, /[?\uFFFD]/);
    assert.match(status, /[^\x00-\x7F]/);
  }
  for (const status of Object.values(candidateStatuses)) {
    assert.ok(candidates.states?.includes(status));
  }
  assert.equal(candidateStatuses.screening, "Ch\u1edd s\u00e0ng l\u1ecdc");
});
