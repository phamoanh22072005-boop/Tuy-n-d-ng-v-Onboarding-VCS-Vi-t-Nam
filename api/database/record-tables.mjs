// Only these persisted business modules may select a SQL identifier.
export const recordTables = Object.freeze({
  plans: 'recruitment_plans',
  candidates: 'candidates',
  interviews: 'interviews',
  evaluations: 'evaluations',
  offers: 'offers',
  onboarding: 'onboarding',
  employeeFiles: 'employee_files',
  proposals: 'recruitment_proposals',
  positions: 'positions',
  jobDescriptions: 'job_descriptions',
  tests: 'recruitment_tests',
  jobs: 'job_postings',
  documents: 'documents',
  permissions: 'permission_profiles',
});

export function recordTable(module) {
  if (!Object.hasOwn(recordTables, module))
    throw new Error(`Unknown persisted record module: ${module}`);
  return `\`${recordTables[module]}\``;
}
