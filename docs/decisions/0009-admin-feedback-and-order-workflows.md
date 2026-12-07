# ADR 0009 — Admin feedback and fulfilment shortcuts

Date: 2026-12-03. Status: locally implemented; UAT acceptance pending.

The owner requested clearer inventory controls, easier order actions, independent admin loading and a shared lottie-web library. Use pinned MIT lottie-web 5.13.0 from https://github.com/airbnb/lottie-web/tree/v5.13.0 with its expression-free light player, lazy-loaded in a client effect. It replaces dotlottie-react. Reviewed upstream package metadata/license and lifecycle APIs before installation; lifecycle scripts disabled. No credentials, third-party media service, remote scripts, new MCP permissions or paid service. Shapes-only local JSON is sufficient. The supplied success asset is user-provided; other state icons are project-authored. Static Lucide fallback, live text, reduced motion, hidden-tab pause and cleanup are required.

Keep storefront loading inside its route group; admin uses its own entry fallback and nested content skeletons. Do not remount shell children to clear notifications. Form steps use pending submit feedback.

For easier dispatch, a staff-checked fixed-search-path SQL RPC locks the order and composes existing transitions in one transaction. Expected status prevents stale actions. Delivery and payment remain explicit. Stock adjustment retries use a private RLS-protected receipt table plus the existing row-locking adjustment RPC. Cancellation/returns retain existing release/inspection semantics. No new customer stock reservation at checkout.

The two new migrations are additive and require approved UAT application and SQL/concurrency acceptance before promotion. No hosted migration, stock/order write, deployment, push or release is included. See ADMIN_EXPERIENCE.md and PROGRESS.md for actual checks and gaps.
