# Cost notes (target: ₹0)

Figures are limits I am aware of for the free plans; they can change, so confirm on the providers' pricing pages before relying on them.

| Service | What we use | Free-tier watch-outs |
| --- | --- | --- |
| Cloudflare Pages | Static hosting, 3 HTML entries | Unlimited static bandwidth; 500 builds/month; 25 MiB per file; 20k files. |
| Supabase | Auth, Postgres, 1 private bucket, 8 Edge Functions | Free projects are paused after a week of inactivity (the cleanup cron keeps it active); small database/storage quota; limited egress; built-in email is rate limited; only a couple of free projects per account. |
| GitHub Actions | Cron every 15 min + CI | Free minutes for public repos; scheduled workflows are disabled after 60 days of repo inactivity. |

## What protects the free tier

- Uploads: images are resized in the browser; max 5 MB/image, 8 MB/audio, 30 files and 40 MB per proposal, 30 drafts per user.
- Links live at most 24 h, then files are deleted by the cleanup job; account deletion removes everything.
- Rate limits (DB-based) on publish, upload, account deletion, abuse reports and the public viewer.
- Media is streamed through an Edge Function only while a link is live, so stored media is never public.

## What could cost money (nothing is enabled automatically)

- A custom domain (optional; `*.pages.dev` is free).
- Heavy traffic or many users pushing Supabase storage / egress past the free quota: the app would need a paid Supabase plan.
- A real email provider if the built-in auth email limits become too small.
- The curated free music library is empty; adding music means choosing properly licensed tracks yourself.
