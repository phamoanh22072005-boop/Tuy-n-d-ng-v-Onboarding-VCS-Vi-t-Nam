# Recruitment workflow verification

Updated existing E2E fixtures for canonical interviewer/manager IDs, Offer department, required onboarding plan names and the manager assessment-only permission scope. Assigned interviewer uses a temporary active INTERVIEWER account with department-manager title; it is created via admin API and cleaned up afterwards, without altering existing accounts. SMTP is intercepted on localhost; no external mail is sent.

Verified interview invitations/accepted and declined responses, completion, scoped reviewer evaluation, HR summary/decision, Offer eligibility, director approval, candidate response, employee-document upload/review and equipment/account handover. Director approval alone cannot create employee/onboarding records; candidate acceptance is required. Manager cannot receive handover, HR can. Existing browser/mobile/privacy assertions in the workflow also run.

Proposal test now selects a real scoped position ID and verifies submit/revision/edit state rules and stale versions. Cleanup deletes exact test-created records, associated audit/notifications/outbox and temporary interviewer account. Existing database is not reset or reseeded.

These are existing multi-step workflow tests, not an assertion that every requirement or all older tests pass. Plan/JD/job authoring from scratch and live AI/external SMTP still require separate verification.

## Authoring chain verification

Added a real-API/MySQL authoring test: HR creates scoped positions; manager creates/submits proposal; HR approves; HR creates a plan with canonical proposal snapshot; director approves; HR links an active JD and publishes a job. Invalid draft-plan and cross-position JD/job references are rejected, and linked records cannot be deleted. Browser verifies that selecting JD populates description and benefits. Manually entered candidate linked to approved plan inherits correct position/department and is counted in exact-link recruitment progress.

Fixed a backend reference bug: candidates do not have positionId, but the shared plan-reference check required it whenever the plan had one. PositionId matching now applies to JD only; candidate identity is inherited from the approved plan. Frontend now also fills candidate position/department when selecting a plan. New test cleans only its generated fixture IDs. No existing accounts/records reset.

The existing docs' note that plan/JD/job authoring remains unverified is superseded by this targeted test, not by a claim of exhaustive coverage. Public applicant PDF upload and live AI/external SMTP remain separate verification areas.
