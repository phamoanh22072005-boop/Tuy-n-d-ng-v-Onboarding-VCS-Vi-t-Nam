# AI CV summary and professional JS evidence review

## Capabilities

Candidate detail → AI tab supports two opt-in server integrations:

- **Gemini:** extracts factual education, skills, experience, certifications and missing professional information from sanitized pasted CV text. It does not compare suitability or recommend hiring.
- **Jev / TypeSafe:** compares sanitized pasted evidence against the selected active JD/JS for the candidate's position. Selecting a JD automatically fills its canonical professional criteria; the one-click fill button can select the first available JD. Criteria are read-only in this panel and must be edited at their JS source.

Canonical criteria are populated, in fixed order, from education, specialty, experience, computer (hard skills / IT), softSkills, english (language), certifications and otherRequirements. Soft skills and certifications are now editable JS fields. Empty fields are omitted, never inferred from duties. A JS without professional criteria cannot be screened. Each populated criterion is limited to 1,000 characters. Age and gender are excluded; the provider instructions prohibit sensitive-attribute assessment. Free text is not automatically redacted: HR must check JS and evidence for inappropriate content before consenting.

Results show the saved criterion label/text, documented/conflicting/insufficient evidence, model confidence and a deterministic Vietnamese evidence-status comment. These comments are explanatory templates, **not provider-written explanations or evidence quotes**. Insufficient evidence is not failure; conflicting evidence requires clarification, not automatic rejection.

**Evidence coverage percent** = round(100 × documented criteria / all evaluated canonical criteria), with equal weights. It is not hiring probability, overall suitability, a truth guarantee, or the HR-entered fit/fitPercent. Confidence is the provider's distribution concentration, not suitability. No AI endpoint changes HR fit or candidate status. Legacy manually supplied rubrics remain supported at the same endpoint without claiming canonical coverage.

## API and configuration

Server-only environment settings:

- `TYPESAFE_ENABLED=true`, `TYPESAFE_API_KEY`, optional `TYPESAFE_MODEL=jev-latest`.
- `GEMINI_ENABLED=true`, `GEMINI_API_KEY`, optional `GEMINI_MODEL=gemini-2.5-flash`.

Both are disabled unless explicitly configured. Keys never go to the frontend. Official Jev references: https://docs.typesafe.ai/api and https://docs.typesafe.ai/primitives/choice.

`POST /candidates/:id/ai-review` accepts the legacy `{version, jdId, consent:true, evidence, requirements}` request. The new UI uses `{mode:"structured", version, jdId, jdVersion, consent:true, evidence, requirements}`. The server regenerates canonical criteria and requires an exact ordered match, rejecting modified/subset/reordered/manual rubrics and obsolete JD revisions before calling the provider. Unknown request fields are rejected. Evidence is 20–16,000 characters. HR/Admin authorization, record permissions and active-JD position checks apply.

`POST /candidates/:id/gemini-summary` accepts `{version, evidence, consent:true}`. Each endpoint has IP-based rate limiting (three requests per minute), timeout (Jev 20 seconds, Gemini 30 seconds), strict response validation, transactional saving and an audit entry. Requests are never automatically retried. Evidence text is not stored in the AI result. Submitted minimized text is sent to the selected provider; external calls may incur charges even when a concurrent edit subsequently prevents saving.

## Source freshness

Both active shared policy copies implement the same versioned canonical source fingerprint. The server calculates and stores it; clients cannot supply it. It includes candidate ID, CV file ID (`cvFile`, or its `fileId`), position, school, specialty and skills. Jev additionally includes JD ID and revision; Gemini is JD-independent. The fingerprint is a lossless canonical string, not a cryptographic hash or authentication token.

Panels compare saved fingerprints against current source values. AI writes, HR fit/notes, status and unrelated record-version increments no longer make saved results falsely stale. CV replacement or relevant professional-profile changes invalidate both; JD revision changes invalidate Jev. An unavailable/inactive JD triggers a warning. Old saved results without a fingerprint conservatively require rerunning, rather than assuming freshness from record versions. Pasted text is not hashed or retained; changing the paste alone has no durable source identity until a new request is saved.

The AI panel reloads JD/JS records when opened, when the browser regains focus or becomes visible, through the reload-and-fill button, and after rejected review requests with HTTP 400/409. Revision changes or retirement invalidate the selected consent; a retired selection is cleared. While refreshing or after a failed refresh, submission is disabled and saved-result freshness is shown as unverified. Superseded requests are aborted and ignored, and panel cleanup prevents late updates.

Optimistic candidate/JD version guards still protect writes during a paid request; they are separate from saved-result freshness. A concurrent unrelated write may still cause a 409, requiring reload and an explicit new request.

## Verification and limitations

Offline tests exercise canonical generation/binding, missing/oversize criteria, consent/revision input validation, legacy compatibility, mock Choice parsing/coverage, source invalidation and cross-provider-write stability, shared-copy parity, and existing Gemini mock transport/schema tests. The existing MySQL-backed Playwright Jev workflow remains available for development demo DB verification of permissions/privacy, malformed responses and concurrent writes.

No installed `pdf-parse`, `pdfjs-dist`, `mammoth`, `officeparser` or `textract` dependency was found. PDF/DOC/DOCX extraction, OCR and automated redaction are not implemented; HR still pastes and verifies professional text. No ad-hoc binary/XML extraction was added. No live provider accuracy or billing verification is implied. Per-user quotas, idempotency and source-linked evidence quotations remain future work. Public portals do not return internal AI results.
