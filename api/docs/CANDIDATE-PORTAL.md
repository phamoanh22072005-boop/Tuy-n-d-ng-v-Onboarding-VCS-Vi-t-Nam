# Candidate portal ? private-link first release

HR/admin can explicitly send a 7-day portal invitation from candidate detail. It uses SMTP and a 256-bit random bearer token; only its SHA-256 hash is stored. A new successfully sent invitation replaces the old token. Candidate edits preserve token metadata; internal projected responses hide it. The portal takes token from the fragment, clears it from the URL, and sends it in a POST body. No token is stored in browser localStorage.

Public API rate limits and checks expiration, then whitelists candidate identity/status, linked interview schedule/response, already-sent offer status/start date, and onboarding progress. No other candidate data, internal scores/comments, AI, salary, file IDs or response links are returned. Existing single-purpose links are still required to respond or upload files. Invitation does not return its private URL to HR frontend.

This is a bearer-link read-only portal, not account/password login or email OTP. Users must reopen the email link after refresh; anyone holding the link may view its data until expiry. No self-edit, cross-application dashboard, notification center or document submission within this portal yet. No claim that full candidate-account requirements are complete.

SMTP occurs while the record is locked, like existing mail workflows; SMTP/DB cannot be exactly-once. If mail sends and database commit fails, link may be invalid and mail reconciliation is needed. No real SMTP mail was sent during development. No database reset/seed/migration.

Tests cover projection/privacy and mocked browser token handling. Real invitation delivery, expiration and revocation need integration tests with a local SMTP fixture before production.

## Follow-up integration verification

Live MySQL and local test SMTP workflow now verifies actual invitation email token, hashed storage, HR/manager restrictions, version conflicts without duplicate mail, token replacement, invalid/past expiration, explicit HR revocation and audit. SMTP-disabled invitation preserves the prior valid link. Test-only candidate/outbox/audit/notification rows are cleaned by exact IDs; existing data is not reset. Real external SMTP remains unverified.

Added explicit HR revocation button/API (version check + confirmation), IP invitation limit of five requests per minute, and rejection of malformed expiration timestamps. Unsent interview drafts are no longer exposed. Two targeted portal E2E tests pass, including real integration and mocked browser projection/token removal. Password/account login is still not implemented.
