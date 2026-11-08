type AccessContext = {
  user: { role: string } | null;
  permissions: Record<string, Record<string, boolean>>;
};

export function hasAccess(
  context: AccessContext,
  module: string,
  action = "view",
): boolean {
  if (!context.user) return false;
  if (context.user.role === "ADMIN") return true;
  if (["users", "roles", "permissions"].includes(module)) return false;
  if (module === "dashboard") return action === "view";
  if (module === "onboardingEvaluations")
    return (
      action === "view" &&
      ["HR", "DEPT_MANAGER", "DIRECTOR"].includes(context.user.role) &&
      hasAccess(context, "onboarding")
    );
  if (module === "reports")
    return (
      action === "view" &&
      ["HR", "DIRECTOR"].includes(context.user.role) &&
      Object.values(context.permissions).some((permission) => permission.view)
    );
  return !!context.permissions[module]?.view && !!context.permissions[module]?.[action];
}
