# Shop experience and reviewed skills

Date: 2026-11-30. Owner requested shop/product UX and shopping flow improvements on mobile and desktop.

- Remove the shop hero in favour of a small title, horizontally scrollable collections, search, desktop filters and a native modal filter sheet on phones. Preserve URL state, browser history and server-rendered products. Add newest-first ordering with a stable ID tie-breaker and bounded numbered pagination.
- Reuse the existing gallery, size picker, published offers and cart in a native quick-view dialog. Product recommendations use published, available products, prefer the first collection, exclude the current product and stop at four. Optional recommendations fail closed without hiding the main product.
- Buy now adds the exact selected quantity to the existing bag and opens the existing checkout after cart state updates. It includes other bag items and says so. Server quote and persisted order/WhatsApp rules remain authoritative. No schema changes, new payment integration, reservation-on-add, remote writes or deployments.
- Keep motion in CSS: 150ms press feedback, 350ms dialog entry and 150ms exit, reduced-motion gate. Native dialogs provide modal focus management; data-lenis-prevent keeps dialog scrolling native. No new runtime animation package.

## Skill review

Reviewer: Codex. Project-only scope; no new MCP access or credentials. Reviewed public repository trees, main skill content, support-file names, license and selected motion reference. Installed only better-motion from jakubkrehel/skills at 672ae44ace6aaed65b86cbb1e2fd6fbea0e79578 with skills@1.7.2 and explicit Codex/copy flags; skills-lock.json records its hash. Its tree contains Markdown and agent YAML, with no scripts. MIT notice retained in THIRD_PARTY_NOTICES.md. Available to automatic skill discovery on the next turn; read directly during this task.

Inspected medusajs/medusa-agent-skills at 91734f2d0f9e6add65161885e15aefacb2252f0a. The repository metadata reports no license and the recursive tree has no LICENSE file. Its storefront skill includes useful framework-agnostic guidance, but other skills mandate Medusa-specific APIs/cloud operations that do not fit the approved monolith. Installation deferred pending an explicit upstream license. No source copied. The project stack stays Next.js/Supabase under PROJECT_SPEC.md. Other Jakub skills were not bulk-installed: install only reviewed guidance relevant to the task under docs/AGENT_SETUP.md.


## Owner editorial refinement, 2026-11-30

The initial compact catalogue was rejected as too close to a legacy e-commerce website. The supplied references now govern the shopping presentation: burgundy/white, image-first offers, rounded photography, serif typography, circular preview controls and app-style navigation. A scoped shopping stylesheet replaces the inherited cream surfaces without changing admin or homepage choreography. Native mobile quick view fills the screen; the product purchase dock has an explicit size-selection jump. The bag retains product previews while quote totals refresh, and checkout stays unavailable until a quote matches current cart state.

Product and product-offer links carry a validated catalogue/bag return URL. Only /shop and /cart paths are accepted; external/unrelated destinations fall back to /shop. This preserves catalogue search, filters and pagination for the explicit Back control. Modal Close/Escape stays native and restores trigger focus. Buy now uses a navigation transition after the cart update, avoiding persistent redirect state when returning from checkout. Inline bag quantity steps reuse the existing cart mutation and quote paths; no schema/provider changes.
