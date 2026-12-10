# Google Calendar + Gmail setup

**Status: implemented and tested against a mock of Google's APIs. Not yet connected to the founder's real Google account.** The steps below are the only things left, and only the founder can do them.

## What the integration does

- **Connect**: Admin → Google Calendar → *Connect Google Calendar* runs Google's OAuth consent with offline access. Tokens are encrypted (AES-256-GCM) and stored server-side. They never reach the browser.
- **Availability**: Google FreeBusy is checked for the selected calendar *and* the primary calendar. Only busy windows are read, never titles, descriptions or attendees.
- **Confirm**: approving a booking creates an event titled `AB1 Goalkeeping — <Program>` in the selected calendar, in the location's time zone, with booking details in the description.
- **Reschedule / cancel**: updates or deletes the linked event.
- **External changes**: a push-notification channel (`events.watch`) triggers reconciliation, and a daily cron re-checks everything and renews the channel. Moved or deleted events, and new overlapping events, are **flagged** on the booking for review. Nothing is overwritten automatically.
- **Emails from your Gmail**: the same connection also asks for Gmail's *send only* permission. Booking emails (to you and to parents) are then sent from your own Gmail address and appear in its Sent folder. The site cannot read your mail. If that permission isn't granted, emails fall back to Resend when it's configured.
- **Failures**: transient errors (429/5xx/network) are retried with backoff. An expired access token is refreshed automatically. A revoked grant marks the connection *needs reconnect*, hides public slots (when "Require Google Calendar" is on) and blocks approvals with a clear message.

## Scopes requested

| Scope | Why |
| --- | --- |
| `openid`, `email` | Show which Google account is connected |
| `https://www.googleapis.com/auth/calendar.events` | Create, update and delete the AB1 training events |
| `https://www.googleapis.com/auth/calendar.readonly` | FreeBusy and the list of calendars to choose from |
| `https://www.googleapis.com/auth/gmail.send` | Send booking emails from your own Gmail (send only, cannot read mail) |

## One-time setup (≈15 minutes)

1. Go to https://console.cloud.google.com/ and sign in with the account that owns the calendar. Create a project, e.g. "AB1 Goalkeeping".
2. **APIs & Services → Library**: enable **Google Calendar API** and **Gmail API**.
3. **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type: **External**. App name "AB1 Goalkeeping"; support email: your address; logo optional.
   - Add the scopes listed above.
   - While the app is in **Testing**, add your own Google address under **Test users**.
   - Important: in Testing mode Google expires refresh tokens after **7 days**, so you would have to reconnect weekly. For permanent use, click **Publish app**. Because the calendar and `gmail.send` scopes are sensitive, Google may ask for verification. A single-user app can usually still be used by clicking through the "unverified app" warning for your own account. Follow Google's prompts.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Authorized redirect URI: `https://<your-domain>/api/google/oauth/callback`. The exact value is shown in Admin → Google Calendar → *Technical details*. For local development, also add `http://localhost:3000/api/google/oauth/callback`.
5. Copy the **Client ID** and **Client secret** into the hosting environment (never commit them):

```
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
```

   Also make sure `SITE_URL` (e.g. `https://ab1goalkeeping.com`) and `TOKEN_ENCRYPTION_KEY` are set.
6. Redeploy, sign in to `/admin`, open **Google Calendar** and click **Connect Google (Calendar + Gmail)**. Approve all requested access, including *Send email on your behalf*.
7. Choose which calendar receives training sessions (e.g. a dedicated "AB1 Training" calendar). Conflicts are always checked against your primary calendar too.
8. Click **Sync now**. The page should show *connected*, your account, the selected calendar and a "Last successful sync" time. *Change notifications: Active until …* appears once the site runs on a public HTTPS URL.

## Verify with a real test (recommended before launch)

1. Put a test event, e.g. "Class 4:30–5:45 PM", on your calendar on a day you have hours.
2. Open `/book` in a private window. Those times must not be offered.
3. Request a session at another time, approve it in the dashboard, and confirm the event appears in Google Calendar with the right time zone.
4. Drag the event to another time in Google Calendar. Within a minute (or after **Sync now**) the booking shows a **calendar conflict** banner.
5. Reschedule and cancel from the dashboard and confirm Google Calendar follows.

## Push notifications and cron

- Push notifications require a public HTTPS URL. Override with `GOOGLE_WEBHOOK_URL` if needed. Channels last about 7 days, and the cron renews them within 24 hours of expiry.
- `vercel.json` schedules `/api/cron/calendar-sync` daily at 09:00 UTC, which is the limit on Vercel Hobby. On Vercel Pro you can schedule it hourly (e.g. `0 * * * *`). Set `CRON_SECRET`, which Vercel sends as `Authorization: Bearer <CRON_SECRET>`.
- Reconciliation also runs whenever the coach clicks **Sync now**.

## Disconnecting

**Disconnect** stops the push channel, revokes the refresh token with Google and deletes the stored credentials. Existing bookings keep their event IDs. Reconnecting the same account lets future updates continue.

## How it was tested

`tests/integration/booking-calendar.test.ts` (Vitest, real PostgreSQL) and `tests/e2e/site.spec.ts` (Playwright, production build) run the real integration code against `tests/mocks/google-mock.ts`, which implements Google's OAuth token endpoint, FreeBusy, events insert/get/put/delete/list, `events.watch` and `channels.stop` with the same request and response shapes, plus failure injection. Covered:

- OAuth connection (via the real `/api/google/oauth/start` → consent → `/callback` routes in the e2e test)
- tokens encrypted at rest
- reading conflicts
- availability without leaking event details
- event creation with the correct time zone and calendar
- calendar selection
- double-booking prevention (sequential and concurrent)
- approval re-check
- idempotent retry after a failed event creation (the booking is *not* confirmed until the event exists)
- transient 503 retry
- rescheduling
- cancellation
- external move and delete detection, plus restore
- expired access token refresh
- revoked authorization
- disconnected-calendar behavior
- webhook verification
- Central vs Eastern scheduling

**Not yet tested:** a live connection to Google's production servers with the founder's account. Complete the steps above, then run the verification checklist.
