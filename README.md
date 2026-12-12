# Little Proposal Studio

A multi-user platform for making a personal, interactive **temporary proposal website**. Sign up, customise a
template (words, theme, photos, music, mascot), preview it, then publish a private link that expires after
1 / 3 / 6 / 12 / 24 hours. The original proposal still lives at `/demo`.

> Every public proposal shows the permanent credit **"Designed & built by Neeraj."** It is hard-coded in the
> renderer; no editor field, API or database column can change or hide it.

## Stack (₹0 to run, see [docs/COSTS.md](docs/COSTS.md))

| Part | Service |
| --- | --- |
| Frontend (3 static HTML entries built by Vite) | Cloudflare Pages (free) |
| Auth, Postgres + RLS, private file storage, Edge Functions | Supabase (free) |
| Scheduled cleanup + keep-alive | GitHub Actions cron (free) |

Entries: `index.html` (platform SPA: landing, auth, dashboard, editor), `demo.html` (original proposal),
`p.html` (public `/p/<token>` viewer and the editor's preview iframe).

## Commands

```bash
npm install
npm run dev            # needs .env.local (copy .env.example)
npm run typecheck      # strict TypeScript
npm run build          # -> dist/
npm run verify         # sanity checks on dist/ (headers, no secrets, credit present)
npm run test:unit      # config schema + server helper tests (no services needed)
npm run test:db        # migrations + RLS tests against a throwaway Postgres (PG* env vars)
npm run test:e2e       # builds with a mocked Supabase client and drives Chromium (Pixel 7 emulation)
```

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): step by step Cloudflare Pages + Supabase setup
- [docs/COSTS.md](docs/COSTS.md): free-tier limits and what could cost money
- [docs/PHASE0_AUDIT.md](docs/PHASE0_AUDIT.md): audit of the original site
- [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md): phase-wise report, test results, known limitations

## Security model in one paragraph

The browser only holds the public anon key. Tables use Row Level Security plus column-level grants (owners cannot
read the token hash or published snapshot, nor write status/expiry). Publishing, revoking, asset registration,
account deletion and the public viewer run in Edge Functions that verify the user's JWT in code. Share tokens are
random 256-bit values; only their SHA-256 is stored. Expiry is checked against the database clock on every read,
and uploaded media is served only through a proxy that re-checks the live publication.
