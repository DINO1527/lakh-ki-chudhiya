# Purchase flow verification — 2026-12-06

Branch: `codex/purchase-flow-audit`, based on `origin/dev` `d544f2f`.

## Quick View and product details

Both use the same `VariantPicker` purchase sheet. Initial Add to bag and Buy now triggers do not require a prior size selection. Sheet confirmation requires an available size and valid complete-set quantity. Availability is fetched on opening and again before adding. Existing bag quantity counts against the allowance; cart size/quantity limits still apply. A price change requires another explicit confirmation. Failed availability checks never add an unchecked item. Buy now adds the selected sets to the existing bag and opens checkout.

Quick View requests full photos when opened, keeps initial card payloads small, and provides photo loading/error/retry feedback. The gallery has thumbnails, a photo count, previous/next buttons and touch swipe handling on the main and enlarged image. Vertical gestures and pinch zoom remain native; a completed horizontal swipe suppresses the synthetic enlargement click. Sheet animation is restricted to users without a reduced-motion preference.

## Responsive browser checks

Used the in-app browser with a temporary local `/qa-purchase` route on `localhost:3022`. The route composed the actual gallery, Quick View, picker, cart provider and shopping CSS. It clearly labelled its synthetic product and intercepted only that fixture's option requests, using existing local brand images and stock allowances of 3, 1 and 0. It never contacted hosted stock or submitted an order. The temporary route was removed and its server stopped before the final build.

Observed at 320×568, 390×844, 768×1024 and 1440×900:

- Phone, tablet and desktop sheet sizing; checked document/dialog widths showed no horizontal overflow. Short screens scroll within the sheet and keep confirmation visible.
- Initial purchase triggers open the sheet. Unselected confirmation stays disabled; unavailable sizes cannot be selected.
- Three-set option stops the plus control at three. A one-set option disables increment immediately. Manually entering four for the three-set option disables confirmation with inline feedback.
- Adding three sets updates the local bag to three. Reopening disables that size because its available allowance is already in the bag.
- Quick View initially receives one card photo, then displays three fixture photos, thumbnails and navigation. Previous/next changes the selected photo.
- Nested Buy now opens the checkout-intent sheet. Escape closes only that sheet, preserves Quick View, and restores focus to Buy now. Closing all dialogs restores body scrolling. Fixed a bubbling close event discovered during this check that previously cleared Quick View content.
- Request failure produces inline retry feedback and disabled confirmation. All sold-out options remain disabled.
- A simulated stock drop between opening and confirming leaves the bag unchanged, updates unavailable sizes and shows corrective feedback. Corrected misleading zero-capacity copy found in this scenario.
- A simulated price change updates the displayed price, leaves the bag unchanged and requires another confirmation.
- Successful Buy now adds one fixture set and reaches `/checkout`. The unconfigured checkout rejects its quote; no order/payment action was performed.
- No browser console error was present in the inspected fixture log snapshot. Local tooling separately reported Wrangler log/registry permission errors and a fixture-only lazy-LCP image warning; these are not hosted acceptance results.

## Code and database checks

- `pnpm test`: 48 files / 299 tests passed, including nine new purchase allowance and API boundary tests. These cover existing-bag subtraction, sold-out/capped allowance, malformed responses, invalid identifiers, missing configuration/function, transport failures, unpublished products and the explicit parent publication gate for photo signing. Supabase is mocked.
- `pnpm exec eslint src scripts next.config.ts eslint.config.mjs open-next.config.ts vitest.config.ts`: passed.
- Prettier check across source/public/scripts/root configs/workflows: passed.
- Final build/typecheck/diff results are recorded in `PROGRESS.md`.
- `supabase/tests/public_purchase_options.sql` contains rollback-only synthetic checks for reserved-stock subtraction, 99-set capping, inactive/draft/archive exclusion, anonymous/authenticated access, private-column grants and unchanged inventory. **Not executed**: `docker info --format '{{.ServerVersion}}'` found no running engine. No hosted database was targeted or migrated.

## Historical remaining acceptance and rollout

Apply `20261206010000_public_purchase_options.sql` to the verified UAT database through the approved migration workflow before deploying the matching UI. Check real published-product/media responses, current stock changes and authenticated account synchronization there. Missing migration fails closed with retry feedback; this UI must not be deployed ahead of its database dependency.

Touch gestures were implemented and source-reviewed, but physical-device swipes, iOS keyboard/safe-area behavior, pinch zoom and screen-reader/axe acceptance were not performed. Browser responsive checks use local fixtures, not real hosted product routes. No Worker runtime preview, hosted visual acceptance, load benchmark, concurrency/last-unit reservation test or stage exit gate is claimed. Admin timestamp and the other audited query issues are separate work and were not changed.

## Subsequent owner-authorized UAT acceptance

The earlier pending/unrun statements describe the initial local pass and are superseded for the checks actually completed by `CHAT_CHANGELOG_AND_CHECKS.md` and the latest `PROGRESS.md` entry. Both new migrations and the pending card/COD prerequisite are applied to verified UAT. Purchase and query-efficiency rollback SQL passed there. Real UAT-backed Codex Preview checks on port 3000 covered authenticated cart/Buy now, multi-photo Quick View, pointer drag and enlargement, stock caps, product no-op timestamps, private preview, customer rendering, and checkout/saved-order sizes and quantities. Fixed stretched checkout photos with explicit square heights. Physical mobile and concurrency/performance limitations remain.
