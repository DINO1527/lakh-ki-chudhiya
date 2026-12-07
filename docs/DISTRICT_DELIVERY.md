# District delivery, shipment weights and addresses

Implemented on codex/district-delivery from origin/dev f00e0a5.

## Rules

One product weight is the average packed weight of one COMPLETE SET, in whole grams. Shipment grams = sum(set weight × ordered sets), across sizes/products. One district delivery fee applies per order, independent of item count. The previous 10-set draft is superseded by district weight limits. COD service fee is separate and charged once only for COD; configure zero if included in the courier delivery price. Store-wide COD enablement and optional total cap remain.

Each district has base delivery fee, COD fee, included weight, COD allowed and delivery enabled. All 25 districts start disabled with no guessed commercial fee or weight allowance. Configure through /admin/delivery as owner. Staff can view the dashboard. Missing product weights or district setup blocks checkout with feedback. Existing published products require a measured weight before they can be ordered; no guessed weights were backfilled.

Above the included grams the quote shows the normal fee plus a clear additional-charge warning. Order saves pending confirmation. A database guard prevents confirmation/fulfilment until staff saves an additional delivery fee (zero allowed) and a reason. Admin order dialog distinguishes extra fee from the base fee and COD fee. Paid/pending card orders cannot have charges adjusted; existing payment guards remain.

## Data and compatibility

Migrations 20261207010000, 20261207020000 and 20261207030000 were applied only to verified UAT. First apply failed on a generated dollar quote and rolled back; corrected before application. SQL execution then found ambiguous order_id in the new item-weight snapshot; subsequent checked-in migrations correct it with a distinct variable name. Apply all three in order. Live was not targeted.

New tables: delivery_districts, customer_addresses and owner-readable delivery_rate_events. Customer RLS and guarded save RPC enforce ownership, at most 10 addresses and a single default. Old default addresses are copied without guessing districts; customers must select a district before using them. Old product fee/COD columns and old default-address table remain for historical/internal compatibility; they are removed from product forms and public DTOs. Legacy checkout entry functions are revoked from shoppers so they cannot bypass district quoting.

Orders snapshot district/name, shipment grams, base fee, COD fee and weight-review flag. Items snapshot average set weight. Existing delivery_fee_minor stores the combined delivery/COD/extra charges so existing generated totals, gateway amounts, COD collection and old orders remain compatible. UI shows the component breakdown. Rate/product/address edits do not rewrite saved orders.

## Profile save fix

Confirmed through read-only UAT query: pg_catalog.trim(text) does not exist; pg_catalog.btrim(text) does. Corrected the profile RPC, verified actor identity and used an upsert for missing profiles. Personal details and saved delivery addresses now have separate controls. Profile email remains read-only. Account overview selects one default/latest saved address.

## Address flow

Account /account/profile: personal details plus saved addresses; add/edit/delete/default, district dropdown and recipient/phone. Checkout: choose saved address or Add a new address; review/edit recipient/address/district; optionally save to account and choose default. Saving returns its address ID to avoid creating another copy on retrying Save. Guest checkout can enter an address but does not save account data. PII is not written to cart storage. Each order has an independent snapshot.

## Verification and checking

Rollback-only supabase/tests/district_delivery.sql ran on UAT and passed. Covers profile save, complete-set weight sums, one base fee across products/quantities, COD charged once/card excluded, disabled district COD, missing district/weight, persisted snapshots, idempotent retry and changed-district rejection, overweight review block, staff surcharge and confirmation, customer address isolation and district write denial, anonymous quote and legacy bypass denial. Fixtures and temporary rate/settings edits roll back.

Manual: configure a UAT district with actual approved courier prices and included grams; set measured complete-set weights on products. Verify a mixed-product quote charges one base fee, totals grams and adds COD once. Change district/payment method and review the refreshed total. Above allowance, verify warning and blocked admin confirmation; save zero/actual extra fee with reason, then confirm. Save personal details and reload; add two saved addresses and choose each at checkout; edit one after order placement and verify saved order address stays unchanged. Use two accounts to confirm address privacy.

Codex Preview browser tool failed to initialise (missing kernel assets), including after reset. No new visual/browser form acceptance is claimed. Code, SQL and Worker results are recorded in PROGRESS.md. Owner must configure real rates and weights; physical-device/provider/load/concurrency acceptance remains outside this pass.

Final results:55 unit files /327 tests, lint, formatting, TypeScript and clean Cloudflare build passed. All8 actual Worker smoke checks passed, including the new admin delivery guard. Real unconfigured quote HTTP check fails closed with total=null. UAT rollback SQL passes and leaves25 districts disabled,7 original orders and no QA products. Browser visual/form acceptance remains unverified because the CUA tool cannot initialise.

## Persistent QA samples — owner requested 2026-12-07

The owner subsequently requested sample data for interactive checking. Applied manual UAT-only seed supabase/seeds/uat_district_delivery.sql. These samples remain in UAT; earlier rollback-test statements describe regression fixtures, not this explicit persistent seed. Three Storage objects copy two existing UAT Aesthetic bangles photos into QA product paths; no fabricated photo or live object was added. All products/addresses/orders are labelled QA ONLY and non-fulfillable.

- Sample X: /products/qa-only-delivery-x — LKR500 per complete set,100g, available size2-4 with50 sets and sold-out2-6. Two gallery photos.
- Sample Y: /products/qa-only-delivery-y — LKR500 per complete set,200g, size2-4 with50 sets. One cover.
- Colombo sample rate: LKR300 delivery, zero extra COD,1000g included; COD enabled.
- Gampaha sample rate: LKR350 delivery plus LKR50 COD service,750g included; COD enabled.
- Galle sample rate: LKR400 delivery,500g included; COD unavailable. Other districts remain unconfigured.
- Two fictional QA addresses added to the existing synthetic uat.admin@example.com account; existing/default addresses preserved. Choose QA ONLY — Colombo or QA ONLY — Gampaha at Checkout.
- Order LKC-261207-000024:3X+3Y,900g,LKR3300, no weight review. Order LKC-261207-000025:6Y,1200g,LKR3300 before any extra fee, review required. Both pending confirmation and no stock reservation.
- HTTP guest checkout verification also saved LKC-261207-000028:1X+1Y,300g,LKR1300. Repeating identical request returned that same order. Its summary required the legitimate guest cookie; requests without it hid order details. No payment/fulfilment performed.

Live HTTP quote checks passed normal/mixed/overweight orders, COD charged once, card excluding COD charge, unavailable COD district, sold-out/above-stock quantity, missing/unknown districts and malformed quantity. Signed QA photos loaded and both sample product routes/Shop discovery passed. UAT SQL regression was rerun successfully with the persistent samples present; temporary test records/rate edits rolled back. CUA browser tool still cannot initialise, so interactive visual/form acceptance is not claimed.

The provided root .env.local used localhost:3001; the running project's ignored .env.local and .dev.vars now use localhost:3000 with the same verified UAT URL/publishable key. System services are preserved; project preview servers were stopped and restarted only on3000.

Final follow-up checks:327 tests, lint, formatting, TypeScript/Cloudflare build, all8 Worker smoke checks and the full sample price/media matrix passed. The small Add-new-address reset and district revision fixes were included in that final build. Browser visual/form checks remain unverified because the CUA tool cannot initialise.

## UI refinement and default-address pricing — 2026-12-07

Before: district settings were 25 plain expandable form rows; address forms filled the account page; checkout used a long address dropdown and implementation descriptions. The bag did not request the preferred address's district. Order receipts showed a combined delivery amount alongside its components, making the fee look duplicated.

After: searchable/filterable district summaries and focused editors; compact address cards, default badges, add/edit dialogs and removal confirmation; saved-address choices, grouped checkout fields, payment cards, clear save/pending/error actions, controlled summary image sizing and concise customer copy. Rate editing remains owner-only and address mutations remain customer-scoped. Product weight fields use the standard administration label. The order receipt displays delivery/COD/extra once each and omits shipment grams.

The bag resolves the authenticated customer's default address (or most recently updated address when no default exists), selecting only district_code and limiting to one row. Checkout shares the same preference order and reuses the page's authenticated client/user for address loading. Explicit checkout district values, including an empty value, bypass default fallback. Every district/payment/cart change invalidates the displayed total until the matching quote returns. Aborted responses cannot restore stale totals. No schema changes or migrations are required for this UI pass.

Cross-check in the local UAT preview:

1. Open /account/profile. Add a labelled address with recipient, phone, street, city and district. Mark it default, save and reload. Check the card/default badge and saved details. Edit/cancel without saving, then test removal confirmation. Only saved changes should persist.
2. Add one QA Sample X and one QA Sample Y to the bag. With the Colombo QA address as default, /cart and /checkout should show LKR1,000 items + LKR300 delivery = LKR1,300 total.
3. At checkout select the Gampaha QA address. Recipient/address details should change and the total should refresh to LKR1,400 (1,000 items +350 delivery +50 COD). The old total must not remain actionable during refresh. Choosing Colombo again should return to1,300.
4. Choose Use a new address. The district must clear and submission must wait for an address/delivery quote. Enter Gampaha and verify1,400 again. Save new address, reload and check that only one address was created; updating that address must reuse its ID.
5. Open /admin/delivery as owner. Search/filter districts, edit a rate, cancel, then edit/save an approved test value and check the summary. Staff can view but cannot edit. Restore any test rate to its original QA value.
6. Check sold-out X size2-6 and quantity above50 cannot be purchased. Six Y sets to Colombo should show the additional-delivery warning. No payment or dispatch is needed for these checks.
7. Inspect /admin/orders for existing QA orders. Additional delivery is separate from the base/COD amount. Inspect an authorized order receipt: each charge appears once and displayed line amounts add to the total. A historical receipt retains its original address/rate snapshot.
8. Check phone320/390px, tablet and desktop layouts, keyboard focus, Escape/backdrop/cancel behavior, errors and pending Save states. Browser visual/interactive acceptance remains pending because the CUA tool cannot initialize; source/HTTP/Worker tests do not replace these checks.

## Actual UI acceptance follow-up — 2026-12-07

Codex Preview is now functional. The product-to-order path was exercised in the signed-in synthetic UAT owner session on3000. Product creation initially failed with42P17 policy recursion; migration20261207040000 fixes it using the existing private publication helper and retains the packed-set weight check. Applied to UAT and regression-tested as authenticated staff, not only privileged SQL fixtures.

Created and published /products/qa-only-ui-checkout-verification-do-not-sell through the admin UI, including details/collection/size/price/photo and inventory adjustment. It is an explicitly labelled QA fixture:500LKR,100g,3 stock sets. Existing licensed UAT photo reused. The test selector caps quantity at3.

Actual saved UI orders: LKC-261207-000029 = Sample X1 to Gampaha900LKR (500+350+50COD), after observing default Colombo800LKR and switching address. LKC-261207-000030 = new QA product1 to default Colombo800LKR. Both pending/unpaid/non-fulfillable; no payment, confirmation/reservation, dispatch or message. Receipt rows add up once each.

Also checked profile save, existing default address save, district search/editor/cancel, required-name validation/focus, burgundy CTA color, Quick View multiple photos, sold-out size disabled, quantity limits, Escape/focus restoration, mobile320px profile/gallery and desktop1440px receipt. Viewport restored. See PROGRESS.md for exact scope and omitted cases.

The original checkout failure used an old published QA product without packed-set weight. On 2026-12-07 the owner explicitly requested placeholder weights for UAT checkout testing; eight published UAT product rows now have arbitrary values. See the UAT-only seed and warning below. Those are not measurements, must be replaced before commercial use, and must never be applied to live. The UI explains item-related delivery confirmation instead of repeatedly asking for an address. Synthetic district rates also remain unapproved courier rates.

## UAT-only placeholder weights — 2026-12-07

At the owner's request, applied manually selected placeholder weights (160–335 g per complete set) to the eight published UAT products that had no weight. These values are arbitrary checkout-test data, not physical measurements. The checked-in `supabase/seeds/uat_product_weight_placeholders.sql` is guarded by the synthetic UAT owner and QA product and only updates the exact reviewed product IDs while their weight is null. Run it manually against UAT only; it is not a migration and must never be run against live. Replace each placeholder with a measured packed complete-set weight before relying on delivery totals or launch. Draft and archived products were left unchanged. No other product or order data was changed.
