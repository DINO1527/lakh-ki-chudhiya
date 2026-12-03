# Third-party notices

## Google sign-in brand mark

`public/brand/google-g.png` was downloaded on 2026-12-03 from Google's official [sign-in branding assets](https://developers.google.com/static/identity/images/g-logo.png). It is used unchanged to identify Google authentication. Google marks remain Google's trademarks; usage follows the [Sign in with Google branding guidelines](https://developers.google.com/identity/branding-guidelines). This attribution does not imply a general licence to use Google's trademarks or Google verification of this app.

## Supabase Postgres Best Practices agent skill

Installed in `.agents/skills/supabase-postgres-best-practices/` from [`supabase/agent-skills` v0.1.9](https://github.com/supabase/agent-skills/releases/tag/v0.1.9), commit `544bfc5`. The skill metadata version is `1.1.1`. It is licensed under the MIT License.

MIT License

Copyright (c) 2026 Supabase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Cinematic storefront runtime

- Lenis 1.3.29: Copyright (c) 2024 darkroom.engineering; MIT license, retained in the distributed package. Source: https://github.com/darkroomengineering/lenis.
- GSAP 3.15.1: Copyright Webflow; Standard No Charge license (not MIT), retained in the distributed package: https://gsap.com/community/standard-license/. This storefront uses the permitted website/application integration. See ADR 0007.

## Jakub Krehel better-motion agent skill

Installed at project scope from jakubkrehel/skills, commit 672ae44ace6aaed65b86cbb1e2fd6fbea0e79578, using skills@1.7.2. Documentation only; no application runtime dependency.

MIT License

Copyright (c) 2026 Jakub Krehel

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Admin feedback runtime and artwork — 2026-12-03

- lottie-web 5.13.0, MIT, https://github.com/airbnb/lottie-web/tree/v5.13.0. Reviewed upstream package metadata, player load/destroy API and license; installed pinned through pnpm with lifecycle scripts disabled. No runtime service, credentials or third-party media requests. Runtime loads only when feedback needs animation.
- public/animations/feedback/success.json was supplied by the owner from Downloads/success.json. It contains local shape layers and no external assets; used as artwork, not instructions. Authorship/license provenance beyond the supplied file is not asserted.
- error, delivery, save, confirm and processing JSON shapes in that directory are original project-authored graphics.
