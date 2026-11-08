import type { Module } from "../types/index.js";
import { proposals } from "./proposals.js";
import { plans } from "./plans.js";
import { positions } from "./positions.js";
import { jobDescriptions } from "./jobDescriptions.js";
import { jobs } from "./jobs.js";
import { candidates } from "./candidates.js";
import { interviews } from "./interviews.js";
import { evaluations } from "./evaluations.js";
import { offers } from "./offers.js";
import { employeeFiles } from "./employeeFiles.js";
import { onboarding } from "./onboarding.js";
import { documents } from "./documents.js";
import { users } from "./users.js";
export const modules: Module[] = [
  proposals,
  plans,
  positions,
  jobDescriptions,
  jobs,
  candidates,
  interviews,
  evaluations,
  offers,
  employeeFiles,
  onboarding,
  documents,
  users,
];
export const moduleMap: Record<string, Module> = Object.fromEntries(
  modules.map((m) => [m.key, m]),
);
