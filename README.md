# AB1 Goalkeeping

The official website and booking platform for **AB1 Goalkeeping**, the goalkeeper-coaching business of Alon Biger.

> **Train with purpose. Play with confidence.**

It is three things in one:

1. **Athlete portfolio**: biography, an interactive playing-career timeline with source-linked verified achievements, and media.
2. **Coaching portfolio**: coaching experience and the AB1 Method.
3. **Booking business**: programs and pricing, a live step-by-step booking flow checked against the coach's rules, Google Calendar and session capacity (individual sessions take the whole slot; group sessions fill up to their max), instant confirmation (or optional coach approval), email notifications and pay-after-training via Venmo / Zelle. There is no online checkout.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, design tokens in `src/app/globals.css` |
| Animation | Motion for React; CSS scroll-driven reveals |
| Database | PostgreSQL via Drizzle ORM (Supabase-compatible; RLS enabled) |
| Auth (admin) | bcrypt passwords + signed HTTP-only session cookie (jose) |
| Scheduling | Google Calendar API v3 (OAuth 2.0, FreeBusy, events, push channels) |
| Email | Resend REST API (every attempt logged in the dashboard) |
| Media storage | Supabase Storage (local `public/uploads` in development only) |
| Hosting | Vercel (cron for calendar reconciliation) |
| Tests | Vitest (unit + integration with a Google/Resend mock), Playwright + axe (e2e/a11y) |

## Quick start (local)

Prerequisites: Node 22+, PostgreSQL 15+.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Edit `.env.local` and set at least `DATABASE_URL`, `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY` and `CONTACT_EMAIL`. The variables are explained in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#environment-variables).

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
ADMIN_EMAIL=you@example.com ADMIN_NAME="Alon Biger" npm run admin:create
```

```bash
npm run dev
```

Open http://localhost:3000. The dashboard is at http://localhost:3000/admin.

Online booking stays **closed** until the coach sets a session length and weekly hours in **Admin → Availability**. By default it also needs Google Calendar connected (see [docs/GOOGLE_CALENDAR_SETUP.md](docs/GOOGLE_CALENDAR_SETUP.md)).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit + integration tests (needs a disposable Postgres DB, default `ab1_test`) |
| `npm run test:e2e` | Resets the `ab1_e2e` DB, builds, runs Playwright (public pages, a11y, full booking journey) |
| `npm run db:generate` / `db:migrate` / `db:seed` | Database |
| `npm run admin:create` | Create or reset an admin account (password hashed with bcrypt) |
| `npm run media:sync` | Add or link the curated career photos and highlight videos (`scripts/career-media-data.ts`). Idempotent |
| `python3 -I scripts/prepare-logo.py` | Regenerate brand assets from the approved logo |
| `python3 -I scripts/render-save-to-logo.py <save-clip.mov> <out_dir>` | Re-render the hero "save → logo" film and the square social cut from Alon's penalty-save clip (needs ffmpeg, Pillow, NumPy, SciPy). Copy the hero MP4 and poster into `public/media/animation/` |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Brand guidelines](docs/BRAND_GUIDELINES.md)
- [Google Calendar setup](docs/GOOGLE_CALENDAR_SETUP.md)
- [Email setup](docs/EMAIL_SETUP.md)
- [Booking workflow](docs/BOOKING_WORKFLOW.md)
- [Admin guide](docs/ADMIN_GUIDE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Research sources](docs/RESEARCH_SOURCES.md) and the research library in [`research/`](research/)
- [**Founder approval & action checklist**](docs/FOUNDER_APPROVAL_REQUIRED.md)

## Current status (honest summary)

| Area | Status |
| --- | --- |
| Public website (9 pages + booking status page) | Built. Verified in a production build; passes axe (WCAG A/AA serious/critical) and mobile overflow checks |
| Booking requests, approval, propose/reschedule/cancel, payments | Built and tested (integration + browser e2e) |
| Google Calendar integration | Implemented and tested end to end **against a protocol-faithful mock** of Google's OAuth and Calendar APIs. **Not yet connected to the real Google account.** That needs Google Cloud OAuth credentials and the founder's own authorization (see the setup doc) |
| Email notifications | Implemented and tested against a mock Resend API. **Not delivering real email yet.** That needs a Resend API key and a verified sending domain. Until then, every notification is recorded in Admin → Email log as "skipped no provider" |
| SMS | Not automated. The site provides `tel:` and `sms:` links only |
| Payments | Venmo / Zelle after training, recorded manually by the coach. No Stripe or online checkout by design |
| Deployment | Not deployed; nothing purchased. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
