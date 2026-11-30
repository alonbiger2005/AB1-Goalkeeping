# Architecture

## Overview

```
Browser ──► Next.js (Vercel)
             ├─ (site) public pages ── ISR (revalidate 300s, revalidated on admin edits)
             ├─ /book (dynamic) ───────► GET /api/availability ─► availability engine
             ├─ Server Actions ─────────► booking service ─┬─► PostgreSQL (Supabase)
             ├─ /admin (auth required)                      ├─► Google Calendar API
             ├─ /api/google/oauth/*  (OAuth start/callback)  └─► Resend (email)
             ├─ /api/google/webhook  (push notifications)
             └─ /api/cron/calendar-sync (Vercel Cron, Bearer CRON_SECRET)
```

## Source layout

| Path | Responsibility |
| --- | --- |
| `src/app/(site)/` | Public pages: home, about, career, coaching, training, book, booking status, media, contact, privacy |
| `src/app/admin/` | Login, dashboard pages and all admin Server Actions (`actions.ts`) |
| `src/app/actions/public.ts` | Public Server Actions: contact form, booking request, proposal response |
| `src/app/api/` | Availability API, Google OAuth start/callback, Google webhook, cron |
| `src/db/schema.ts` | Drizzle schema (all tables, enums) |
| `drizzle/` | SQL migrations. `0001` adds RLS, check constraints and the double-booking exclusion constraint |
| `src/lib/scheduling/availability.ts` | **Pure** time-zone-aware slot engine (unit tested, DST-safe) |
| `src/lib/bookings/service.ts` | Booking workflow: create, approve, decline, propose, reschedule, cancel, complete, payments, calendar retry |
| `src/lib/google/calendar.ts` | Google OAuth, token refresh and encryption, FreeBusy, events CRUD, watch channels, reconciliation |
| `src/lib/email/` | Resend sender (with logging and retry) and branded templates |
| `src/lib/settings.ts` | Typed JSON settings (profile, booking rules, Venmo, announcement, method, policies) |
| `src/lib/content.ts` | Public read model. Returns only published, verified or founder-provided, rights-cleared content |
| `src/lib/auth/` | Admin sessions (JWT in an HTTP-only cookie, re-validated against the DB) and bcrypt |
| `src/proxy.ts` | Optimistic redirect for `/admin/*` without a cookie. Real authorization is `requireAdmin()` in every admin page and action |
| `scripts/` | migrate, seed, create-admin, logo preparation, e2e runner |
| `tests/` | unit, integration, e2e, plus a Google/Resend mock server |
| `research/` | Research library and `claims.json` with verification status |

## Data model (main tables)

- `site_settings`: key/value JSON (profile, booking rules, Venmo, announcement, method, policies)
- `career_entries`, `coaching_entries`: portfolio, each with a `verification` status (`verified` / `founder_provided` / `pending`) and `published`. Achievements and stats carry their own status, and `pending` items never render publicly.
- `media_assets`: `rights` status. Media whose rights are `pending` never renders publicly.
- `testimonials`: shown only when `permission_confirmed` and `published`.
- `training_programs`: per-player price and player range (central, editable pricing).
- `locations`: each has an IANA `timezone` (`America/Chicago` or `America/New_York`).
- `availability_rules` (weekly, local times) and `availability_overrides` (block or extra, per date).
- `guardians`, `athletes`: minimal data, managed by a parent or guardian. There are no public athlete profiles.
- `bookings`: UTC `timestamptz` start/end plus the location `timezone`; status, payment status, calendar sync status, Google event ID. Program, price and location are snapshotted at request time.
- `booking_events` (audit log), `payment_records`, `email_log`, `inquiries`, `calendar_connections` (encrypted tokens, channel info), `admin_users`, `rate_limits`.

## Key design decisions

- **Time zones.** Instants are stored in UTC (`timestamptz`). Weekly hours and overrides are local wall-clock times interpreted in the location's zone with Luxon. Nonexistent DST times are never offered, and the Central and Eastern locations share a single schedule: a 4 PM ET booking blocks 3 PM CT.
- **Availability = rules ∩ calendar.** A slot is offered only if it is inside the coach's hours, outside blocked dates, meets the notice and advance windows and the daily maximum, and does not overlap (including the buffer) any held booking *or* any Google FreeBusy block. FreeBusy returns only busy intervals, so private event details are never read into the public response.
- **Double-booking protection.** There are three layers: (1) the slot engine; (2) a Postgres advisory lock that serializes every booking mutation, with availability re-checked inside the lock (also on approval, reschedule and proposal acceptance); (3) a database `EXCLUDE USING gist` constraint that makes overlapping confirmed or completed sessions impossible.
- **Calendar-first confirmation.** Approval creates the Google event first, using a deterministic event ID so retries are idempotent, then marks the booking confirmed. If the event can't be created the booking stays pending with a visible error and a retry button. If the database update fails after the event exists, the event is deleted. Reschedule updates the event first and changes the booking only if that succeeds.
- **External calendar changes are flagged, never silently applied.** Push notifications (`events.watch`) trigger reconciliation, and a daily cron is the fallback that also renews channels. Moved or deleted events, or new overlapping events, mark the booking `conflict` for the coach to resolve: restore the event, acknowledge, reschedule or cancel.
- **Calendar required (default).** If the calendar is disconnected, expired or failing, public slots are hidden and approval is blocked. The coach can switch to rules-only mode in Availability settings.
- **Pricing is server-side.** The client shows a live quote, but totals are always recomputed from the database program on submit and snapshotted on the booking.
- **Security.** RLS is enabled on every table with no policies, so Supabase's anon and authenticated keys can't read anything. The app connects with the owner role server-side. OAuth tokens are AES-256-GCM encrypted. Sessions are HS256 JWTs in an HTTP-only, SameSite=Lax cookie, re-checked against the DB. Login, contact, booking and availability are rate-limited in Postgres. The contact form has a honeypot. Server Actions get Next's built-in origin checks. The OAuth flow uses a `state` cookie. Webhooks are verified by channel ID plus a token hash, and cron by `Bearer CRON_SECRET`. Security headers are set in `next.config.ts`.
- **Caching.** Public pages use ISR (`revalidate = 300`), and every admin content change calls `revalidatePath` so edits appear immediately. `/book`, the booking status page, the APIs and all admin pages are dynamic. Next 16's experimental `cacheComponents` flag is intentionally off.
