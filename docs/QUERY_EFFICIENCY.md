# Query and write fixes — 2026-12-06

Implemented on `codex/purchase-flow-audit`, preserving the preceding purchase-sheet work. The initial local pass and subsequent owner-authorized UAT acceptance are recorded separately below. See `CHAT_CHANGELOG_AND_CHECKS.md` for the complete before/after and manual checks. No production deployment or order submission was performed.

## Account cart

`replace_customer_cart` retains authenticated identity and input/variant validation, serializes snapshots by customer, deletes only removed lines, and uses a conditional upsert for changed quantities. The client skips identical acknowledged snapshots and coalesces edits while a save is running. A failed response is treated as an unknown commit outcome, so a later retry/revert is sent again rather than incorrectly skipped. Account-scoped pending retry storage remains until the latest desired snapshot is acknowledged. Hydration must match the current server snapshot before sync is scheduled.

Tests cover unchanged hydration, duplicate snapshots, rapid-edit coalescing, one active request, reverts, failure retry and disposal. Local queue serialization does not implement cross-device cart revisions or guarantee response ordering after transport timeout/process termination; database writes remain atomic complete snapshots.

## Product editor and private preview

`signPrivateMedia` signs unique paths once per request and maps results by returned path, preserving row order and partial failures. No private URL reuse across requests is introduced. Both authenticated pages retain their authorization and show image-load failure feedback.

## Admin product list

Independent image metadata and variant reads run together. Publication readiness still uses image metadata; signing is restricted to the first stable cover per displayed product, at most thirty covers per page, rather than every image. Failed covers show load feedback. Tests verify cover selection, duplicate-path batching, reordered partial results, empty input and transport failure.

## Related products and cart previews

Related IDs come from a bounded existence query for four available published products, excluding the current item and honoring a published preferred collection. The fallback uses featured available products. The loader no longer executes the full Shop/filter/collection-gallery path.

Cart preview DTOs contain only ID, slug, set count, active size metadata and cover images; they do not load reviews, promotions or collection links. `get_public_product_covers` reads one deterministic published cover per requested published product. It avoids fetching all twenty photo metadata rows just to discard nineteen. Detail and Quick View galleries retain their full-photo behavior.

## Customer list

The guarded SQL aggregate counts every order for each account-linked customer and chooses the newest contact snapshot by timestamp then ID. Only thirty customer rows are returned per page; total customer count and requested-page clamping share the same SQL snapshot. Guest contacts are not converted into accounts. The existing admin pagination component supplies navigation. Permission/malformed-response errors produce the existing error state.

## Review ratings

Product review settings travel in the initial product query. Batch SQL aggregates return approved-review averages/counts without transferring raw rating rows or imposing the old 5,000-review cutoff. Published-parent and reviews-enabled filters apply inside the function even for staff callers. Aggregate failure no longer looks like a real zero-review result.

## Staff authorization

A no-argument React request cache reuses the verified session and active membership during a server render. Each `requireStaff` call separately checks its allowed roles. Tests simulate request scopes and check repeated reads, owner-only denial after staff access, missing/inactive sessions and fresh identity between scopes. These are policy tests with a cache adapter; they do not claim measured deployed request deduplication or cross-account browser acceptance.

## Product timestamps and atomic save

The new save RPC changes product fields only when their values differ, and includes a requested reorder in the same transaction. A failed move cannot leave partially saved details. Details-only saves avoid the catalogue reorder lock. The reorder function returns for an unchanged position and uses `IS DISTINCT FROM` for calculated positions, preserving unrelated timestamps and avoiding redundant row versions. Tests check use of one save RPC, omission of unchanged reorders and failed-save feedback.

## Initial local verification and rollout

Code check results and exact commands are in `PROGRESS.md`. Loader tests assert narrow query shapes and complete mocked counts above old caps; these are not database execution-plan or load benchmarks. No dependency was added.

`supabase/tests/query_efficiency.sql` is authored for an **empty disposable local database only**, rolls back all synthetic records, and explicitly refuses a nonempty catalogue/order database. It covers tuple/timestamp preservation, changed/removed cart lines and account isolation, no-op and real product moves, failed-move rollback, 6,001 approved reviews plus pending exclusion, complete counts across 6,032 orders/32 customers, customer pagination, permissions, related availability and cover/draft filtering. It was not executed because Docker's engine is unavailable; there is no claim that SQL/RLS/concurrency acceptance passed.

`20261206020000_query_efficiency.sql` and the earlier purchase-options migration remain unapplied remotely. Verify and apply reviewed pending migrations in order through the UAT workflow before deploying the matching app. Missing RPCs fail visibly rather than falling back to truncated counts or broad writes. Database execution, concurrent sessions, query plans, real authenticated cart recovery and hosted visual checks remain acceptance work. The previously recorded purchase responsive checks are unchanged; no new browser acceptance is claimed for this backend-focused change.

## Subsequent UAT acceptance

The owner subsequently authorized hosted migrations/testing without Docker. Both new migrations and the existing pending card/COD prerequisite are now applied to verified `lakh-ki-chudhiya-uat`. `query_efficiency_uat.sql` is the hosted-safe rollback test: it snapshots existing product/cart tuples, appends isolated fixtures, tests 6,032 orders / 32 customers and 6,001 approved ratings plus permissions, no-op/differential writes, atomic rollback, pagination and media/related selection, verifies existing tuples are unchanged, and rolls back. It passed on UAT. The empty-database-only test above remains unrun. The browser editor no-op save independently preserved all 12 existing product rows/timestamps; real account cart updates and private media previews also passed. Exact evidence, migration correction and remaining concurrency/load limits are in `CHAT_CHANGELOG_AND_CHECKS.md` and the latest `PROGRESS.md` entry.
