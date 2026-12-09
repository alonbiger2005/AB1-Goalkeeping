import { formatUSD } from "@/lib/pricing";
import { formatInZone, zoneLabel } from "@/lib/scheduling/availability";

/* Branded, inline-styled email templates. Only operationally necessary data
 * is included; no minor's details beyond the goalkeeper's name. */

export type EmailBooking = {
  reference: string;
  programName: string;
  playerCount: number;
  totalCents: number;
  pricePerPlayerCents: number;
  locationName: string;
  locationAddress?: string | null;
  timezone: string;
  startAt: Date;
  endAt: Date;
  guardianName: string;
  athleteName: string;
};

export type Contact = { name: string; email: string; phoneDisplay: string; phoneE164: string; venmoUsername?: string };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function when(b: Pick<EmailBooking, "startAt" | "endAt" | "timezone">) {
  const date = formatInZone(b.startAt, b.timezone, "cccc, LLLL d, yyyy");
  const time = `${formatInZone(b.startAt, b.timezone, "h:mm a")} – ${formatInZone(b.endAt, b.timezone, "h:mm a")}`;
  return { date, time, zone: zoneLabel(b.timezone) };
}

function layout(siteUrl: string, title: string, body: string, c?: Contact) {
  const contactLine = c
    ? [esc(c.name), c.email ? `<a href="mailto:${esc(c.email)}" style="color:#C4F200">${esc(c.email)}</a>` : "", `<a href="tel:${esc(c.phoneE164)}" style="color:#C4F200">${esc(c.phoneDisplay)}</a>`]
        .filter(Boolean)
        .join(" · ")
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F5F7F7;font-family:Arial,Helvetica,sans-serif;color:#0B0D0F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7F7;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0B0D0F;padding:20px 28px;border-bottom:4px solid #C4F200">
<img src="${siteUrl}/brand/ab1-horizontal-reversed.png" alt="AB1 Goalkeeping" width="220" style="display:block;height:auto;max-width:220px"></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;text-transform:uppercase;letter-spacing:.5px">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="background:#191C20;color:#A5ADB5;padding:18px 28px;font-size:12px;line-height:1.6">
AB1 Goalkeeping · Train with purpose. Play with confidence.<br>${contactLine}
</td></tr></table></td></tr></table></body></html>`;
}

function detailsTable(rows: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-size:14px">
${rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:8px 0;color:#5b636b;width:38%;border-bottom:1px solid #eef0f1;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;font-weight:bold;border-bottom:1px solid #eef0f1">${esc(v)}</td></tr>`,
  )
  .join("")}
</table>`;
}

const p = (t: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${t}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="background:#C4F200;color:#0B0D0F;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:6px;display:inline-block;text-transform:uppercase;font-size:14px">${esc(label)}</a></p>`;

function sessionRows(b: EmailBooking): [string, string][] {
  const w = when(b);
  return [
    ["Reference", b.reference],
    ["Program", b.programName],
    ["Goalkeepers", String(b.playerCount)],
    ["Date", w.date],
    ["Time", `${w.time} (${w.zone})`],
    ["Location", b.locationName + (b.locationAddress ? ` — ${b.locationAddress}` : "")],
    ["Session price", `${formatUSD(b.totalCents)}${b.playerCount > 1 ? ` (${formatUSD(b.pricePerPlayerCents)} per goalkeeper)` : ""}`],
  ];
}

const plain = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join("\n");

export function venmoLine(venmoUsername?: string) {
  return venmoUsername
    ? `Payment is collected after your training session via Venmo (@${venmoUsername}) / Zelle. No payment is needed in advance.`
    : "Payment is collected after your training session via Venmo / Zelle. Alon will share payment details at the session. No payment is needed in advance.";
}

const gcalStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * "Add to Google Calendar" link (Google's public event-template URL). It only
 * pre-fills an event in the parent's own calendar — nothing is sent anywhere.
 */
export function googleCalendarLink(b: Pick<EmailBooking, "programName" | "startAt" | "endAt" | "timezone" | "locationName" | "locationAddress" | "reference">, coachName = "Alon Biger") {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `AB1 Goalkeeping — ${b.programName}`,
    dates: `${gcalStamp(b.startAt)}/${gcalStamp(b.endAt)}`,
    ctz: b.timezone,
    details: `Goalkeeper training with ${coachName}. Booking reference: ${b.reference}. Bring gloves, water and boots for grass or turf. Payment after the session via Venmo / Zelle.`,
    location: b.locationAddress || b.locationName,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function adminNewRequest(siteUrl: string, b: EmailBooking & { bookingId: string }, problem?: string | null) {
  const rows: [string, string][] = [["Parent / guardian", b.guardianName], ...sessionRows(b)];
  const link = `${siteUrl}/admin/bookings/${b.bookingId}`;
  const intro = problem
    ? `A new booking could not be confirmed automatically and is waiting for you: ${esc(problem)}`
    : "A new training request is waiting for your approval.";
  return {
    subject: `New booking request ${b.reference} — ${b.programName}`,
    html: layout(siteUrl, "New booking request", p(intro) + detailsTable(rows) + button(link, "Review in dashboard")),
    text: `New booking request\n\n${problem ? `Not confirmed automatically: ${problem}\n\n` : ""}${plain(rows)}\n\nReview: ${link}`,
  };
}

/** Coach notification for an instantly confirmed booking: "Alon, <parent> booked <program> for <time>." */
export function adminNewBooking(
  siteUrl: string,
  b: EmailBooking & { bookingId: string; guardianEmail: string; guardianPhone: string },
  c: Contact,
  calendarNote: string,
) {
  const w = when(b);
  const first = c.name.trim().split(/\s+/)[0] || "Coach";
  const sentence = `${first}, ${b.guardianName} booked ${b.programName} for ${w.date} at ${formatInZone(b.startAt, b.timezone, "h:mm a")} (${w.zone}).`;
  const rows: [string, string][] = [
    ["Parent / guardian", b.guardianName],
    ["Email", b.guardianEmail],
    ["Phone", b.guardianPhone],
    ["Goalkeeper", b.athleteName],
    ...sessionRows(b),
  ];
  const link = `${siteUrl}/admin/bookings/${b.bookingId}`;
  return {
    subject: `New booking: ${b.guardianName} — ${b.programName}, ${formatInZone(b.startAt, b.timezone, "ccc LLL d, h:mm a")}`,
    html: layout(siteUrl, "New session booked", p(`<strong>${esc(sentence)}</strong>`) + p(esc(calendarNote)) + detailsTable(rows) + button(link, "Open in dashboard")),
    text: `${sentence}\n${calendarNote}\n\n${plain(rows)}\n\nDashboard: ${link}`,
  };
}

export function parentRequestReceived(siteUrl: string, b: EmailBooking, c: Contact, manageUrl: string) {
  const rows = sessionRows(b);
  return {
    subject: `We received your request (${b.reference}) — not yet confirmed`,
    html: layout(
      siteUrl,
      "Request received",
      p(`Hi ${esc(b.guardianName)},`) +
        p(
          `Thanks for requesting a goalkeeper session for <strong>${esc(b.athleteName)}</strong>. <strong>Your session is not confirmed yet</strong> — Alon will review your request and you will receive a confirmation email once it is approved.`,
        ) +
        detailsTable(rows) +
        p(esc(venmoLine(c.venmoUsername))) +
        button(manageUrl, "View request status"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nThanks for your request. Your session is NOT confirmed yet — you'll receive a confirmation email once Alon approves it.\n\n${plain(rows)}\n\n${venmoLine(c.venmoUsername)}\n\nStatus: ${manageUrl}`,
  };
}

export function parentConfirmed(siteUrl: string, b: EmailBooking, c: Contact, manageUrl: string) {
  const rows = sessionRows(b);
  return {
    subject: `Confirmed: ${b.programName} on ${when(b).date}`,
    html: layout(
      siteUrl,
      "Your session is confirmed",
      p(`Hi ${esc(b.guardianName)},`) +
        p(`Great news — ${esc(b.athleteName)}'s session is confirmed. See you on the field!`) +
        detailsTable(rows) +
        button(googleCalendarLink(b, c.name), "Add to Google Calendar") +
        `<div style="background:#0B0D0F;color:#fff;border-radius:8px;padding:14px 16px;margin:16px 0;font-size:14px;line-height:1.6"><strong style="color:#C4F200">BOOK → TRAIN → PAY</strong><br>${esc(venmoLine(c.venmoUsername))}</div>` +
        p(`Questions or need to make a change? Call or text ${esc(c.phoneDisplay)} or reply to this email.`) +
        button(manageUrl, "View or cancel booking"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nYour session is confirmed.\n\n${plain(rows)}\n\nAdd to Google Calendar: ${googleCalendarLink(b, c.name)}\n\n${venmoLine(c.venmoUsername)}\n\nQuestions: ${c.phoneDisplay}\nView or cancel your booking: ${manageUrl}`,
  };
}

export function parentProposed(
  siteUrl: string,
  b: EmailBooking,
  proposed: { startAt: Date; endAt: Date },
  message: string | null,
  c: Contact,
  manageUrl: string,
) {
  const w = when({ ...proposed, timezone: b.timezone });
  return {
    subject: `New time proposed for your request ${b.reference}`,
    html: layout(
      siteUrl,
      "A different time is proposed",
      p(`Hi ${esc(b.guardianName)},`) +
        p("Alon can't make the time you requested, but proposed the following instead:") +
        detailsTable([
          ["Proposed date", w.date],
          ["Proposed time", `${w.time} (${w.zone})`],
          ["Location", b.locationName],
        ]) +
        (message ? p(`<em>"${esc(message)}"</em>`) : "") +
        p("Please accept or decline the proposed time using the button below.") +
        button(manageUrl, "Respond to proposal"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nAlon proposed a new time: ${w.date}, ${w.time} (${w.zone}) at ${b.locationName}.\n${message ? `Message: ${message}\n` : ""}\nRespond: ${manageUrl}`,
  };
}

export function parentDeclined(siteUrl: string, b: EmailBooking, reason: string | null, c: Contact) {
  return {
    subject: `Update on your booking request ${b.reference}`,
    html: layout(
      siteUrl,
      "Request not available",
      p(`Hi ${esc(b.guardianName)},`) +
        p(`Unfortunately Alon isn't able to take the session you requested on ${esc(when(b).date)}.`) +
        (reason ? p(`<em>"${esc(reason)}"</em>`) : "") +
        p("You're welcome to request another time on the website, or contact Alon directly.") +
        button(`${siteUrl}/book`, "Request another time"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nUnfortunately the requested session (${b.reference}) isn't available.${reason ? `\nMessage: ${reason}` : ""}\nRequest another time: ${siteUrl}/book`,
  };
}

export function parentRescheduled(siteUrl: string, b: EmailBooking, previous: { startAt: Date }, c: Contact, manageUrl: string) {
  const rows = sessionRows(b);
  return {
    subject: `Rescheduled: ${b.programName} now on ${when(b).date}`,
    html: layout(
      siteUrl,
      "Your session has been rescheduled",
      p(`Hi ${esc(b.guardianName)},`) +
        p(`Your session originally scheduled for ${esc(formatInZone(previous.startAt, b.timezone, "cccc, LLLL d 'at' h:mm a"))} has moved. Updated details:`) +
        detailsTable(rows) +
        p(esc(venmoLine(c.venmoUsername))) +
        button(manageUrl, "View booking"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nYour session has been rescheduled.\n\n${plain(rows)}\n\n${venmoLine(c.venmoUsername)}`,
  };
}

export function parentCancelled(siteUrl: string, b: EmailBooking, reason: string | null, c: Contact) {
  return {
    subject: `Cancelled: session ${b.reference}`,
    html: layout(
      siteUrl,
      "Session cancelled",
      p(`Hi ${esc(b.guardianName)},`) +
        p(
          `The ${esc(b.programName)} session on ${esc(when(b).date)} at ${esc(formatInZone(b.startAt, b.timezone, "h:mm a"))} (${esc(zoneLabel(b.timezone))}) has been cancelled. No payment is due.`,
        ) +
        (reason ? p(`<em>"${esc(reason)}"</em>`) : "") +
        button(`${siteUrl}/book`, "Book another session"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nSession ${b.reference} has been cancelled. No payment is due.${reason ? `\nMessage: ${reason}` : ""}`,
  };
}

/** Parent's own cancellation, confirmed back to them. */
export function parentCancelledByParent(siteUrl: string, b: EmailBooking, c: Contact) {
  const w = when(b);
  return {
    subject: `Cancelled: ${b.programName} on ${formatInZone(b.startAt, b.timezone, "ccc LLL d")}`,
    html: layout(
      siteUrl,
      "Your session is cancelled",
      p(`Hi ${esc(b.guardianName)},`) +
        p(`You cancelled the ${esc(b.programName)} session on ${esc(w.date)} at ${esc(formatInZone(b.startAt, b.timezone, "h:mm a"))} (${esc(w.zone)}). No payment is due. Alon has been notified.`) +
        p("You're always welcome to book another time.") +
        button(`${siteUrl}/book`, "Book another session"),
      c,
    ),
    text: `Hi ${b.guardianName},\n\nYou cancelled the ${b.programName} session on ${w.date} at ${formatInZone(b.startAt, b.timezone, "h:mm a")} (${w.zone}). No payment is due. Alon has been notified.\n\nBook another time: ${siteUrl}/book`,
  };
}

/** Coach notification: "Alon, <parent> canceled <program> for <time>." */
export function adminParentCancelled(
  siteUrl: string,
  b: EmailBooking & { bookingId: string; guardianEmail: string; guardianPhone: string },
  c: Contact,
  calendarProblem: string | null,
) {
  const w = when(b);
  const first = c.name.trim().split(/\s+/)[0] || "Coach";
  const sentence = `${first}, ${b.guardianName} canceled ${b.programName} for ${w.date} at ${formatInZone(b.startAt, b.timezone, "h:mm a")} (${w.zone}).`;
  const after = calendarProblem
    ? `The spot is open again for booking. ${calendarProblem} Please remove the event from your calendar.`
    : "The spot is open again for booking, and the event was removed from your Google Calendar.";
  const rows: [string, string][] = [["Parent / guardian", b.guardianName], ["Email", b.guardianEmail], ["Phone", b.guardianPhone], ["Goalkeeper", b.athleteName], ...sessionRows(b)];
  const link = `${siteUrl}/admin/bookings/${b.bookingId}`;
  return {
    subject: `Cancelled: ${b.guardianName} — ${b.programName}, ${formatInZone(b.startAt, b.timezone, "ccc LLL d, h:mm a")}`,
    html: layout(siteUrl, "Session cancelled", p(`<strong>${esc(sentence)}</strong>`) + p(esc(after)) + detailsTable(rows) + button(link, "Open in dashboard")),
    text: `${sentence}\n\n${after}\n\n${plain(rows)}\n\n${link}`,
  };
}

export function adminParentResponse(siteUrl: string, b: EmailBooking & { bookingId: string }, accepted: boolean) {
  const link = `${siteUrl}/admin/bookings/${b.bookingId}`;
  const title = accepted ? "Proposed time accepted" : "Proposed time declined";
  return {
    subject: `${title} — ${b.reference}`,
    html: layout(
      siteUrl,
      title,
      p(`${esc(b.guardianName)} ${accepted ? "accepted" : "declined"} your proposed time for ${esc(b.reference)}.`) +
        (accepted ? p("The request is back in your queue for final approval.") : "") +
        button(link, "Open booking"),
    ),
    text: `${b.guardianName} ${accepted ? "accepted" : "declined"} the proposed time for ${b.reference}. ${link}`,
  };
}

export function adminInquiry(siteUrl: string, i: { name: string; email: string; phone?: string | null; topic: string; message: string }) {
  const rows: [string, string][] = [
    ["From", i.name],
    ["Email", i.email],
    ["Phone", i.phone || "—"],
    ["Topic", i.topic],
  ];
  return {
    subject: `New inquiry: ${i.topic} — ${i.name}`,
    html: layout(siteUrl, "New website inquiry", detailsTable(rows) + p(esc(i.message).replace(/\n/g, "<br>")) + button(`${siteUrl}/admin/inquiries`, "Open inquiries")),
    text: `New inquiry\n\n${plain(rows)}\n\n${i.message}`,
  };
}
