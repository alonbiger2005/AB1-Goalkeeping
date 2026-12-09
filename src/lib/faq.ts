import "server-only";
import { formatUSD } from "@/lib/pricing";
import { careerSlug } from "@/lib/slug";
import type { getActiveLocations, getActivePrograms, getBookingSettings, getPolicies, getProfile, getPublicCareer, getPublicCoaching } from "@/lib/content";

type Programs = Awaited<ReturnType<typeof getActivePrograms>>;
type Locations = Awaited<ReturnType<typeof getActiveLocations>>;
type BookingSettings = Awaited<ReturnType<typeof getBookingSettings>>;
type Policies = Awaited<ReturnType<typeof getPolicies>>;
type Profile = Awaited<ReturnType<typeof getProfile>>;
type Career = Awaited<ReturnType<typeof getPublicCareer>>;
type Coaching = Awaited<ReturnType<typeof getPublicCoaching>>;

/** A question and answer shown on the Book page and answered by the site assistant.
 * `label` is the assistant's quick-reply chip (omit for no chip); `match` is a
 * case-insensitive regular expression (as a string) the assistant matches typed questions against. */
export type FaqItem = { q: string; a: string; label?: string; match: string; links?: { label: string; href: string }[] };

/** Facts shown in the About page sidebar. */
export const ABOUT_FACTS: [string, string][] = [
  ["Position", "Goalkeeper"],
  ["Born", "Kfar Saba, Israel"],
  ["Hometown", "Brentwood, Tennessee"],
  ["College", "Maryville College (NCAA D-III)"],
  ["Jersey", "No. 1"],
  ["Coaching", "Founder, AB1 Goalkeeping"],
];

/** The Book page FAQ. The assistant answers these with exactly the same text. */
export function bookingFaqs(d: { programs: Programs; locations: Locations; settings: BookingSettings; policies: Policies }): FaqItem[] {
  const { programs, locations, settings, policies } = d;
  const groupCaps = programs.filter((p) => p.maxPlayers > 1).map((p) => `${p.name.replace(" Training", "").toLowerCase()} up to ${p.maxPlayers}`);
  return [
    {
      q: "How do I pay?",
      a: "Payment is collected after your training session via Venmo / Zelle. You never pay in advance and no card details are collected on this website.",
      label: "Payment",
      match: "\\b(pay|paying|paid|payment|venmo|zelle|card|cash|deposit|charge|charged)\\b",
    },
    {
      q: "How long is a session?",
      a: settings.sessionDurationMinutes ? `Sessions are ${settings.sessionDurationMinutes} minutes.` : "Session length is confirmed with you when you book.",
      label: "Session length",
      match: "\\b(how long|length|duration|minutes?|hours? long)\\b",
    },
    {
      q: "Is my session confirmed when I book?",
      a: settings.autoConfirm
        ? "Yes. As soon as you finish booking, the session is confirmed and you'll get a confirmation email with a link to add it to your Google Calendar."
        : "Not yet. Your request is marked “pending approval” until Alon reviews it. You'll receive a confirmation email once it's approved — or a suggested alternative time.",
      label: "Confirmation",
      match: "\\b(confirm|confirmed|confirmation|instant|instantly|calendar invite|google calendar)\\b",
    },
    {
      q: "How do group sessions work?",
      a: `Each family books — and pays for — their own goalkeeper. Other goalkeepers can book the remaining spots in the same session until it's full${groupCaps.length ? ` (${groupCaps.join(", ")} goalkeepers)` : ""}. An individual session is always just your goalkeeper and Alon.`,
      label: "Group sessions",
      match: "\\b(group|groups|share|shared|sharing|other famil\\w*|siblings?|friends?|teammates?|individual|one[- ]on[- ]one|1[- ]on[- ]1|private)\\b",
    },
    {
      q: "Where do sessions take place?",
      a: `${locations.map((l) => `${l.name} (${l.area.charAt(0).toLowerCase()}${l.area.slice(1)})`).join(" and ")}, Tennessee. The booking calendar shows where Alon is on each date. ${policies.trainingLocationNote}`,
      label: "Locations",
      match: "\\b(where|location|locations|area|areas|field|fields|park|brentwood|nashville|knoxville|franklin|sutherland|smith park)\\b",
    },
    {
      q: "How does pricing work?",
      a: `Prices are per goalkeeper, per session: ${programs.map((p) => `${p.name} ${formatUSD(p.pricePerPlayerCents)}`).join(", ")}. You only pay for your own goalkeeper — never for anyone else in the session.`,
      label: "Prices",
      match: "\\b(price|prices|pricing|cost|costs|how much|rate|rates|fee|fees)\\b|\\$",
      links: [{ label: "Programs & prices", href: "/book" }],
    },
    {
      q: "Who can book?",
      a: "Bookings for athletes under 18 must be made by a parent or guardian, who remains the main point of contact.",
      label: "Who can book",
      match: "\\b(who can book|age|ages|how old|under 18|minor|parent|guardian|my (son|daughter|kid|child))\\b",
    },
    {
      q: "What should my goalkeeper bring?",
      a: "Goalkeeper gloves, appropriate footwear for grass or turf, water, and weather-appropriate training clothes.",
      label: "What to bring",
      match: "\\b(bring|gear|gloves?|cleats|shoes|wear|equipment)\\b",
    },
  ];
}

/** Everything the site assistant can answer, in matching order (first match wins): the Book page
 * FAQ plus cancelling, open times, contact and questions about Alon. All of it comes from the site's
 * own published content (programs, settings, profile, career, coaching) — nothing is invented. */
export function assistantFaqs(d: { booking: FaqItem[]; profile: Profile; career: Career; coaching: Coaching }): FaqItem[] {
  const { booking, profile, career, coaching } = d;
  const phone = profile.phoneDisplay;
  const out: FaqItem[] = [
    {
      q: "How do I cancel or change a booking?",
      a: `Use the “View or cancel booking” link in your confirmation email any time before the session — the spot opens up for another goalkeeper and Alon is told straight away. To move a session to another time, cancel it and book the new time, or call or text Alon at ${phone}.`,
      label: "Cancel or change",
      match: "\\b(cancel\\w*|reschedul\\w*|change my (booking|session)|move my (booking|session)|can'?t make it)\\b",
    },
    {
      q: "What times are open?",
      a: "Live times are on the booking calendar. Open Book a Session, pick a program, and you'll see every open date and time.",
      match: "\\b(availab\\w*|open (times?|slots?|dates?)|when can|what times?|schedule|weekends?|today|tomorrow|this week)\\b",
      links: [{ label: "Book a session", href: "/book" }],
    },
  ];

  // Questions about Alon: specific career stops first, then coaching, then the general "who is he".
  const aliases: [RegExp, string][] = [
    [/maryville/i, "maryville|college|ncaa|division (iii|3)|d-?(iii|3)|scots|university|study|studies|studying|major|engineering"],
    [/ravenwood/i, "ravenwood|high school|tssaa|state (final|championship|runner)|district|raptors"],
    [/tennessee soccer club/i, "tennessee soccer club|\\btsc\\b|club soccer|club team|state cup|all-tournament|ecnl|u19|19u"],
    [/dream fc/i, "dream fc|nisa|semi-?pro|professional|pro team"],
    [/israel/i, "israel|kfar saba|born|where.*from|grew up|hometown|kadima"],
  ];
  for (const c of career) {
    const alias = aliases.find(([re]) => re.test(c.organization) || re.test(c.team ?? ""))?.[1];
    if (!alias) continue;
    const facts = c.achievements.map((x) => x.text);
    out.push({
      q: `Alon at ${c.organization}`,
      a: `${c.organization} — ${c.level}${c.periodLabel ? `, ${c.periodLabel}` : ""}.${facts.length ? " " + facts.join(". ") + "." : ""}`,
      match: `\\b(${alias})`,
      links: [{ label: "Playing career", href: `/career#${careerSlug(c.organization)}` }],
    });
  }
  if (coaching.length) {
    out.push({
      q: "What coaching experience does Alon have?",
      a: coaching.map((c) => `${c.role}, ${c.organization}${c.periodLabel ? ` (${c.periodLabel})` : ""}: ${c.summary}`).join(" "),
      label: "Coaching experience",
      match: "\\b(coaching experience|coached|coaching background|camps?|experience coaching|how long (has he|have you) (been )?coach\\w*)\\b",
      links: [{ label: "Coaching", href: "/coaching" }],
    });
  }
  const highlights = career.flatMap((c) => c.achievements.filter((x) => x.status === "verified").slice(0, 2).map((x) => x.text));
  if (highlights.length) {
    out.push({
      q: "What are Alon's highlights?",
      a: highlights.join(". ") + ".",
      label: "Alon's highlights",
      match: "\\b(achievements?|accomplishments?|awards?|honou?rs?|highlights?|titles?|trophies|stats?|saves)\\b",
      links: [{ label: "Playing career", href: "/career" }],
    });
  }
  out.push(...booking);
  const facts = ABOUT_FACTS.map(([k, v]) => `${k}: ${v}`).join(" · ");
  out.push({
    q: "How do I contact Alon?",
    a: `Call or text Alon at ${phone}, or send a message on the Contact page.`,
    label: "Contact",
    match: "\\b(phone|call|text|contact|e-?mail|reach|message)\\b",
    links: [{ label: "Contact Alon", href: "/contact" }],
  });
  out.push({
    q: "Who is Alon?",
    a: `${profile.shortBio || `${profile.name} — ${profile.title}.`} ${facts}.`,
    label: "About Alon",
    match: "\\b(who is|who'?s|about (alon|you|him|the coach)|alon|biger|the coach|your coach|background|experience|position|jersey|how old is)\\b",
    links: [
      { label: "About Alon", href: "/about" },
      { label: "Playing career", href: "/career" },
    ],
  });
  return out;
}
