# KPI assessment update

The department's existing final-probation evaluation now accepts an optional `kpis` array (maximum 30 rows). Each row contains task, target, weight (1?100), result, completion (0?100), and notes. Nonempty KPI arrays require weights totaling 100%; text is length-limited and numeric fields must be finite. Existing evaluations without KPI rows remain valid.

The current evaluation endpoint validates and stores KPI rows with the existing transaction, version check, department scope, completed onboarding prerequisites, probation due date, report count and audit log. No new endpoint or database migration is required. Scores/recommendation and HR decision remain separate from KPI calculations: weighted completion never automatically changes employment status.

Internal detail shows saved KPI rows and weighted completion. Authorized internal users who can view the evaluation may export a UTF-8 BOM CSV readable by Excel. This is CSV, not an XLSX workbook. Export contains evaluation information, not CV files, email, salary or response tokens; formula-like cell values are escaped. Public employee-report portal does not expose internal KPI evaluation.

Verification: 36 API unit tests, 2 frontend unit tests, API/frontend production builds passed. One Playwright UI test passed using real manager login with mocked onboarding record data; it exercises add/remove KPI rows without writing to the database. Full KPI save/decision workflow against live MySQL is not yet covered by this UI test.

## MySQL/SMTP/browser workflow verification

Updated the existing final-probation workflow test for required plan names and real KPI payloads. The test now verifies two KPI rows persist in MySQL, invalid total weights return 400 without incrementing version, stale versions return 409, new employee reports invalidate previous evaluations, department recommendations constrain HR decisions, and final decisions lock further mutations. Browser downloads the CSV and checks its BOM, KPI content, weighted completion and absence of response token. It also checks public report access and cross-department restrictions via the existing workflow.

This test uses a local fake SMTP server and test-only prerequisite offer/document/handover fixtures, not external mail or a complete recruitment-from-scratch workflow. Cleanup now removes test-only outbox/notifications/audit rows as well as records by their exact generated IDs. No existing business records are modified or reseeded.
