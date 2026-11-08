# Employee dossier integration / ownership report

The active shared copies are `api/shared` and `frontend/src/shared`.

## Version and attachment contract

- `documentWorkflowVersion: 1` remains the attachment/review protocol, preserving existing form integration.
- Missing `documentChecklistVersion` means the original four-category checklist. Its attachment indexes 0–3 and exact labels remain unchanged.
- `documentChecklistVersion: 2` means the required eight-category checklist. Its indexes are 4–11. Indexes 0–3 remain in `employeeDocuments`, with original file IDs, revisions, review metadata and labels, as read-only history. Existing file-permission queries still resolve them at the same JSON paths.
- New dossiers use v2. Sending/reissuing a document request explicitly upgrades a legacy dossier only after email succeeds, rotates its public token, records the version change in the audit log and resets active progress to the eight-category checklist. No legacy attachment is auto-certified or relabeled. Reissuing v2 preserves current attachments.
- Legacy public links continue using legacy slot indexes until HR reissues the request. Invalid indexes are checked both before upload and under the transaction lock.
- Handover now requires a v2 dossier with all eight attachments approved and the same accepted offer. Existing completed historical records are not rewritten.
- All storage is in the existing JSON `records.data`; no SQL DDL or destructive bulk data migration is needed.

## Shared form integration (completed)

`RecordForm.tsx` now filters employee dossier candidate choices to **Chuẩn bị hội nhập**, retaining the linked candidate when editing regardless of its later status. Candidate code/name are populated immediately from the selection; the API sets canonical identity again under the candidate lock on save. Birth name is an independent optional questionnaire answer and is never inherited from the candidate.

The existing generic `field.section` renderer presents four questionnaire groups from Google export lines 2094–2367: personal/contact, qualifications/certificates, family and two prior companies. Education and certificates share source section II. There is one marital-status field; the missing source questions 52–56 are not invented. All answers are optional; only the candidate link is required. Free-text fields support “Khác” without constraining answers to a literal “Other”. No sample personal data is used as defaults.

Both active shared copies (`api/shared`, `frontend/src/shared`) define the same fields and validation: existing bounded text/email/date/select validation, integer years 1900–2100, optional phone validation and no future birth date. Generic create strips read-only/server-owned input; generic edits merge writable questionnaire fields into stored data so omitted answers survive, including legacy dossiers. Attachment metadata, request tokens, accepted offer and derived progress/counts remain server controlled.

Questionnaire data stays in authenticated employeeFiles records with existing HR/admin edit and director read access. No module, permission, public questionnaire route or SQL migration is added. The existing token-based document upload flow continues to expose only its explicit document response, not questionnaire answers.

Clearing an optional numeric year sends explicit `null` through the generic form and both schemas. Edit merge removes that stored answer; omitted fields retain their previous answers. The handover panel derives the current required document-group count (eight) from shared `documentChecklist.length`.

The attachment workflow protocol remains version 1, so the shared form's existing `documentWorkflowVersion === 1` handling remains valid. New checklist indexes are deliberately not 0–7; consumers must use `employeeDocumentSlots(data)` or public `documents[].index`.
