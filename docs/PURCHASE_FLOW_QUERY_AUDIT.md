# Purchase flow and query audit — 2026-12-06

Remediation follow-up: the seven requested query/write areas and product timestamp cause are fixed, with migrations and rollback regression checks completed on verified UAT. See `QUERY_EFFICIENCY.md` and `CHAT_CHANGELOG_AND_CHECKS.md` for implementation, actual acceptance and remaining limits. The findings below preserve the original audit baseline.

Baseline: fresh `origin/dev` at `d544f2f`, branch `codex/purchase-flow-audit`. Source inspection only. No application or SQL implementation, hosted queries, customer mutations, tests, or deployments were performed. Findings describe checked-in code; deployed schema and measured database load remain unverified.

## Admin product timestamps

Confirmed code cause: `src/features/admin/server/product-actions.ts:170` invokes `move_product_display_order` on every details save, including unchanged positions. In `supabase/migrations/20261126030000_product_display_order_and_low_stock_labels.sql:25`, the function takes a table lock and ranks all products. Its UPDATE at line 44 matches every product at line 53, without checking whether the calculated position differs. PostgreSQL executes these updates even when values are unchanged. The unconditional `set_updated_at` trigger in `20261122000000_stage2_admin_inventory.sql:93` gives every affected row the transaction timestamp. The list displays each row's actual `updated_at`; it does not substitute today's date.

Consequences: misleading timestamps, unnecessary row versions and trigger executions, and serialization of concurrent catalogue writes. This is a single broad SQL update, not necessarily one HTTP request per product. The audit trigger excludes timestamps and skips logs when no business fields changed, so it does not necessarily insert an audit record for every touched row.

Fix direction: skip unchanged moves; update only genuinely changed positions; preserve correct locking for concurrent reorders. Make details and ordering atomic: currently details can save successfully before the separate reorder RPC fails. Use a new migration rather than editing historical migrations.

## Similar write and read findings

| Area | Evidence and cause | Impact / direction |
| --- | --- | --- |
| Account cart | `cart-provider.tsx` sync effect runs after hydration and item changes; `replace_customer_cart` in `20261122120000_stage3_4_customer_orders.sql:277` deletes all current user's lines and inserts all requested lines | Unchanged lines are rewritten and timestamps reset. Diff deletes/inserts/quantity updates; skip identical payloads and serialize same-user replacements. Scope is the authenticated user, not all customers. |
| Unchanged form saves | Product, variant and collection actions issue UPDATEs without comparing old/new values; shared timestamp trigger always advances time | An unchanged save can change the selected record's timestamp. This does not explain unrelated rows changing outside the product reorder path. Add meaningful no-op handling where appropriate. |
| Product editor and private preview | Both `[id]/page.tsx` and `[id]/preview/page.tsx` map media to individual `createSignedUrl` calls | One Storage request per photo. Batch with `createSignedUrls`, preserving private authorization and error handling. |
| Admin product list | `products/page.tsx:45` reads all active photos for the page and signs every path, then retains only the first cover per product | Up to 600 requested paths for 30 covers. Retain metadata required for publication checks, select covers before signing. Independent media and variant reads are also sequential. |
| Staff page authorization | Workspace layout and pages/data loaders call uncached `requireStaff`; it calls auth and membership each time | Repeated explicit authorization work within a render. Consider request-local deduplication; never globally cache staff identity or permissions. Actual network duplication needs tracing. |
| Related products | `getRelatedPublicProducts` loads a full Shop page then slices to four | Loads filter options, collections, offers and product enrichment beyond what related cards need. Add a bounded dedicated related query. |
| Cart quote enrichment | `/api/cart/quote` runs quote RPC then `getPublicProductsByIds`, which runs general product enrichment including reviews and low-stock reads | Additional work on quantity refreshes. Use a narrow preview/selection loader, retaining authoritative quote validation. |
| Public product enrichment | `loadPublicProducts` separately re-reads products for review settings and transfers up to 5,000 raw approved ratings for application aggregation | Extra round trip and growing row transfer; fold settings into product selection and aggregate ratings in SQL. Above the cap, current summary silently becomes empty. |
| Admin customers | `customer-data.ts:14` groups only the latest 500 orders in application memory | Counts can be incomplete and older customers disappear. Use database grouping and customer pagination. |
| Dashboard | `dashboard-data.ts` runs six count requests | Consolidation opportunity, not evidence of incorrect counts or all-record writes. Measure before prioritizing. |

Collection and collection-media reorder functions in `20261128000000_admin_display_order.sql` already use `IS DISTINCT FROM` and avoid unchanged row writes. Reordering can legitimately change multiple positions. Inspected product/collection/media direct actions use record filters; inventory/order/review mutations inspected use specific identifiers. No second identical all-products timestamp rewrite was found. This source sweep is not a proof that every deployed SQL path is defect-free.

## Quick View and product details

1. Both use `VariantPicker`; its Add to bag and Buy now buttons are disabled until a size is selected. The proposed flow is enabled purchase triggers opening a bottom sheet for size and quantity, followed by an explicit confirmation for the chosen intent. Sold-out products and in-flight actions still need clear unavailable/busy states. Keep keyboard focus, dismissal and nested Quick View dialogs accessible.
2. `ProductVariant` exposes `isAvailable`, not a quantity allowance. Picker and cart edit dialog enforce the general 99-set limit, not remaining stock. The public low-stock RPC exposes exact counts only for one or two remaining sets. A narrow server availability response is needed for stock limits; do not expose private inventory columns directly. Account for quantities already in the bag, disable exhausted sizes and +/- bounds, and revalidate confirmation against current availability. Stock remains unreserved until staff confirmation, so concurrent purchases require authoritative server checks even with a UI cap.
3. Shop and latest-product loaders call `loadPublicProducts(..., 1)`. Quick View receives that one-image product object, although it already renders `ProductGallery`. Load a bounded full gallery on opening Quick View rather than increasing every card's initial signed-image payload.
4. `ProductGallery` has thumbnail selection and enlarged-view previous/next buttons, but no touch/pointer swipe handling. Add shared swipe behavior and visible photo navigation so both detail and Quick View benefit; distinguish horizontal gestures from page scrolling and photo enlargement.

## Recommended implementation order

1. Correct product reorder writes and add rollback-only SQL regression coverage: unchanged move leaves unrelated timestamps intact; genuine move changes only affected positions; concurrent moves stay consistent.
2. Correct cart diff persistence and batch/narrow image signing. Address incomplete customer counts and rating aggregation as focused follow-ups.
3. Implement the shared purchase bottom sheet, server-backed allowance checks, quantity controls, lazy Quick View gallery and shared swipe navigation.
4. Verify business rules, accessible mobile/keyboard flows, fresh/changed stock, existing bag quantities, guest/account behavior and Worker compatibility. Runtime query traces and database execution plans are required before claiming a measured load reduction.
