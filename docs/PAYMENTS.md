# Checkout and payment operations

The 2026-12-03 owner request replaces the seller/manual payment choice with cash on delivery and hosted card payment. This is a local implementation, not live activation. No keys, charges, hosted migrations or deployments were performed. Historical manual orders remain readable; WhatsApp remains optional support.

## Settings and order flow

Owners use `/admin/settings/commerce` for COD enablement, optional COD maximum order total (LKR, including delivery after discounts), card enablement and optional WhatsApp support contact. Product COD eligibility is still managed on each product. Both methods off pauses checkout. Settings reads fail closed if migration/setup is missing; saves require owner access and reject stale edits. Secrets never go into this form.

Checkout saves a server-priced order and authorized customer/guest access before clearing submitted cart state. It does not charge or reserve. Staff confirmation reserves stock. COD customers pay on delivery; staff record actual receipt through the existing payment action. For card orders, confirmed/processing/packed orders show Continue to card payment. A valid email is required. The server verifies identity/guest access, configuration, saved order eligibility, total and pending attempts, then provides a signed form to PayHere. No PAN, CVV or expiry fields are collected by the app.

The return and cancel URL both open the authorized order page. That page reads saved status; URL parameters never claim success. Refresh payment status fetches current server data. Pending means verification is incomplete, not paid. A failed/cancelled signed notification permits another attempt after the customer checks their bank. Merely closing a browser does not prove a payment failed.

Staff see payment attempts, environment, state, saved amount and provider reference in each card order's details in `/admin/orders`. At most the 100 most recent attempts across the displayed page are loaded; older records remain in the database. A query failure is explicit. Unpaid card dispatch is blocked in SQL, and the manual Record payment action cannot mark card orders paid. Fee changes and cancellation are blocked while a card payment is pending or under review.

## Configuration when the owner is ready

Do not configure or activate now. First review/apply `20261203040000_card_cod_checkout.sql` to the explicitly approved UAT database through the existing migration workflow. The migration adds disabled card settings, removes COD's WhatsApp constraint, retires the old settings RPC, updates quote/order RPCs, and adds payment attempts/backend functions. Existing manual orders are preserved. UAT schema acceptance must precede promotion of the identical migration to live.

Use only environment-scoped Worker secrets for `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` and `SUPABASE_PAYMENT_CALLBACK_KEY`. The callback key must be the matching isolated Supabase project's backend service-role/secret credential; the public key cannot execute these RPCs. It is elevated: never expose it through `NEXT_PUBLIC_*`, browser bundles, logs, admin forms, screenshots or source. The app uses it only in server-only payment handlers. No actual values were added; `.env.example` contains blank names.

`APP_ENV=uat` must pair with `PAYHERE_MODE=sandbox`; `APP_ENV=live` must pair with `PAYHERE_MODE=live`. Other/missing environment values fail closed. `NEXT_PUBLIC_SITE_URL` must be the exact HTTPS deployment origin registered with PayHere, without a trailing path/slash. `PAYHERE_VERIFIED` defaults false and must be deliberately enabled only for an approved verification session/deployment. The boolean records an operator decision; it is not proof of successful tests. Keep card settings disabled for ordinary shoppers while obtaining sandbox evidence. Live release still requires explicit owner authorization, accepted UAT evidence and the repository's manual live deployment approval.

PayHere must reach `/api/payments/payhere/notify` publicly over HTTPS. Localhost cannot receive provider callbacks. Hosted start requests need the existing `AUTH_RATE_LIMITER` Worker binding; missing hosted rate-limit setup denies initiation. Notifications use no shopper cookie or Origin trust, verify the provider signature and return non-2xx on retryable database/transport failure. Owner method disablement does not stop signed notifications for in-flight attempts. Keep original credentials available for outstanding callbacks; this version does not support merchant-secret rotation overlap or changing merchant accounts with outstanding payments.

## Recovery and reconciliation

If a charge/start response is uncertain, keep the order and retry key, refresh the saved payment status and inspect PayHere before another payment. Never mark success from a browser redirect or a customer's screenshot. Duplicate signed callbacks are no-ops; stale failures do not reverse paid status. Changed amounts/merchant/currency/environment are rejected. Chargeback or a conflicting late success is flagged `review`, blocks fulfilment/retry and requires owner/provider reconciliation. The app deliberately has no generic “mark card paid” override.

For abandoned pending attempts older than 30 minutes, an owner may use Resolve abandoned payment only after verifying with PayHere that no charge occurred. Supply the provider check reference/reason and confirm the attestation. SQL rechecks owner, age and status, locks order/attempt and records the event. The workflow does not query PayHere automatically; do not use it when the charge is uncertain. If a late success arrives after a retry, SQL flags reconciliation rather than silently accepting two payments.

For refunds, execute the actual refund in PayHere first and retain its reference. Then use the existing owner-only full-refund record action. This does not call a refund API. Refund/chargeback reconciliation and provider portal reconciliation are operator responsibilities; there is no automatic refund, settlement polling or payment reminder service. Do not disable notification secrets while payments are in flight.

## Acceptance gates

Run rollback-only `supabase/tests/card_cod_checkout.sql` in a disposable local database or explicitly approved synthetic UAT. Verify grants/RLS separately under anon, customer A/B, staff and owner. Exercise COD without support number, mixed-product denial, total-cap boundary, both methods off, stale settings and rejected direct legacy checkout. Exercise real two-session initiation, callback/cancel/reprice races, duplicate/out-of-order notifications and last-unit reservations in PostgreSQL. Local unit mocks do not prove these transactions.

Use PayHere sandbox with synthetic accounts to verify successful, pending, failed/cancelled, duplicate and delayed notifications; wrong amount/currency/merchant/signature; signed failure then retry; return before callback; abandoned-tab recovery; session/guest expiry; chargeback/review and provider-confirmed nonpayment closure. Verify that the hosted form accepts its origin-only Referer, and raw/masked card details never enter logs or persistence. Test actual Worker Node-crypto signing/verification, public callback reachability, customer A/B isolation, service-worker exclusions, phone/desktop layout, keyboard/focus, axe and network recovery. No live money or real customer orders are permitted for testing.

Protocol source: [PayHere Checkout API](https://support.payhere.lk/api-%26-mobile-sdk/checkout-api), reviewed 2026-12-03. ADR [0010](decisions/0010-card-cod-checkout.md) records the stock, credential and provider-boundary decisions.
