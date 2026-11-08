# Approved follow-up ? first implementation batch

- Restarted existing Docker MySQL container; did not reset or seed database.
- Started local API (4000) and web (3000).
- Fixed Playwright default URL and development-origin whitelist (login previously rejected web on port 3000). Production origin rules unchanged.
- Added JD-to-job draft copying of duties/responsibilities/authority, job requirements, benefits/treatment and working hours; HR may edit draft content. No copying of age/gender into job requirements.
- Added optional approved-plan link to manually entered candidates.
- Added plan-detail recruitment funnel using exact plan -> JD -> job -> candidate references, unique candidates, completed interviews, offers, candidate-accepted offers, remaining headcount and capped completion percentage. Does not guess linkage for legacy same-position records. Statistics are limited to visible dashboard data.
- Added regression unit tests and read-only live API/browser tests.

Verification: 34 API unit tests passed; 3 targeted browser/API E2E tests passed (dashboard/mobile/form validation, candidate search/filters, current form references/RBAC). API and web TypeScript passed. Frontend build passed before final development-origin/test changes. Full mutation workflows and real SMTP are not yet verified; old E2E mutation fixtures still use free-text users/positions and need updating.

Remaining approved batches: KPI onboarding/Excel export; AI integration configuration and extraction (no paid calls or CV transmission yet); candidate account/portal workflow. No claim of full completion.
