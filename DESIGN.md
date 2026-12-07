# Design system — Royal Indian luxury / modern editorial

## Owner purchase flow refinement — 2026-12-06

Quick View and product details keep Add to bag and Buy now available before size selection. Either opens the shared bottom sheet for size and complete-set quantity, with an explicit confirmation matching the chosen intent. This supersedes the earlier size-selection jump before enabling purchase. Use labelled native radio options, disabled unavailable sizes, minus/plus quantity controls, current availability checks, inline retry feedback, safe-area padding and a sticky sheet confirmation. Subtract quantities already in the bag from the server allowance; adding never reserves stock. Preserve Quick View and restore focus when its nested sheet closes. Buy now includes existing bag items in checkout.

Quick View fetches up to twenty published photos on opening; catalogue cards keep their single-image payload. The shared gallery supports touch swipes, thumbnails, previous/next controls, photo count and enlargement. Keep vertical scrolling, pinch zoom and keyboard access available. White surfaces and burgundy actions apply at phone, tablet and desktop sizes; entrance motion respects reduced-motion preference.

## Owner authentication direction — 2026-12-03

The shared page canvas and base surfaces are white, including bottom scroll space and mobile safe areas. Contain route margins inside the storefront shell; intentional burgundy scene/footer sections keep their own surfaces. Order details show a six-segment burgundy progress bar with the current and next stage, plus an expandable stage list. Exceptions do not imply successful delivery. Review reminders follow verified delivery and missing eligible reviews, appear in account overview/history/details, and clear after submission without waiting for moderation. Use calm inline prompts rather than interrupting dialogs or repeated toasts.

Storefront login/signup/recovery and staff login use burgundy red and white, editorial serif headings, a restrained circle motif and clear icon-led form fields. Reuse one responsive authentication shell and form: two columns on desktop, a compact brand introduction above the form on phones. Password visibility, confirmation feedback, native email/password constraints and pending submit states support the flow. Entrance movement is limited to 12px over 400–500ms and is gated by reduced-motion preference. Public registration creates customer identities only; staff access remains assigned on the backend.

The account workspace extends this direction with a compact mobile Back/title/Shop toolbar, four clear account sections, a persistent storefront bottom dock and a desktop sidebar. White cards use burgundy identity/status cues, plain labels, touch-sized controls and visible empty/error/pending states. The marketing header is hidden on small account screens and the marketing footer is omitted from the account workspace. Profile and password editors include Save/Cancel actions and preserve input during recoverable errors; field errors receive focus. Order history separates fulfilment from payment, supports URL filters/pagination and returns from order details to the selected view. The official Google mark identifies Google authentication without adding another sign-in SDK.

Proposed brand visual direction for handcrafted lac bangles. Maroon and gold accents, warm ivory, richly textured real product photography, editorial serif headings, modern readable body type. No generic gradient-heavy dashboard design on the storefront; admin is intentionally calm and functional.

| Token | Proposed value | Use |
|---|---|---|
| brand | #500D1B | Hero/primary controls |
| accent | #D4AF37 | Decorative metal-inspired accents |
| surface | #FFF5E4 | Warm storefront background |
| muted-accent | #B76E79 | Secondary decorative tones |
| ink | #160F12 | Primary text |

Use semantic CSS variables, surface/text/action/error/focus tokens, not scattered hex values. Gold on ivory may fail contrast: use a darker text token, verify WCAG 2.2 AA for actual foreground/background pairs. Choose commercially licensed or open-source serif (e.g. Cormorant Garamond) and sans (e.g. Inter), self-host/subset where appropriate. Verify assets and font licenses; no copied competitor imagery. 4/8 px spacing scale, restrained radius/shadows, content-width and consistent responsive grid.

## Layout and pages
- Home: compact brand header, collection navigation, editorial hero with optional rotating bangle, featured collections, real best sellers, craftsmanship story, actual approved reviews, support/footer.
- Catalogue: filter drawer on mobile, visible filter chips, sort, grid responsive to viewport, product photo ratios consistent, quick view using accessible dialog.
- Product: responsive gallery, optional 360/3D viewer, title, genuine rating, LKR price, swatches with accessible names, size guide, stock/quantity, cart/wishlist, care and delivery info, related items; sticky mobile CTA only if it does not obscure content.
- Checkout: calm form, itemized quote, card/COD selection, accessible validation and saved-order recovery. Unavailable methods explain their state. Place order does not claim payment; card payment opens after staff confirmation/reservation. Order details show verified payment status and explicit refresh/recovery. WhatsApp is optional support.
- Account/reviews: readable history and status, clear eligibility and errors. Admin: navigation, filters, accessible data table, product draft preview, inventory adjustments with reason, order status actions and confirmation dialogs.

## Reusable library
| Level | Components |
|---|---|
| Primitive | Button, Input, Label, Select, Dialog, Badge, Tabs, Skeleton, Toast |
| Shared | Header, Footer, MobileNavigation, PriceDisplay, EmptyState, ErrorState, Pagination |
| Product | ProductCard, ProductGallery, ProductGrid, ProductFilters, BangleSizeSelector, ColourSwatch |
| Shopping | QuantitySelector, CartItem, CartDrawer, OrderSummary |
| Reviews | StarRating, ReviewCard, ReviewForm |
| Admin | DataTable, StatusBadge, StatisticsCard, ConfirmDialog |
| Experience | Reveal, StaggerGroup, Product3DViewer, StaticMediaFallback |

## Motion / 3D
Use CSS for simple transitions, Motion for meaningful reveals. Avoid conflicting animation libraries; Lenis optional only with tested native scroll/accessibility behavior. Small durations, no scroll hijacking, respect prefers-reduced-motion and keyboard. Real product GLB from Blender or licensed asset; no fabricated exact replica. React Three Fiber/Drei client-only lazy import, poster first, defer offscreen render, cap DPR, stop render when hidden/idle, dispose resources, optional drag/rotate controls plus reset. Avoid loading all models with catalogue. Unsupported WebGL, low-power and reduced-motion fallback: image gallery or supplied 360 photos. Measure actual asset and runtime budgets on a throttled mobile connection. Aim LCP <= 2.5s, CLS <= .1, INP <= 200ms at p75 when field data exists; lab checks are proxies. Optimize pictures with responsive pre-generated sizes and alt text. No fabricated customer reviews, fake scarcity or distracting effects.

## Review checklist
Desktop/mobile screenshots, meaningful typography/spacing, consistent tokens, keyboard focus, contrast, reduced motion, 3D fallback, visual regressions, no broken assets or overflowing layouts. Verify with Playwright and visual review; an external design skill advises, but this approved brand direction and actual content take priority.

## Owner cinematic direction — 2026-11-29

The owner explicitly requested the cinematic-3d-motion skill for the homepage and modern navigation/footer: burgundy red and white, expressive 3D camera flights, scroll-controlled sections, cinematic typography/card entrances, autoplay and route curtains. The homepage/nav/footer now use white with deep burgundy and restrained rose lighting; gold stays on the illustrative bangle metal. GSAP 3.15.1/ScrollTrigger and Lenis 1.3.29 are the reviewed animation stack for this direction (ADR 0007). Desktop pins are responsive; phones retain native touch momentum with active scroll-linked 3D and swipe/autoplay rails. Reduced-motion/no-WebGL/static content paths remain required. This supersedes the earlier restrained CSS/Motion-only preference for the explicitly requested presentation scope, without waiving physical-device, accessibility or runtime release gates.


## Owner shopping direction — 2026-11-30

The owner's four attached references establish a premium mobile shopping app direction for shop, product, quick preview, bag and checkout: white surfaces, burgundy typography/actions, serif editorial titles, large real product photographs, softly sculpted image corners and compact circular controls. This supersedes the initial cream/gold shopping palette. Product photography keeps its actual colours; reference brands, cosmetics, claims, ratings and imagery are not copied.

Phones use a dedicated Back/title/bag toolbar, a floating catalogue navigation dock, native filter sheets and full-screen quick preview. Product details use an edge-to-edge gallery and rounded white information surface; the purchase dock replaces the bottom navigation and offers a size-selection jump before enabling purchase. The bag uses inline quantity steps and a docked checkout action. Desktop keeps the full site navigation and a four-column catalogue. Mobile shopping screens omit the long marketing footer; Home remains available through Back/navigation. Keep native focus, named controls, safe areas, reduced-motion alternatives and server-authoritative quotes.


## Order and review refinement — 2026-12-03

Order details use a clear status panel, saved-item cards, delivery snapshot and a separate payment/price summary. Desktop places the summary beside the details; phones stack them. Review editing belongs to order details. Each purchased item shows its saved review and moderation state, with one active editor across the order. Touch-sized star choices, a character counter, explicit moderation copy, disabled pending actions, inline failures and return-to-trigger focus replace repeated always-open forms. Package/number markers identify immutable order items without inventing product-photo snapshots.

## Admin stock and fulfilment direction — 2026-12-03

Use compact labelled icon actions and content-only loading inside the persistent admin shell. Stock uses Add/Remove, +/- steps, numeric on-hand/reserved/available quantities and a before/after preview. Orders emphasise confirmation, dispatch and explicit delivery confirmation; preparation steps can be recorded atomically by Dispatch. Payment stays separate. Return inspection shows the classified count and restores only verified sellable sets. A shared lazy-loaded Lottie library supplies success/error/save/confirm/delivery/processing feedback with static reduced-motion alternatives. Storefront loading is scoped to the storefront route group.


## Owner scrolling and footer refinement — 2026-12-03

The owner requested uninterrupted homepage scrolling and a smaller useful footer. This supersedes the earlier section-reading holds and pinned sculpture chapter: all homepage sections remain in normal flow on desktop and phones. Preserve the scroll-linked 3D sculpture, native touch momentum, reduced-motion/static paths and responsive navigation tone. Shopping headings/cards/images remain immediately visible without scroll wipes or staggered hidden content; editorial artwork uses only a small vertical parallax. Image completion must not repeatedly refresh scroll geometry.

The footer uses a compact burgundy brand/social, shopping help and contact layout, with a short policy row. Omit the oversized invitation and decorative signature. Use existing store contact details and a validated configured WhatsApp number. Instagram/Facebook account URLs are explicitly owner-requested placeholders until replaced. Back to top targets the document start above the header. Ordinary copy and buttons hide insertion carets while text entry, selection and keyboard focus remain available.

## District delivery and saved address direction — 2026-12-07

Product details and Quick View no longer show a fixed product delivery or COD price. Product editors request average packed grams per complete set. District settings use disclosure forms on /admin/delivery with explicit enablement, base LKR fee, optional COD LKR service fee and included grams. Keep disabled/unconfigured districts visible for setup; use no invented rates.

Checkout offers existing saved addresses and a new-address choice; district is separate from city/town. Optional save-to-account/default is explicit. The summary shows shipment grams, one delivery fee, COD service charge only for COD, and an above-allowance warning explaining staff confirmation. Account profile has separate personal and address forms. Failed new form saves preserve entered values. Admin Orders labels extra delivery separately from the saved base and COD charges, and accepts zero to finish weight review.

## Delivery and address UI refinement — 2026-12-07

Delivery settings use a searchable district list, availability filter, summary metrics and focused rate editor. Show delivery, optional COD fee and included grams together; the owner edits one district at a time. Preserve inputs after errors and block dismissal while saving. Customer addresses use compact cards, a default badge, focused add/edit dialogs and explicit removal confirmation. Incomplete legacy addresses show a district prompt.

Checkout uses selectable saved-address cards, grouped recipient/address fields, payment choices and a compact image/size/quantity summary. Prefill the preferred address and quote that district. An address change refreshes the total immediately; hide the previous total and block submission until the matching quote arrives. Explicitly clearing the district must never silently reuse the default. Keep pending/error/retry states visible and customer copy brief. Order receipts list base delivery, nonzero COD and nonzero extra delivery once each, without a duplicate combined delivery row. Shipment grams belong in administration.
