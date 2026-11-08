# Sheet requirements update

Source: https://docs.google.com/spreadsheets/d/17R1TgRsxm4W8kU3HAwQ5vSV_9afxNp24qvg3uybTvHE/edit?gid=1799996540

- TASK_01: HR cannot list draft proposals, including dashboard data and history access.
- TASK_02-04: Plan owner choices use active administration-department users; salary minimum/maximum are validated; recruitment method is internal/external.
- TASK_05-07: Candidate source column; AI tab next to profile; department hidden in profile detail.
- TASK_08: Interviewer choices use active department managers / users with manager title; API derives email from selected user.
- TASK_09: All interview status tabs shown, plus confirmed-participation filter derived from accepted candidate response (excluding cancelled interviews). Confirmation does not replace the existing delivery lifecycle.
- TASK_10: Explicit reviewer-details action on each evaluation row; summaries include reviewer comments.
- TASK_11: Offer position comes from candidate; department selection; manager choices; read-only HR/reviewer comments derived again on API save.
- TASK_12-15: Existing position/JD/job CRUD moved into recruitment menu: positions, proposals, plans, JD/JS, jobs. Proposals select canonical positions by ID.
- TASK_14,16: Employee files and onboarding available to HR; managers no longer access employee files or manage onboarding/handover data.
- TASK_17: Manager permissions limited to proposals, evaluations and onboarding assessments at authentication time, including existing database roles. Reference-only form endpoint supplies minimal scoped choices without granting candidate/interview/user administration access.
- TASK_18: Save-and-send evaluation completes the scorecard and creates HR notifications/audit log in the same transaction.
- TASK_19-24: Empty in source; no implementation inferred.

## Compatibility and verification

No database reset or seed executed. Existing records remain untouched. Old plans use their single salary as both bounds when opened for editing. Old free-text owner/interviewer/manager values must be reselected from active user choices when editing; old proposals must select a position. Existing interview response workflow remains unchanged.

Automated checks: API/frontend TypeScript, unit tests, production frontend build. Browser E2E and live database/email delivery verification are not covered by those checks.
