import { moduleMap } from "../modules/index.js";
import { Role, Action } from "../types/index";

export function can(role: Role, module: string, action: Action): boolean {
  if (!moduleMap[module]) return false;
  if (role === "ADMIN") return true;
  if (module === "users") return false;
  if (role === "HR") {
    if (module === "proposals") return ["view", "approve"].includes(action);
    if (["plans", "offers"].includes(module) && action === "approve") return false;
    return true;
  }
  if (role === "DIRECTOR")
    return (
      action === "view" || (["plans", "offers"].includes(module) && action === "approve")
    );
  if (role === "DEPT_MANAGER")
    return (
      (module === "proposals" && action !== "approve") ||
      (["evaluations", "onboarding"].includes(module) &&
        ["view", "create", "edit"].includes(action)) ||
      ([
        "positions",
        "jobDescriptions",
        "candidates",
        "interviews",
        "employeeFiles",
      ].includes(module) &&
        action === "view")
    );
  return (
    (["interviews", "candidates", "onboarding"].includes(module) && action === "view") ||
    (module === "evaluations" && ["view", "create", "edit"].includes(action))
  );
}
