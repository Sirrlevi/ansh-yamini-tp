# Project report: phases, tests, limitations

Honesty note: items marked **CI-pending** could not be run in the authoring sandbox (no `npm install`, no Vite, no Deno,
no Supabase CLI, no real phone). They are written to be exercised by `.github/workflows/ci.yml` or by you. Nothing here is
claimed as tested unless it appears under "Run and passed".

## Run and passed (in the authoring sandbox)

| Suite | Result |
| --- | --- |
| Unit tests (`tests/unit`): config schema, contrast, tokens, magic-byte sniffing, asset paths, Range parsing | 17 / 17 |
| Database + RLS on real PostgreSQL 16 with an offline Supabase stub (`supabase/tests/rls.test.sql`) | 52 / 52 |
| Browser e2e of the original proposal (`tests/e2e/demo.test.mjs`, Chromium, Pixel 7 emulation, bundled with esbuild) | 29 / 29 |
| Browser e2e of the platform (`tests/e2e/platform.test.mjs`, in-memory Supabase mock, Edge Functions intercepted) | 38 / 38 |
| `tsc --strict` on config, token, media, markup, theme modules | clean |

## Verified by GitHub Actions CI (run on branch `platform-saas`, all green)

Strict `tsc` over all TSX/TS, real `vite build`, `npm run verify` (headers, no secrets, credit present), unit tests,
Chromium e2e on the real Vite build with the real React mascot (demo + platform, mocked Supabase), and DB/RLS tests on a Postgres service.

## Phases

0. **Audit** (`docs/PHASE0_AUDIT.md`). Found and fixed a real bug: undeclared `timer` in `mascot-fallback.js` threw on every scroll.
1. **Platform shell**: Vite multi-entry, own tiny router, Cloudflare `_redirects`/`_headers`, `.env.example`.
2. **Database**: tables, RLS, column grants, private bucket, publish/expiry/rate-limit functions, cleanup queue.
3. **Config-driven template**: zod strict schema, single markup renderer, theming; original proposal kept at `/demo`.
4. **Auth + dashboard**: signup/login/reset, route guard, create/duplicate/delete/preview/publish/revoke/republish, remaining-time display.
5. **Editor**: names, all section text, reorder/hide, themes + custom colours with contrast validation, fonts, backgrounds, effects, transitions, gallery (upload, order, captions, focal point, layout), per-slide images, music, mascot; autosave with Saved/Saving/Failed; unsaved-changes warning; preview iframe (remounts shortly after edits).
6. **Uploads**: browser-side image resize; direct upload to private bucket; `register-asset` re-checks real file type, size, quotas, ownership; audio requires a rights confirmation.
7. **Mascot**: skins (classic, sweetheart, heart, pink, teddy, minimal, none), left/right placement, movement level; CSS only, one mascot, no pointer-event changes. The `sleepyhead` skin is the pre-existing React-only look.
8. **Publishing**: 256-bit token (hash stored), durations 1/3/6/12/24 h default 6, snapshot, revoke, database-clock expiry, media proxy with Range, noindex + no-store, generic metadata.
9. **Security**: CSP and headers, rate limits, abuse report form, account deletion.
10. **Tests and CI**: see above; CI workflow runs typecheck, build, verify, unit, e2e, DB tests.
11. **Docs**: README, DEPLOYMENT, COSTS, this report.

## CI-pending / not verified

- Typecheck of the Edge Functions under Deno (they are outside the Node `tsc` scope).
- Edge Functions on the real Deno runtime and a full publish -> view -> expire lifecycle against a real Supabase project.
- Visual check of the mascot skins by eye (tests assert presence/placement, not looks).
- CSP behaviour in a real browser (e2e runs on `vite preview`, which does not serve `_headers`), Cloudflare `_redirects`/`_headers` behaviour, email confirmation flow.
- Real Android Chrome. Only Chromium with Pixel 7 emulation was used.

## Known limitations and decisions

- The old proposal moved from `/` to `/demo`. It keeps its two third-party songs (demo only); the curated library is **empty** on purpose (no copyrighted music shipped).
- The GitHub-API playlist loader was removed.
- Live preview restarts at the first slide when you edit (the public renderer builds once per load).
- Duplicating a proposal does not copy uploaded files.
- Share links are shown once at publish time (only the hash is stored); republish to get a new link.
- Image cropping is a focal point plus automatic resize, not a free-form crop tool.
- The in-memory Supabase mock used by e2e tests is test-only and is excluded from production builds (`verify` checks this).
