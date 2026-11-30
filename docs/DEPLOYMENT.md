# Deployment

Nothing has been deployed and no paid service has been activated. These steps need the founder's approval and accounts.

Recommended setup: **Vercel** (hosting + cron) + **Supabase** (PostgreSQL + Storage) + **Resend** (email) + a domain.

## 1. Database (Supabase)

1. Create a Supabase project. Choose the region closest to Tennessee (e.g. `us-east-1`).
2. **Project Settings → Database → Connection string**: use the **Session pooler** URI (IPv4-compatible on Vercel) and set it as `DATABASE_URL`.
3. From your computer, with `DATABASE_URL` pointing at Supabase, run the migrations:

```bash
npm run db:migrate
```

4. Seed the initial content (safe to re-run; it only fills empty tables):

```bash
npm run db:seed
```

5. Create the admin account (prompts for a password):

```bash
ADMIN_EMAIL=<your email> ADMIN_NAME="Alon Biger" npm run admin:create
```

6. **Storage**: create a **public** bucket named `media`. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API) as server-only environment variables. **Never** expose the service-role key to the browser or commit it.

Row Level Security is enabled on every table with no policies, so Supabase's public anon key can't read data. The app reads and writes only from the server.

## 2. Hosting (Vercel)

1. Import the GitHub repository in Vercel. The framework (Next.js) is auto-detected.
2. Add the environment variables below for **Production** (and Preview if wanted).
3. Deploy. `vercel.json` registers the daily calendar-sync cron. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `SITE_URL` | yes | Public URL, e.g. `https://ab1goalkeeping.com`, used for links, the OAuth redirect and the sitemap. Read at runtime |
| `NEXT_PUBLIC_SITE_URL` | yes | Same value. Inlined at build time for metadata |
| `DATABASE_URL` | yes | Postgres connection string |
| `SESSION_SECRET` | yes | ≥32 random chars. Generate with `openssl rand -base64 48` |
| `TOKEN_ENCRYPTION_KEY` | yes | 32 bytes base64. Generate with `openssl rand -base64 32`. Encrypts Google tokens. Changing it requires reconnecting Google |
| `CONTACT_EMAIL` | yes | Public contact email (also editable in the dashboard) |
| `ADMIN_NOTIFY_EMAIL` | yes | Where coach notifications go |
| `EMAIL_REPLY_TO` | recommended | Reply-To for customer emails |
| `RESEND_API_KEY`, `EMAIL_FROM` | for email | See [EMAIL_SETUP.md](EMAIL_SETUP.md) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | for calendar | See [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md) |
| `GOOGLE_REDIRECT_URI`, `GOOGLE_WEBHOOK_URL` | optional | Override the defaults derived from `SITE_URL` |
| `CRON_SECRET` | yes | Random string protecting `/api/cron/calendar-sync` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | for uploads | Without these, photo uploads are disabled in production (images can still be added by URL) |
| `DATABASE_POOL_MAX`, `DATABASE_SSL` | optional | Pool size (default 5); set `DATABASE_SSL=disable` for a local non-TLS server |

Never commit `.env.local` or real secrets. `.gitignore` excludes them, and `.env.example` documents the names only.

## Domain

1. Buy the domain from any registrar (founder decision; it costs money).
2. Vercel → Project → **Settings → Domains** → add `ab1goalkeeping.com` and `www`. Follow the DNS instructions (A/ALIAS for the apex, CNAME for `www`).
3. Set `SITE_URL` / `NEXT_PUBLIC_SITE_URL` to the final domain and redeploy.
4. Add the Resend DNS records for email on the same domain.
5. Update the Google OAuth client's authorized redirect URI to `https://<domain>/api/google/oauth/callback`, then reconnect Google Calendar from the dashboard.
6. Optional: submit `https://<domain>/sitemap.xml` in Google Search Console, and create a Google Business Profile as a **service-area business**, without a street address.

## Pre-launch checks

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run test:e2e
```

Then complete the live checks in [FOUNDER_APPROVAL_REQUIRED.md](FOUNDER_APPROVAL_REQUIRED.md#5-before-going-live).

## Updating

- Code changes: push to GitHub and Vercel redeploys.
- Schema changes: edit `src/db/schema.ts`, run `npm run db:generate`, commit the new SQL in `drizzle/`, then run `npm run db:migrate` against production before or with the deploy.
- Brand assets: replace `brand/source/ab1-logo-approved-original.webp` with a higher-resolution approved original, then run `python3 -I scripts/prepare-logo.py`.
