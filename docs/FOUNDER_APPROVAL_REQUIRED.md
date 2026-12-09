# Founder action checklist

Everything below needs Alon. Each item is either an account or credential only he can create, or a fact only he can confirm. The site works without them, but some features stay off and some content stays hidden until they're done. The dashboard's **Overview → Setup checklist** tracks the technical items live.

## 1. Accounts & credentials (blocking launch)

| # | Item | Why | Where |
| --- | --- | --- | --- |
| 1 | **Domain name** (e.g. ab1goalkeeping.com) | Site address and the verified email-sending domain | [DEPLOYMENT.md](DEPLOYMENT.md#domain) |
| 2 | **Hosting** (Vercel) + **database** (Supabase) accounts | Run the site. Free tiers likely suffice; confirm current limits and pricing first | [DEPLOYMENT.md](DEPLOYMENT.md) |
| 3 | **Google Cloud OAuth client** + **connect Google Calendar** in the dashboard | Live availability and automatic calendar events. Calendar is implemented but **not yet connected** | [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md) |
| 4 | **Resend account + verified domain + API key** | Booking emails are implemented but **not yet delivered** | [EMAIL_SETUP.md](EMAIL_SETUP.md) |
| 5 | **Admin password** (`npm run admin:create`) | Dashboard access | [ADMIN_GUIDE.md](ADMIN_GUIDE.md) |
| 6 | **Venmo business profile username** (or QR code) | Shown after booking. None was invented | Admin → Profile & settings → Venmo |
| 7 | **Public contact email** (`CONTACT_EMAIL`) | Shown on the site and used for notifications. It is set via configuration, not hard-coded | Hosting env vars, and Admin → Profile |

## 2. Business decisions

- [ ] **Session length** for each session (no length was assumed). Online booking stays closed until it is set.
- [ ] **Weekly hours** for Brentwood / Nashville (Central) and Knoxville (Eastern) — paint them on the week calendars in Admin → Availability.
- [ ] **Where you are**: check the dates pre-filled from the UT Knoxville academic calendar (summer 2028 ends on an estimated date until the fall 2028 calendar is published; college preseason may start earlier than classes).
- [ ] Review the defaults: 15-min break between sessions, 24 h minimum notice, 45 days advance, max 4 sessions per day.
- [ ] **Training locations**: exact fields or parks to show publicly, or keep "confirmed on approval". Only list areas where you actually train. SEO targets Brentwood, Nashville, Franklin, Maryville and Knoxville, so remove any you don't serve.
- [ ] **AB1 Method**: approve or edit the six proposed pillars.
- [ ] **Privacy notice**: have it reviewed, then tick *reviewed*.
- [ ] **Participation waiver**: write it (ideally with a lawyer), mark it reviewed, then enable it. Until then, bookings don't ask for a waiver.
- [ ] Cancellation and weather policy, if you want one shown (none was invented).
- [ ] **"AB1" brand-conflict risk**: "AB1" is already used for goalkeeper gloves (Asmir Begovic's AB1 brand; Reusch "Attrakt AB1"). Run a USPTO trademark search (classes 25, 28, 41) and consider legal advice before AB1 apparel or gloves.

## 3. Photography & media

- [ ] A **professional portrait** and a **hero action photo** you own. The site currently uses the approved logo artwork in their place.
- [x] **Six YouTube highlight videos** (your own @alonbiger2005 uploads) are now published and attached to their career sections (Israel, Tennessee Soccer Club, Ravenwood, Maryville, Dream FC; UAB camp on the Media page). If any clip contains third-party broadcast footage you shouldn't use, hide it in Admin → Media.
- [x] **"2022 club season highlights"** is filed under Israel: the video cover shows the Israeli club kit (Delek sponsor).
- [x] **Photos from your own Instagram (@alon_biger)** are published in the career sections: Ravenwood (in goal, 2024), Maryville (media day, CCS trophy and celebration, team photo, signing day) and the 2026 tour (Venice, coast). The signing-day photo shows family members, so hide it if they'd prefer.
- [x] **Third-party photos published at your request**: six Williamson Herald photos (Ravenwood) and three Dream FC images (homepage keeper photo, "Welcome Alon Biger" graphic, 2025 team poster). Each is credited and linked to its source and marked "Third-party photo — published at my request" in Admin → Media. The copyright still belongs to the newspaper or team. Asking the Herald's sports desk for written permission, or buying a print/licence, is recommended, and they can be hidden instantly if anyone objects.
- [x] Dream FC homepage photo (keeper in white, headband) confirmed as Alon.
- [ ] Maryville Men's Soccer "Committed" graphic is still **hidden**. Publish it in Admin → Media if you'd like it shown.
- [ ] Maryville College Athletics photos: ask the sports information office for written permission, or skip them.
- [ ] Williamson Herald photos (Camden Hall): license them, or skip them.
- [ ] Training and camp photos: signed parent/guardian releases for every minor shown.
- [ ] Team logos (Maryville, Ravenwood, TSC, Dream FC): only with permission. None are used now.
- [ ] A **professionally vectorized SVG** of the logo, or the original design file, for print and apparel. An automatic trace wasn't faithful enough, so high-resolution transparent PNG/WebP files are provided instead. The source raster is 1313×1198. Large-format printing needs a vector or higher-resolution original.

## 4. Biography & career facts

**Published now** (verified on official sources, with links):

- 2024 TSSAA Class AAA state runner-up
- 2024 state final: 110 minutes, 7 saves, no goals conceded in open play
- Semifinal clean sheet and quarterfinal win
- Three penalty saves in the District 10-AAA final, and Williamson Herald Athlete of the Week
- 2023 TSSA State Cup All-Tournament Team (19U Div. 2)
- Maryville College No. 1 GK on the 2024–2026 rosters: 8 appearances, 4 starts, 14 saves
- First-start seven saves
- 2025 CCS champion squad
- Born in Kfar Saba

**Published as founder-provided** (from your brief, no badge shown). Untick or edit any you want changed:

- Youth goalkeeper with SC Kadima Zoran
- Ravenwood team captain
- TSC U19 team captain
- Dream FC (NISA Nation) 2025
- All three coaching roles (AB1 Goalkeeping, Maryville College camps, Centennial HS camp with Coach Tico)
- Engineering major (in the bio)

**Hidden until you confirm** (stored as *pending*):

- [ ] **106 saves / 12 shutouts** as a senior. Sources disagree (Maryville bio says 12; NCSA says 11; MaxPreps results show about 7 team clean sheets). Which is right, and what's the source?
- [ ] All-State, All-Region, "Team of the Year", "District Team of the Season", club "GK of the year". Who awarded them? Any link or certificate? None were found publicly.
- [x] **2026 Italy & France tour**: removed from the site at your request (kept unpublished in Admin → Career).
- [ ] Dream FC playing record (appearances, clean sheets), and any UPSL play with Nashville Dream FC.
- [ ] Coaching dates, the camps' names and years, Coach Tico's full name and permission to name him, and any certifications (none are claimed).

**Never published without explicit approval:** family members' names and details from the Maryville bio, birth year, weight, full middle name.

The full claim-by-claim list is in [`research/founder-approval-needed.md`](../research/founder-approval-needed.md) and [`research/claims.json`](../research/claims.json).

## 5. Before going live

- [ ] Run through the real Google Calendar verification checklist in [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md#verify-with-a-real-test-recommended-before-launch).
- [ ] Send a test booking and a test contact message, and confirm the emails arrive.
- [ ] Approve deploying to production and connecting the domain. Nothing has been deployed or purchased.
