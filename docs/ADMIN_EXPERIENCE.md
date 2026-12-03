# Admin inventory and order experience

## Stock

Inventory shows on-hand, reserved and available complete sets separately, including numeric availability for inactive variants. Add/Remove controls take a positive whole quantity, provide +/- steps and preview the result. The server applies the sign, checks staff access and uses adjust_inventory_once. The private receipt table makes retries with the same key and payload a no-op; a different payload with that key is rejected. Stock and its receipt/movement commit together. Existing adjust_inventory remains the stock validation/row-lock boundary. Counts shown before submission can become stale; the database always decides availability. Success requires New adjustment before another change. A transport failure retains the request key; check movement history before changing or repeating the request.

Confirmation reduces available stock by reserving it. Dispatch reduces on-hand and reserved together. Pre-dispatch cancellation releases that order's reservation once. Delivery failure never restores stock. An inspection classifies every dispatched set as sellable, damaged or missing; only sellable sets are added back. Existing inspections are shown as saved results and cannot be repeated through the UI. PostgreSQL retains the final duplicate-inspection guard.

## Orders

Confirm order is the first action. Confirmed/processing orders offer Dispatch as the primary action, with preparation/packing available separately. advance_admin_order locks the order, compares the expected status and calls the existing transition_order function for each required preparation step within one transaction. Failure rolls back the whole action. A duplicate completed target does not duplicate inventory movements/events. Dispatch does not mark delivery or payment. Mark delivered is offered only after dispatch. Paid/pending orders do not offer cancellation; existing database constraints remain authoritative. Refund controls are owner-only, including delivered orders. Payment/refund actions record already completed external transactions.

Status filters and pagination are URL-addressed. Items, delivery and totals expand within each order card. Return inspection has explicit All sellable/All damaged shortcuts and a classified count. No notification is sent by these UI actions.

## Loading and feedback

Admin has its own entry fallback plus content-only workspace, catalogue editor, stock and order loading boundaries. Sidebar/topbar stay mounted during workspace navigation; the toast provider no longer keys/remounts its children on pathname. Search uses Next Form client navigation. Sidebar links use useLinkStatus for immediate pending feedback. Existing form steps keep local state and button-level pending feedback; no artificial delay or full-screen overlay is added.

FeedbackAnimation is the shared lazy-loaded lottie-web 5.13.0 light player (without expressions). Kinds: success, error, save, confirm, delivery, processing. The supplied success.json is copied unchanged; other JSON icons are project-authored shapes. Static Lucide fallbacks remain visible if loading fails or reduced motion is selected. Non-processing animations play once; processing loops only while mounted and pauses in hidden tabs. Player/fetch/listeners are disposed on unmount. Adjacent live text carries the message; animations are decorative. The former dotLottie player is replaced.

## Migration and verification gate

Apply the ordered 20261203010000_admin_order_progress.sql and 20261203020000_inventory_adjustment_retries.sql migrations to an approved development/UAT database before using new order shortcuts or stock controls. They have not been applied remotely as part of this task. No fallback splits an order shortcut into separate network writes. Missing RPCs show setup feedback.

supabase/tests/admin_order_progress.sql is rollback-only and requires the synthetic UAT catalogue plus an approved staff fixture. It covers grants, authorization, stale actions, invalid delivery jumps, reserve/dispatch, replay protection, independent payment and sellable-return replay. Run with existing SQL suites and a separate two-session last-unit confirmation test before promotion. Unit mocks do not certify PostgreSQL concurrency, RLS or hosted writes. Authenticated responsive, keyboard, reduced-motion and slow-playback acceptance must be recorded separately.

Read-only Worker smoke: start a local preview on port 8788 and run node scripts/check-admin-worker-preview.mjs. Override ADMIN_PREVIEW_URL only for another localhost port.
