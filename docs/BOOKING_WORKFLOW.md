# Booking workflow

```
Book a Session page: programs & prices → "Book Individual / Small-Group / Group"
Parent questionnaire: session & goalkeepers → area → date & time → goalkeeper → parent → review → book
           │                         (live slots: coach rules ∩ Google FreeBusy ∩ session capacity)
           ▼
     PENDING (holds the slot)
           │
   "Confirm bookings instantly" ON (default) → approved automatically right away
           │     → CONFIRMED, Google event created, emails: coach "Alon, <parent> booked <program> for <time>"
           │       + parent confirmation with an "Add to Google Calendar" link.
           │     If the calendar event can't be created it stays PENDING and the coach is emailed to review it.
   "Confirm bookings instantly" OFF → PENDING APPROVAL ──(emails: coach + parent "not yet confirmed")
           │
   ┌───────┼──────────────────────┬───────────────┐
   ▼       ▼                      ▼               ▼
Approve  Propose new time       Decline         Cancel
   │       │ PROPOSED → parent accepts → PENDING (re-approve)
   │       │                    parent declines → DECLINED
   ▼
re-check availability (rules + calendar, under lock)
create Google event (idempotent ID)  ── fails? → stays PENDING, "calendar error", Retry
   ▼
CONFIRMED · payment UNPAID (due after training) ── confirmation email
   │
   ├─ Reschedule → update event first → update booking → email parent
   ├─ Cancel → delete event (flag for retry if it fails) → email parent
   └─ Mark completed → COMPLETED → record Venmo / Zelle payment: PAID / WAIVED / REFUNDED
```

## Session capacity (who can share a time slot)

- **Individual** (max 1 goalkeeper): a booking takes the whole slot. Nobody else can book that time.
- **Small-Group** (max 3) and **Group** (max 5): a family books 1 or more spots. Other families can book the
  remaining spots in the *same* session (same program, same start time) until it is full. The slot shows
  "N of M spots left". A different program can never use a time that already has a session.
- Capacity is each program's **max goalkeepers** (Admin → Pricing), so it stays configurable.
- Joining a session doesn't count against "max sessions per day".
- Protection: an advisory lock prevents over-booking under concurrent requests, and a database constraint
  (`bookings.session_key`) lets confirmed bookings overlap only when they are the same group session.

## Statuses

| Booking | Meaning |
| --- | --- |
| `pending` | Request submitted, waiting for the coach. Holds the time slot. |
| `proposed` | Coach suggested a different time. The proposed time is held. |
| `confirmed` | Approved and (when required) on Google Calendar |
| `completed` | Session took place |
| `declined` / `cancelled` | Closed. The slot is released. |

| Payment | Meaning |
| --- | --- |
| `not_due` | Not confirmed yet |
| `unpaid` | Due after training via Venmo / Zelle |
| `paid` / `waived` / `refunded` | Recorded **manually** by the coach after checking Venmo / Zelle. Clicking a payment link never marks anything paid. |

| Calendar sync | Meaning |
| --- | --- |
| `synced` | Google event matches the booking |
| `error` | A calendar operation failed. A **Retry** button is shown. |
| `conflict` | The event was moved or deleted in Google Calendar, or a new event overlaps it. Review needed. |
| `not_connected` | Confirmed while "Require Google Calendar" was off |

## Rules for offering a time

A start time is offered only if **all** of these hold:

1. It falls inside the location's weekly hours on a date when Alon is in that location (its *seasons* — if a location has none, every date counts), or inside an *extra availability* entry, interpreted in that location's time zone.
2. It is not inside a *blocked* date or time.
3. It is at least *minimum notice* hours away and within *book up to* days.
4. The local day has fewer than *max sessions per day* held bookings.
5. With the *break between sessions* added on both sides, it overlaps no held booking at any location and no Google Calendar busy time.

The same check runs again when the request is submitted, when it's approved, when a proposal is accepted, and on reschedule. Overlapping confirmed sessions are also rejected by a database constraint.

## Pricing

Default prices are per goalkeeper, per session, and editable in **Admin → Pricing**:

| Goalkeepers | Program | Rate | Total |
| --- | --- | --- | --- |
| 1 | Individual | $70 | $70 |
| 2 | Small group | $55 | $110 |
| 3 | Small group | $55 | $165 |
| 4 | Group | $50 | $200 |
| 5 | Group | $50 | $250 |

The total is recalculated on the server and stored on the booking, so later price changes don't affect existing bookings. No discounts or referral codes exist.

## Time zones

- Brentwood / Nashville: `America/Chicago` (Central). Knoxville: `America/New_York` (Eastern).
- Times are stored as UTC instants. Pages, emails and calendar events show the location's local time with the zone named, e.g. "4:00 PM (Central Time)".
- DST is handled by Luxon. Unit tests cover the March spring-forward gap (2:30 AM is never offered) and the November fall-back.

## Parent status link

Every parent email includes a private link, `/booking/<reference>?t=<token>`. The token is an HMAC of the booking ID, so the page shows that booking only. Parents use it to see the status and to accept or decline a proposed time. The page is `noindex`.

## Privacy

- The parent or guardian provides the information. A checkbox confirms they are the guardian (or the athlete is 18+) and accept the privacy notice.
- Only the goalkeeper's name, age group and experience level are collected about the athlete.
- Google Calendar event descriptions include the guardian's contact details and the goalkeeper's name only, as needed to run the session.
