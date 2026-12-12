# Deployment (Cloudflare Pages + Supabase, free tier)

Nothing here requires a paid plan. Do **not** upgrade anything unless you decide to; see COSTS.md.

## 1. Supabase project (free)

1. Create a project at supabase.com (free plan). Note the **Project URL** and the **anon (publishable) key**
   (Project Settings -> API). Keep the **service_role key** private; you will not need to copy it anywhere.
2. Apply the schema. Either with the CLI (`supabase link --project-ref <ref>` then `supabase db push`) or by pasting
   `supabase/migrations/20261212000001_platform_schema.sql` into the SQL editor.
3. Auth settings (Authentication -> Providers/Settings):
   - Email provider on, **"Confirm email" ON** (the repo's `config.toml` has it off only for local dev).
   - Minimum password length 10.
   - Site URL = your Cloudflare Pages URL; add it to Redirect URLs (also `/reset-password` and `/dashboard`).
   - Built-in email is rate limited on the free plan; that is fine for a small user base.
4. Storage: the migration creates the private bucket `proposal-media`. Leave it **private**.
5. Edge Functions: `supabase functions deploy publish get-proposal media register-asset revoke cleanup delete-account report-abuse --no-verify-jwt`
   (they verify the JWT themselves in code).
6. Secrets: `supabase secrets set SITE_URL=https://<your-site> CLEANUP_SECRET=<24+ random chars>` (optionally `ALLOWED_ORIGINS`, `RATE_LIMIT_SALT`).

## 2. Cloudflare Pages (free)

1. Workers & Pages -> Create -> Pages -> Connect to Git -> choose this repo, branch `main` (use `platform-saas` for a preview first).
2. Build command `npm run build`, output directory `dist`, environment variable `NODE_VERSION=22`.
3. Environment variables (production and preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (public values only).
4. Deploy. `public/_redirects` routes `/p/*` to `p.html`; unknown paths fall back to `index.html` (SPA); `/demo` serves `demo.html`.
   `_headers` (generated at build) sets CSP, no-store + noindex on `/p/*`.
5. Optional: add a custom domain in Pages (domains cost money unless you already own one; the `*.pages.dev` URL is free).

## 3. Scheduled cleanup (GitHub Actions)

Repository -> Settings -> Secrets and variables -> Actions: add `SUPABASE_URL` and `CLEANUP_SECRET` (same value as in step 1.6).
`.github/workflows/cleanup-cron.yml` then runs every 15 minutes. Expired links stop working immediately (checked at read time);
this job deletes their files and records, and keeps the Supabase project from being paused for inactivity.
GitHub disables scheduled workflows after 60 days without repository activity: push any commit (or re-enable) periodically.

## 4. First checks after deploy

- Sign up, confirm email, create a proposal, upload a photo, publish for 1 hour, open the link in a private window.
- Revoke it and confirm the link shows the expired page.
- Run the `Cleanup expired proposals` workflow manually and check it returns HTTP 200.

## Migrating the live site

The old proposal was served at `/` on `main`. After this change it lives at `/demo` and `/` is the platform. Test on the
`platform-saas` branch (Cloudflare gives it a preview URL) before merging to `main`. `netlify.toml` was moved to `docs/netlify.toml.old`.
