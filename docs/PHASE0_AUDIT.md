# Phase 0 — Repository audit and baseline

Baseline commit: `a24b794` ("Guard mascot layering without breaking mini-game").

## Architecture (as found)

| Piece | File(s) | Notes |
| --- | --- | --- |
| Page markup | `index.html` | One static HTML page: 11 `<section class="slide">` blocks, intro overlay, top bar (music), bottom nav, lightbox. Names are filled in by JS. |
| Story logic | `script.js` (classic IIFE, ~25 KB) | Navigation, dots, swipe, music menu (GitHub API playlist), compliment cards, envelope, heart game, scratch card, gallery + lightbox, notes, meter, Yes/Maybe/No answers. Reads `names.json`. |
| Styles | `style.css`, `mascot-fallback.css`, `mascot-react/mascot.css` | CSS variables already used for the palette. |
| Mascot (React) | `mascot-react/InteractiveMascot.tsx`, `main.tsx` | Framer Motion + GSAP. Already supports `variant` = classic / sweetheart / sleepyhead. Mounts into `#yamini-mascot-root`. |
| Mascot (fallback) | `mascot-fallback.js` | Pure JS/SVG copy; mounts only if the React mascot did not mount. |
| Build | `vite.config.ts`, `package.json` | Vite 6, React 18, TS 5.7. A tiny plugin copies `assets/` and `audio/` to `dist/`. |
| Deploy | `netlify.toml` | `npm run build` -> `dist`. No SPA redirects. |
| CI | `.github/workflows/build.yml` | Syntax check, type-check + build, `scripts/verify-build.mjs`, `scripts/smoke-browser.mjs`. |

## Feature inventory (all must survive)

1. Intro overlay -> story (11 slides), swipe / arrows / dots / keyboard.
2. Music menu (top right), play/pause, playlist from GitHub `audio/` folder with local fallback.
3. Compliment flip cards, envelope letter reveal, heart-catching game (10 hearts), scratch card, sticker gallery + lightbox, note envelopes, reassurance meter.
4. Proposal question with three equal answers (Yes / need time / No).
5. Animated bear mascot (React) + JS fallback; hide with x, reopen with floating heart.
6. Reduced-motion support, ARIA labels.

## Names and credit locations

* `names.json` -> `script.js` lines 29-31 (`proposalFor`, `proposedBy`, `credits`).
* DOM hooks: `.selected-name`, `.proposed-by-name`, `.credits-name`.
* Hard-coded in `index.html`: title, meta, OG text, `<p class="creator-credit">`.
* Hard-coded in `script.js`: compliments, notes, gallery list (`assets/*.jpg`), answers, meter text.

## Findings / risks carried into the migration

1. **Mascot / pointer bug appears fixed** in the baseline: wrapper `pointer-events: none`, bear `auto`, mascot z-index 20 < nav 35 < top bar 110.
2. React mascot and the fallback both write into `#yamini-mascot-root`; fallback bails out if `.ym-mascot-fixed` exists. Kept as-is.
3. Playlist comes from `api.github.com` and streams from `raw.githubusercontent.com` (rate-limited, breaks if repo goes private). Platform uses its own music source instead.
4. `index.html` hard-codes canonical / `og:url` (`ansh-yamini.onvoroa.com`) and an `i.ibb.co` OG image.
5. `audio/High-On-You.mp3` and `audio/hypnotic.mp3` are third-party songs. They stay only in the personal demo. The platform's curated library ships **empty** until properly licensed tracks are added.
6. No backend: Yes/No answers are not stored anywhere (intentional; kept).
7. `netlify.toml` is obsolete after the move to Cloudflare Pages (kept only until cut-over, documented).

## Not verifiable in this environment

`npm install` is blocked here, so `npm run build` and the existing `test:smoke` could not be executed locally during Phase 0. They run in GitHub Actions. Locally available and used instead: esbuild, zod, TypeScript compiler, Playwright + Chromium, PostgreSQL 16.

## Migration structure

```
demo.html                 existing proposal, rendered from default config (unchanged look)
p.html                    public / preview renderer (also used as editor iframe)
index.html                platform SPA (React Router)
classic/markup.ts         the ONE markup source for the classic template
script.js                 exports initClassicStory(config, resolveImage)
src/shared -> supabase/functions/_shared   config schema, constants (frontend + Edge Functions)
src/platform/*            React pages, auth, dashboard, editor
supabase/migrations       schema, RLS, rate limits, cleanup helpers
supabase/functions/*      publish, get-proposal, media, revoke, register-asset, cleanup
supabase/tests            RLS tests
```
