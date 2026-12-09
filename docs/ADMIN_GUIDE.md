# Admin guide (for Alon)

Sign in at **/admin** with the email and password created by `npm run admin:create`. Sessions last 7 days. Five failed sign-ins lock that email for 15 minutes. The dashboard works on a phone.

## First-time setup checklist

The **Overview** page shows a live setup checklist. In order:

1. **Profile & settings**: confirm your public email, phone, Instagram and bio. Add your Venmo **business** username when it's ready.
2. **Google Calendar**: connect (see [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md)) and choose the calendar for training sessions.
3. **Availability**: set the **session length** (booking stays closed until you do), break between sessions, minimum notice, how far ahead families can book, and max sessions per day. Then paint your **weekly hours** for each location on its 24-hour week calendar (press and drag; drag over painted time to erase), and press **Save weekly hours**.
4. **Pricing**: check the three programs.
5. **Media**: upload photos you own, and mark the rights for each item.
6. **AB1 Method**: edit the six pillars and tick *I approve this as my coaching philosophy*. Until then the site labels it a proposed framework.
7. **Policies**: have the privacy notice reviewed and tick *reviewed*.

## Daily use

### Bookings

- **Requests** tab: new requests (`pending`) and proposals waiting on parents.
- Open a booking to see the session, the parent's contact (tap to call, text or email), goalkeeper info, customer history, emails sent and an activity log.
- **Approve & add to calendar**: availability is re-checked first. If your calendar shows a conflict, approval is refused with the reason. You can still use **Approve with override** if you're sure, but it will never let two sessions overlap.
- **Propose different time**: enter the time in the location's local time. The parent gets an email with Accept/Decline buttons, and accepted proposals come back to you for a final approve.
- **Decline**: optionally include a reason (it is emailed to the parent).
- **Reschedule** (confirmed sessions): Google Calendar is updated first, then the parent is emailed.
- **Cancel**: removes the Google event and optionally emails the parent.
- **Mark completed** after the session, then **Record payment** once you've *seen* the Venmo or Zelle payment arrive. Use *Waived* for free sessions and *Refunded* if you return money.
- **Unpaid** tab: everything with payment still due.

### Calendar conflict banner

If you move or delete a training event directly in Google Calendar, or add something that overlaps it, the booking shows a red **calendar conflict** banner. The website never silently changes your calendar or cancels the booking. Choose one:

- **Restore calendar event to booking time**: puts the event back.
- **Reschedule**: moves the booking (and the parent is emailed).
- **Acknowledge (keep as is)**: you've handled it yourself.
- **Cancel booking**.

### Availability

- **Where you are**: a location's weekly hours only apply on its dates. They are pre-filled from the UT Knoxville academic calendar — Knoxville during the school year, Brentwood / Nashville over winter break, spring break and summer. Add or remove date ranges, or press **Reset to UT Knoxville calendar**. A location with no dates uses its hours every week.
- **Days off**: on the month calendar, click a day or press and drag across days (e.g. Dec 24 → Jan 2) to mark them red, then **Save days off**. Red days can't be booked at any location.
- **Block part of a day / add extra time**: block a time range, or open extra hours on a specific date. Applies to one location or all of them.
- **Accept online booking requests** off: pauses booking and shows your pause message on `/book`.
- **Require Google Calendar** (recommended on): if the calendar connection breaks, families temporarily can't pick times and you can't confirm until you reconnect. That way a time that clashes with your calendar can't be booked.

### Content

- **Career** and **Coaching**: every entry and achievement has a verification status:
  - *Verified*: an official source exists. Add the link and the site shows a "Verified" badge linking to it.
  - *Founder-provided*: true according to you, shown without a badge.
  - *Pending*: hidden from the site. Your unconfirmed items (e.g. "106 saves / 12 shutouts") are stored like this until you confirm them.
- **Media**: photos (upload or URL) and videos (YouTube/Vimeo/Hudl link). Pick a **Career section** to show an item inside that stage of the Career timeline (for example Ravenwood or Maryville). Leave it on "Media page only" otherwise. Videos load as a thumbnail with a play button, and YouTube's player loads only when someone presses play. Items with rights *not confirmed* never appear publicly. Your six YouTube highlight videos are already listed, hidden until you confirm the footage rights.
- **Testimonials**: real quotes only, published only with written permission. Never use a minor's name ("Parent of a U14 goalkeeper" is fine).
- **Announcement**: a yellow bar across the top of the site, e.g. "Summer camp spots open". Links must start with `/` or `https://`.

### Inquiries and email log

- **Inquiries**: contact-form messages. Reply by email or phone, then mark them *replied* or *archived*.
- **Email log**: every email the system tried to send, with status. Until email delivery is configured you'll see `skipped no provider`.

## Adding another administrator

On the server, run:

```bash
ADMIN_EMAIL=person@example.com ADMIN_NAME="Name" npm run admin:create
```

It prompts for a password (min 12 characters, letters and numbers). Run it again with the same email to reset a password.
