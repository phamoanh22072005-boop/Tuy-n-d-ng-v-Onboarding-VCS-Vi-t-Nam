import test from "node:test";
import assert from "node:assert/strict";
import { hasAccess } from "../src/lib/access";
test("access requires view and requested action", () => {
  const context = {
    user: { role: "HR" },
    permissions: {
      candidates: { view: true, create: false },
      offers: { view: false, approve: true },
    },
  };
  assert.equal(hasAccess(context, "candidates"), true);
  assert.equal(hasAccess(context, "candidates", "create"), false);
  assert.equal(hasAccess(context, "offers", "approve"), false);
  assert.equal(hasAccess(context, "plans"), false);
});
test("administration is private; anonymous access is denied", () => {
  for (const role of ["HR", "DIRECTOR", "DEPT_MANAGER", "INTERVIEWER"]) {
    for (const module of ["roles", "users", "permissions"]) {
      assert.equal(
        hasAccess({ user: { role }, permissions: { [module]: { view: true } } }, module),
        false,
      );
    }
  }
  assert.equal(hasAccess({ user: null, permissions: {} }, "dashboard"), false);
  assert.equal(hasAccess({ user: { role: "ADMIN" }, permissions: {} }, "roles"), true);
});
test("reports require an eligible role and readable data", () => {
  assert.equal(
    hasAccess({ user: { role: "DIRECTOR" }, permissions: {} }, "reports"),
    false,
  );
  assert.equal(
    hasAccess(
      { user: { role: "DIRECTOR" }, permissions: { plans: { view: true } } },
      "reports",
    ),
    true,
  );
  assert.equal(
    hasAccess(
      { user: { role: "INTERVIEWER" }, permissions: { candidates: { view: true } } },
      "reports",
    ),
    false,
  );
});

test("onboarding evaluation navigation uses onboarding view permission and eligible roles", () => {
  for (const role of ["HR", "DEPT_MANAGER", "DIRECTOR"]) {
    assert.equal(
      hasAccess(
        { user: { role }, permissions: { onboarding: { view: true } } },
        "onboardingEvaluations",
      ),
      true,
    );
    assert.equal(
      hasAccess(
        { user: { role }, permissions: { onboarding: { view: false, edit: true } } },
        "onboardingEvaluations",
      ),
      false,
    );
  }
  for (const role of ["INTERVIEWER", "CUSTOM"])
    assert.equal(
      hasAccess(
        { user: { role }, permissions: { onboarding: { view: true } } },
        "onboardingEvaluations",
      ),
      false,
    );
  assert.equal(
    hasAccess({ user: null, permissions: {} }, "onboardingEvaluations"),
    false,
  );
});
