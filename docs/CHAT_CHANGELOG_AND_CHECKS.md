# Purchase flow, query fixes and acceptance — 2026-12-06

Branch: `codex/purchase-flow-audit`, based on current `origin/dev` (`d544f2f`). No production deployment or integration-branch merge is part of this work.

## Before and after

| Area | Before / cause | Result |
| --- | --- | --- |
| Shop entry points | Plus opens Quick View; ordinary product click opens product details. Purchase controls required a size first, which looked like broken buttons. | Both entry points use the shared bottom sheet after Add to bag or Buy now. The sheet explains size, complete-set quantity and availability. Buy now adds to the existing bag and opens checkout for the whole bag. |
| Stock and quantity | Selection feedback was easy to miss. | Available sizes, +/- controls and typed-quantity validation share the same allowance, including sets already in the bag. Sold-out choices cannot be added. Availability is checked on opening and immediately before adding; price changes require another confirmation. Server checkout remains authoritative; adding does not reserve stock. |
| Product photos | Quick View received only its card cover. | Quick View lazily requests published gallery photos, with loading/retry feedback. Both galleries offer thumbnails, count, next/previous, horizontal pointer swipe/drag and enlargement. Vertical scrolling stays available. |
| Checkout summary images | HTML image height remained 160px after CSS narrowed width to 46px on phones, creating tall strips. | Explicit matching width/height produces square 46px mobile and 56px larger-screen thumbnails with cover cropping. Product title, chosen size, quantity and prices remain visible. |
| Product timestamps | Every details save invoked a reorder; SQL updated every row even when its computed position was unchanged. The update trigger advanced all timestamps. | Atomic details/save RPC skips unchanged fields and unnecessary reorders; reorder writes only changed positions. Ordinary details saves avoid the catalogue reorder lock. Failed moves roll back details. List dates now include seconds in Asia/Colombo. |
| Account cart | Every sync deleted and reinserted all account lines. | Per-account transactional differential replacement preserves unchanged rows; debounced serialized client saves skip acknowledged snapshots and coalesce changes. Failed/unknown outcomes remain retryable. This is not cross-device conflict resolution. |
| Editor/private preview | One Storage signing request per image. | Unique private paths are signed in one batch with path-based result mapping and partial/error feedback. |
| Admin product list | Signed all photos while displaying one cover. | Chooses one cover before signing; retains readiness metadata, reads independent metadata/variants in parallel. |
| Related/cart previews | Broad catalogue enrichment fetched unneeded filters, collections, offers and reviews. | Bounded related IDs and narrow cart DTOs; one published cover metadata row per product. Full galleries retain all photos. |
| Customer counts | Grouped only the latest 500 orders. | Guarded SQL counts every account-linked order and returns 30 customers per page, with deterministic latest contact and complete totals. |
| Review ratings | Transferred raw rows with a 5,000-row cap. | Batch SQL aggregates all approved ratings, respects published parents/review settings, and reports failures instead of false zero ratings. |
| Staff authorization | Repeated session/membership reads during a render. | React request-scoped reuse, with allowed roles checked independently on every call. No global identity cache. |

The original cause/evidence audit is in `PURCHASE_FLOW_QUERY_AUDIT.md`; implementation details are in `QUERY_EFFICIENCY.md`. The audit also noted other intentionally bounded reports and individual unchanged form saves. This work fixes the requested seven areas and the cross-product timestamp cause; it does not claim a performance benchmark or elimination of every possible query optimization.

## UAT database checks

Used the supplied ignored local environment and verified project **lakh-ki-chudhiya-uat** (`xkubxzzbnbggpdpobcil`). The separate live project was not targeted. Supabase CLI calls the primary database branch “production” even inside this named UAT project; target verification used its project name, reference and matching local Supabase URL.

Reviewed dry run, then applied with pinned `pnpm dlx supabase@3.2.0 db push --remote=xkubxzzbnbggpdpobcil --yes` under the owner's explicit migration instruction:

- Existing pending `20261203040000_card_cod_checkout.sql` prerequisite.
- `20261206010000_public_purchase_options.sql`.
- `20261206020000_query_efficiency.sql`.

The first query-efficiency attempt failed on a malformed SQL slug regex quote. That transaction rolled back; corrected the unapplied migration and retried successfully. Final `migration list --remote=xkubxzzbnbggpdpobcil` confirms matching local/remote history through `20261206020000`. No Docker was used.

Rollback-only SQL passed on UAT using `db query --remote=xkubxzzbnbggpdpobcil --file <file> --yes`:

- `supabase/tests/public_purchase_options.sql`: visibility, reserved-stock subtraction, sold-out/inactive choices, 99-set cap, permissions and unchanged inventory.
- `supabase/tests/query_efficiency_uat.sql`: unchanged cart/product tuple and timestamp preservation, account isolation, changed/deleted quantities, actual reorder, atomic failed move, 6,001 approved ratings, pending exclusion, 6,032 synthetic orders across 32 customers, pagination, permissions, covers and related selection. Existing product/cart snapshots must match before rollback.
- `supabase/tests/card_cod_checkout.sql` and `supabase/tests/product_reviews.sql`: database guard/permission regressions.

The empty-database-only `query_efficiency.sql` was **not** run on UAT. The hosted-safe companion above appends isolated fixtures and rolls everything back. Follow-up counts returned to 12 products, 7 orders and 1 active staff member, with zero rollback fixture products. Browser no-op editor save separately preserved all 12 original product tuples, timestamps and positions. No order/payment was submitted.

## Preview acceptance

Used Codex Preview on `http://localhost:3000`, backed by real UAT data. Stopped the other project preview on port 3001; left unrelated system services alone. Credentials and local QA snapshots remain ignored.

The actual Worker smoke found an anonymous-only regression missed by the signed-in browser: the narrowed asset loader filtered private `is_active`, which anon cannot query. Removed that redundant filter; public RLS already restricts active variants. The loader test now rejects that filter, and no column grants were widened. Also updated the stale Shop heading assertion in the existing smoke script. See final Worker retest results in `PROGRESS.md`; the initial smoke failure is not counted as a pass.

- Real Quick View loaded both Aesthetic bangles photos and changed selection through next/previous. Native horizontal drag on product details changed photo 1 to 2 without opening zoom; an ordinary click then opened enlargement.
- Real purchase sheet enforced stock limits, disabled increment at the limit, rejected a typed over-limit quantity, and subtracted an existing bag quantity. Escape from the nested sheet retained Quick View and restored its trigger.
- Buy now with size 45A / quantity 2 reached checkout with the original size 2-4 / quantity 1 line too. Both images loaded; subtotal LKR 11,500, delivery LKR 500, total LKR 12,000. Test additions were removed; original single-line account bag restored and saved.
- Fixed thumbnail regression found during this check. Inspected 46×46px mobile and 56×56px larger-screen images with no document overflow at actual viewport widths 360, 390, 768 and 1440. A real tablet purchase sheet at 1024px had no overflow and a 608px dialog. Earlier shared-component fixture checks also covered 320px and failure/price/stock-change recovery; see `PURCHASE_FLOW_QA.md`.
- Customer page rendered authenticated results. Private two-image product preview loaded both images. Product editor Next without edits preserved all product rows.
- Existing saved two-item order retained size 2-4, quantities 1 and 2, set counts and saved prices. Saved order pages use their existing numbered package markers rather than historical photo snapshots; checkout shows current product covers. No historical-media feature was added.

## How to check

1. Open `/shop`: plus opens Quick View; ordinary item click opens full details. Try a product with multiple published photos, swipe/drag and use thumbnails; tap to enlarge.
2. Press Add to bag or Buy now before choosing a size. Choose a size, change quantity with +/- and type above the displayed allowance. Confirm is available only for a valid choice. Reopen after adding and verify the allowance subtracts the bag quantity.
3. Use Buy now with another bag item present. At `/checkout`, verify both square photos, selected sizes, quantities, current prices and total. Use Edit cart to change selections. Do not submit an order just to inspect this flow.
4. In `/admin/products`, note timestamps, open one editor and press Next without changes. Reload the list: unrelated timestamps should stay unchanged. Change only that product's details; only its row should change. A real reorder legitimately changes positions/timestamps of the affected range.
5. Open editor Photos/private preview for a multi-photo product. Check loaded images and recoverable signing errors. List covers should still render and publish-readiness checks still use all metadata.
6. Open `/admin/customers` and its pagination where enough accounts exist. SQL regression fixtures above verify counts beyond the old cap without persisting thousands of test orders. Public approved review summaries use the complete aggregate.
7. For repeatable code/Worker commands and final results, see the latest `PROGRESS.md` entry. Re-run SQL only against a verified approved UAT target; never run the empty-database test against an existing store.

## Limits

No physical iOS/Android gesture, keyboard/safe-area or screen-reader/axe acceptance, provider sandbox charge, concurrent last-unit reservation, execution-plan/load benchmark or production deployment is claimed. Request-cache tests simulate request scope; hosted cross-account cache isolation was not separately exercised. Stock can change between bag selection and confirmation, so server order/inventory validation remains required. No stage or release exit gate is waived by these checks.

## Final code and runtime results

All55 unit-test files /326 tests pass. Lint, formatting, TypeScript, clean Cloudflare build and diff checks pass. Actual local workerd smoke on port3000 passes all eight checks, including anonymous Shop/product reads and ten admin/account login guards. The auth harness recognizes Next's streamed login meta redirect while still rejecting private admin markers. Rebuilt Worker browser purchase sheet loaded real availability and Quick View displayed photo2/2. Exact commands, initial failures and corrections are retained in PROGRESS.md.
