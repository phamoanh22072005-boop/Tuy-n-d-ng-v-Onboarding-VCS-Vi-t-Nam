import test from "node:test";
import assert from "node:assert/strict";
import { createJdRefresh } from "../src/features/ai/jd-refresh";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test("JD refresh really reloads; latest revision/retirement wins over late requests", async () => {
  const requests: {
    signal: AbortSignal;
    result: ReturnType<typeof deferred<string[]>>;
  }[] = [];
  const commits: { rows: string[]; fill: boolean }[] = [];
  const failures: unknown[] = [];
  let pending = 0;
  const loader = createJdRefresh(
    (signal) => {
      const result = deferred<string[]>();
      requests.push({ signal, result });
      return result.promise; // Deliberately ignores abort to verify sequence protection.
    },
    () => {
      pending++;
    },
    (rows, fill) => commits.push({ rows, fill }),
    (error) => failures.push(error),
  );
  const initial = loader.refresh();
  const explicitFill = loader.refresh(true);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].signal.aborted, true);
  requests[1].result.resolve(["revision-2"]);
  await explicitFill;
  requests[0].result.resolve(["revision-1"]);
  await initial;
  assert.deepEqual(commits, [{ rows: ["revision-2"], fill: true }]);

  const focus = loader.refresh();
  const conflict = loader.refresh();
  requests[3].result.resolve([]); // Selected JD retired.
  await conflict;
  requests[2].result.reject(new Error("Obsolete failure"));
  await focus;
  assert.deepEqual(commits.at(-1), { rows: [], fill: false });
  assert.deepEqual(failures, []);
  assert.equal(pending, 4);
  loader.dispose();
});

test("refresh failures are surfaced and disposal blocks all late updates and future loads", async () => {
  const requests = [deferred<string[]>(), deferred<string[]>()];
  const signals: AbortSignal[] = [];
  const events: string[] = [];
  const loader = createJdRefresh(
    (signal) => {
      signals.push(signal);
      return requests[signals.length - 1].promise;
    },
    () => events.push("pending"),
    () => events.push("commit"),
    () => events.push("error"),
  );
  const failed = loader.refresh();
  requests[0].reject(new Error("Unavailable"));
  await failed;
  assert.deepEqual(events, ["pending", "error"]);
  const unmounted = loader.refresh();
  loader.dispose();
  assert.equal(signals[1].aborted, true);
  requests[1].resolve(["late"]);
  await unmounted;
  await loader.refresh(true);
  assert.deepEqual(events, ["pending", "error", "pending"]);
  assert.equal(signals.length, 2);
});
