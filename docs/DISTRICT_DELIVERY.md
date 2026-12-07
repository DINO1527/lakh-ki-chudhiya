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
