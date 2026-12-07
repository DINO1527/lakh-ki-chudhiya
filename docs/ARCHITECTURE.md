# Architecture and dependency boundaries

## Query and write scope — 2026-12-06

`requireStaff` memoizes its no-argument session read with React `cache`, which is limited to the current server render request. Allowed-role checks remain outside that cache and run on every call. Actions/RPCs retain independent authorization; there is no shared identity cache or privileged client substitution.

Cart synchronization debounces and serializes desired snapshots and skips acknowledged identical content. Hydration is keyed to the current server snapshot, so a new server response cannot sync stale pre-hydration state. The database locks replacements per customer, deletes removed lines, and inserts/updates only new or changed quantities; unchanged line timestamps survive. Failed responses invalidate the client's acknowledgement because the database might already have committed. This is not a distributed cart revision/conflict-resolution protocol.

Authenticated product media signing batches unique paths for editor/preview requests and signs only selected covers in product lists. Public card/cart covers use a bounded per-product lateral read; full detail galleries still load their complete published photos. Cart previews read only public product identity/set count, active size metadata and cover photos. Related cards select four available published IDs in the preferred published collection, with a featured available fallback, and avoid Shop filters/collection gallery queries.

Approved review totals aggregate in SQL for at most fifty requested published, review-enabled products. Rating-query failure is an error rather than an invented zero count. Admin customers use a staff-guarded aggregate over all account-linked orders and paginate the latest contact snapshots in thirty-customer pages, with deterministic latest-order ties and complete counts. Existing customer-order/review indexes support these reads; no new speculative index is added without execution plans.

Product details and an optional order move save in one guarded transaction. Normal details-only saves avoid the global reorder lock; no-op details and positions do not rewrite rows. A real move retains the existing catalogue lock and writes only changed positions. Migration `20261206020000_query_efficiency.sql` is required before deploying the matching queries/actions. Apply reviewed pending migrations in order to UAT and verify their database acceptance before promotion.

## Purchase selection boundary — 2026-12-06

Quick View and canonical products compose the same purchase sheet. `/api/products/[id]/options` validates one UUID and calls `get_public_purchase_options`; its fixed-search-path SQL function returns only active variants of a published product and a purchase allowance capped at the existing 99-set cart limit. The allowance is on-hand minus reservations, without exposing private inventory columns or changing stock. The client subtracts the existing bag quantity, checks again before adding, and requires renewed confirmation after price changes. Checkout and staff reservation remain authoritative for concurrent stock changes.

The optional `images=1` response loads at most twenty published image rows behind an explicit published-parent check, including for staff sessions. It reuses bounded public signed URLs; ordinary size checks do not query media. Responses are private/no-store and service-worker API exclusions remain in force. No elevated key is used. Apply migration `20261206010000_public_purchase_options.sql` through the approved UAT workflow before deploying this UI; a missing function yields recoverable availability failure rather than an unchecked add. Raw private inventory grants remain unchanged.

Single deployable full-stack Next.js App Router, Supabase PostgreSQL/Auth/Storage, hosted on Cloudflare Workers. Product media uses a private Supabase Storage bucket. Modular monolith; feature boundaries follow products, cart, checkout, orders, inventory, customers, reviews, media and administration. No duplicate data store or separate server at launch.

Environment boundary: development and testing target the isolated UAT Supabase project; the `main` release target uses a separate live project. Both use the same ordered migrations and private `product-media` bucket configuration, with independent objects. Only synthetic fixtures belong in UAT. App and deployment connections still require environment-specific configuration. See [ENVIRONMENTS.md](ENVIRONMENTS.md) for setup and release gates. Never select the database or environment based on client-supplied values.

## Dependency model
```mermaid
flowchart TD
  UI[Pages and components] --> A[Server actions or route handlers]
  A --> S[Application use cases]
  S --> D[Domain rules and contracts]
  I[Infrastructure adapters] --> D
  S --> P[Injected or composed adapters]
  P --> DB[Supabase Postgres / Auth]
  P --> ST[Supabase Storage private bucket]
```
Domain rules have no React, Next, network or database dependency. Use pure functions for money/variants/transitions. Use cases coordinate authorization and persistence. Adapters implement narrow contracts where substitution or testing warrants them; straightforward read queries need not use elaborate generic repositories. Compose concrete dependencies at server entry points. Do not duplicate transaction-critical rules in TypeScript alone: SQL is authoritative for atomic operations.

## Boundaries
| Concern | Location | Constraint |
|---|---|---|
| Route/layout | src/app | Compose UI, metadata, server entry points; no duplicated business logic |
| Domain UI | features/*/components | Props/events; no privileged DB access |
| Common UI | components/ui, shared | Domain-neutral, accessible; no feature imports |
| Domain | features/*/domain | Invariants and pure types/functions |
| Validation | features/*/schemas | Zod parses untrusted input; never trust client totals |
| Use cases | features/*/server | server-only auth, orchestration, query/repo |
| Shared server | server | cross-feature transactions, auth, provider plumbing |
| Infra | lib/supabase | Typed clients, secrets isolated; no client imports |
| Persistence | supabase/migrations, config.toml | versioned schema, Storage policies, grants, constraints, RPC and bucket limits |

Server Components by default. Client components for cart, filters requiring interaction, forms, motion and WebGL. Read public data server-side with bounded caching; protected data never shared-cache. Server actions/handlers validate identity, authorization and input independently; auth layout not a sole control. Client state holds only UI and local cart; URLs hold filter/search state; server owns prices, inventory, orders, reviews. Generated DB types belong in types/ and should not leak raw privileged records. Use DTOs with minimal fields.

## Admin and inventory

The `/admin` route group uses Supabase SSR cookies refreshed in `src/proxy.ts`; the proxy is not the authorization boundary. Server pages and actions call `requireStaff`, and RLS checks the same active owner/staff membership through `public.has_admin_role`. Staff assignments are stored in `public.staff_members`, not editable Auth metadata. Inventory changes call the `adjust_inventory` RPC, which locks a variant row, prevents reductions below reserved stock and records an `inventory_movements` row atomically. Shopper availability is generated from active status and on-hand minus reserved quantity. Order reservation, dispatch and cancellation transitions remain Stage 4.

## Checkout flow
Client sends variant IDs/qty, card/COD selection, contact/delivery data and an idempotency key -> server authenticates or establishes guest context, validates input and computes quote -> SQL transaction persists order/items snapshot -> authorized summary -> staff confirms through atomic reservation RPC. COD is collected on delivery; card orders can then open PayHere hosted payment. The start handler verifies the caller and calls a backend-only RPC that locks the order, snapshots its total and records one pending attempt. A signed notification checks merchant/attempt/amount/currency/environment and updates payment through another backend-only RPC. Browser return/cancel links never mark payment successful. Dispatch consumes reservation and stock once and requires verified payment for cards. WhatsApp is optional support. Concurrency and duplicate calls must be tested in Postgres; source/unit checks are not that acceptance.

Signed-in customers can save one default delivery address in customer_default_addresses. RLS restricts that row to its owner, and save_customer_account_details updates the profile and default address in one transaction. Checkout reads those fields only as editable defaults; each submitted order keeps its own delivery snapshot.

## Extensibility
Use separate checkout mode and payment provider availability. No fake provider implementations. Define small future payment contracts when actual need arrives (create session, verify callback, status/refund capabilities as supported). A registry must deny unimplemented/unconfigured/unverified providers despite UI switches. Keep credentials server-side; never store raw card data. Record significant design decisions as ADRs.

## Cinematic storefront boundary

The storefront layout mounts StorefrontExperience outside its route content. It owns Lenis/GSAP ticker synchronization, a lazy persistent WebGL scene, route curtains and motion/visibility policy; admin routes do not mount this provider. Content-owned HomeMotion scopes ScrollTrigger choreography and the pure cinematic-pose projection supplies viewport-safe model framing. Shared geometry is in bangle-model.tsx; the replaced one-hero scene/layout helpers were removed. The canvas remains mounted but hidden/inactive off home. Motion does not fetch privileged data or determine commerce rules. See ADR 0007 for the owner authorization, dependencies, licensing and responsive behavior.


## Public image reuse — 2026-12-03

Homepage WebP artwork is imported statically and served unoptimized at content-hashed Next asset URLs, allowing long-lived immutable browser caching without runtime image transformations. The workshop picture selects the existing smaller mobile asset. Above-fold product images receive explicit fetch priority; other images retain lazy loading.

Public catalogue queries still run on each request. Only paths returned by those published-record queries enter a bounded 256-entry, project/path-keyed, five-minute in-memory URL cache. The original signed URLs last one hour; their exact reuse lets the browser and Storage CDN reuse downloaded images. There is no shared page, customer data, draft-media, or service-worker cache expansion. Signing failures fail closed and do not cache partial batches. Isolate reuse is opportunistic: a cold Worker signs again. Asset replacement uses existing random paths. Already issued signed URLs retain their existing one-hour access lifetime; this change does not provide immediate revocation.

References reviewed: [Supabase signed URL cache keys](https://supabase.com/docs/guides/storage/cdn/smart-cdn), [GSAP safe refresh](https://gsap.com/docs/v3/Plugins/ScrollTrigger/static.refresh%28%29/), local Next 16.4.6 image/CSS/headers guides, and [caret styling](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/caret-color).

## District delivery and address book (2026-12-07)

The owner replaced product delivery/COD settings with one order fee from delivery_districts. Products record average packed grams per complete set. quote_delivery_cart combines authoritative merchandise/offers, district base fee, optional once-per-order COD service fee and weight review flag. The quote hash includes district, method and resulting values. create_district_order retains atomic/idempotent order/items persistence, locks product/rate/settings rows and snapshots rates/weights/address. Older shopper checkout entry points are revoked. Existing generated total uses combined delivery/COD/extra charges for compatibility with payment guards and historical orders; UI exposes components.

Account and Checkout share customer_addresses, with customer RLS, guarded bounded saves and a single default index. Orders retain independent addresses. Existing default addresses are copied with an unknown district rather than guessed. Personal profile save fixes the invalid pg_catalog.trim call. /admin/delivery shows setup readiness and owner rate controls. An overweight order cannot advance until staff records a surcharge/zero and reason in Orders. Rate changes have an owner-readable history. Full rules/setup/acceptance: DISTRICT_DELIVERY.md.
