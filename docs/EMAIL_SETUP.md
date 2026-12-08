# Email setup

**Status: implemented and tested against a mock Resend API. Real delivery is not active yet.** Until a provider is configured, every email the system would send is recorded in **Admin → Email log** with status `skipped no provider`, so nothing is lost silently.

## Emails the system sends

| Trigger | To | Template |
| --- | --- | --- |
| New booking (instant confirmation) | Coach (`ADMIN_NOTIFY_EMAIL`) | "Alon, *parent* booked *program* for *date at time*" + parent contact, goalkeeper, price, dashboard link |
| New booking (instant confirmation) | Parent | the **Booking approved** email below, sent immediately |
| New booking request (approval mode, or instant confirmation failed) | Coach (`ADMIN_NOTIFY_EMAIL`) | parent name, program, date/time and time zone, location, reference, dashboard link |
| New booking request | Parent | acknowledgment that clearly says **not yet confirmed**, request details, Venmo / Zelle note, status link |
| Booking approved | Parent | confirmed date, time and time zone, location, number of goalkeepers, price, coach contact, an **Add to Google Calendar** link, **BOOK → TRAIN → PAY** Venmo / Zelle reminder |
| Coach proposes a new time | Parent | proposed time and a link to accept or decline |
| Parent accepts/declines proposal | Coach | response and dashboard link |
| Request declined | Parent | optional reason and a link to request another time |
| Session rescheduled | Parent | old and new time, updated details |
| Session cancelled | Parent | notice that no payment is due, optional reason |
| Contact form message | Coach | name, email, phone, topic, message (Reply-To set to the sender) |

All templates are branded (black, volt yellow, AB1 horizontal logo), include a plain-text version, and contain only what's needed to run the booking. A minor is identified only by the goalkeeper's name.

## Sender policy

The founder's personal Gmail address is **never** used as the From address. That would be spoofing and would fail SPF/DMARC. Emails come from an address on a domain you verify in Resend, e.g. `bookings@ab1goalkeeping.com`. Replies go to `EMAIL_REPLY_TO`, normally the founder's Gmail.

## Setup with Resend

1. Buy or choose the site's domain first (see [DEPLOYMENT.md](DEPLOYMENT.md#domain)).
2. Create an account at https://resend.com. The free tier covers this volume; confirm current limits before relying on it.
3. **Domains → Add domain**, enter your domain, and add the DNS records Resend shows (SPF/TXT, DKIM CNAMEs, optional DMARC) at your DNS provider. Wait for **Verified**.
4. **API Keys → Create API key** with "Sending access", restricted to the domain.
5. Set the environment variables in your hosting provider:

```
RESEND_API_KEY=re_...
EMAIL_FROM=AB1 Goalkeeping <bookings@your-domain.com>
EMAIL_REPLY_TO=<founder's email>
ADMIN_NOTIFY_EMAIL=<founder's email>
CONTACT_EMAIL=<public contact email shown on the site>
```

6. Redeploy. Send yourself a contact-form message and make a test booking. **Admin → Email log** should show `sent`, and the emails should arrive (check spam the first time).

## Failure handling

- Resend 429 or 5xx responses and network errors are retried up to 3 times. Final failures are logged as `failed` with the error.
- A failed email never blocks a booking action. The dashboard shows a warning, e.g. "Confirmation email not sent (failed)", so the coach can contact the parent directly using the call/text/email links on the booking page.

## SMS

There is **no automated SMS**. The site provides `tel:+16157673883` and `sms:+16157673883` links so parents can call or text the coach themselves. Adding automated texts would need a provider such as Twilio, plus explicit opt-in consent (TCPA). That is not implemented.
