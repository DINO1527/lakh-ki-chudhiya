# ADR 0006 — Published banner replacement and retryable media cleanup

Status: Accepted for UAT
Date: 2026-11-28

## Context

The owner requested one confirmed collection/offer deletion and replacement of an already published offer banner. Database metadata and Supabase Storage cannot share a transaction. Removing metadata first without recording the file paths can strand files after a Storage failure, while deleting files first can break a record if its database mutation is rejected.

## Alternatives

- Delete files before the database mutation: rejected because an offer or collection guard could reject the mutation after its images were removed.
- Rely on a second record-delete click: rejected because the metadata may already be gone and the user should not repeat the destructive operation.
- Add a separate queue service: unnecessary infrastructure and maintenance for this single-app, free-tier-first project.

## Decision

Keep the existing admin-only, row-locked record-deletion RPCs. Add a private PostgreSQL cleanup table populated by collection/offer media deletion triggers in the same transaction. Server actions remove all returned Storage files, retry transient failures up to three times, and acknowledge cleanup only after Storage success. Failed cleanup remains visible to authorized staff for retry. A repeated record deletion finishes queued cleanup if the record is already absent.

Replacement uploads and validates the new file first. The replacement RPC locks the offer, swaps all previous banner metadata for exactly one banner, and preserves the original publication and enabled state. Existing guards are satisfied during the transaction; concurrent readers observe the committed old or new state. Old files are removed after the swap and remain queued if Storage cleanup fails. SQL never edits Supabase-managed Storage tables.

The owner explicitly approved applying `20261128020000_admin_media_replacement_cleanup.sql` to UAT. The unrelated pending staff migration was excluded. Live was not targeted.

## Consequences

The single confirmed action completes database and Storage work in the normal case. Exceptional Storage failure is recoverable rather than globally atomic: staff see a cleanup notice and retry files without deleting a record again. Cleanup paths are accessible only to active owner/staff roles; anonymous and unassigned accounts cannot read or acknowledge them. Apply the migration before deploying code that uses the cleanup table. Rollback requires first draining queued paths and restoring the earlier replacement function; do not discard queued paths.

## Evidence

Supabase CLI 3.2.0 dry run listed only the approved migration; interactive application passed. Rollback-only admin permission, CRUD, and cleanup RLS scripts passed. Codex Preview uploaded a synthetic collection image and offer banner, published/enabled the test offer, replaced its published banner, and retained its enabled state. Read-only verification found one banner row, one stored offer file and no pending cleanup after replacement. After separately approved browser deletion, one confirmation per record removed both test records; verification found zero related rows, objects and cleanup jobs. See `docs/PROGRESS.md` for commands and remaining runtime limitations.
