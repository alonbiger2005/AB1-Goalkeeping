import type { Metadata } from "next";
import Link from "next/link";
import { BookingForm } from "@/components/booking/BookingForm";
import { PaymentNotice, ProgramCards } from "@/components/site/blocks";
import { PageHero, Section, SectionHeading } from "@/components/ui/Section";
import { getActiveLocations, getActivePrograms, getBookingSettings, getPolicies, getProfile, getUpcomingSeasons, getVenmo } from "@/lib/content";
import { formatUSD } from "@/lib/pricing";
import { DateTime } from "luxon";
import { zoneLabel } from "@/lib/scheduling/availability";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Book a Goalkeeper Training Session — Programs & Pricing",
  description:
    "Book individual ($70), small-group ($55 per goalkeeper) or group ($50 per goalkeeper) goalkeeper training with Alon Biger in Brentwood / Nashville (school breaks & summer) and Knoxville (school year), Tennessee. Pay per goalkeeper after training via Venmo / Zelle.",
  alternates: { canonical: "/book" },
};

export default async function BookPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const [{ program: programSlug }, programs, locations, settings, venmo, profile, policies, seasons] = await Promise.all([
    searchParams,
    getActivePrograms(),
    getActiveLocations(),
    getBookingSettings(),
    getVenmo(),
    getProfile(),
    getPolicies(),
    getUpcomingSeasons(),
  ]);
  const seasonsFor = (locationId: string) => seasons.filter((x) => x.locationId === locationId).map(({ startDate, endDate, label }) => ({ startDate, endDate, label }));
  const fmtRange = (x: { startDate: string; endDate: string }) =>
    `${DateTime.fromISO(x.startDate).toFormat("LLL d")} – ${DateTime.fromISO(x.endDate).toFormat(x.startDate.slice(0, 4) === x.endDate.slice(0, 4) ? "LLL d" : "LLL d, yyyy")}`;
  const ready = settings.bookingsEnabled && Boolean(settings.sessionDurationMinutes) && locations.length > 0;
  const chosen = programs.find((p) => p.slug === programSlug);

  const closed = (
    <div className="card stripe mx-auto max-w-2xl p-10 text-center">
      <p className="display text-4xl">{settings.bookingsEnabled ? "Online scheduling opens soon" : "Booking is paused"}</p>
      <p className="mt-4 text-white/75">
        {settings.bookingsEnabled ? "Online scheduling is being set up. In the meantime, contact Alon directly to arrange a session." : settings.pausedMessage}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <a href={`tel:${profile.phoneE164}`} className="btn btn-primary">
          Call {profile.phoneDisplay}
        </a>
        <a href={`sms:${profile.phoneE164}`} className="btn btn-outline">
          Send a text
        </a>
        <a href="/contact" className="btn btn-outline">
          Message
        </a>
      </div>
    </div>
  );

  /* ---------------------- Step 2: the booking questionnaire ---------------------- */
  if (chosen) {
    return (
      <>
        <PageHero
          eyebrow="Book a session"
          title={
            <>
              Book <span className="text-volt">{chosen.name.replace(" Training", "")}</span>
            </>
          }
          intro={
            settings.autoConfirm
              ? "A few quick questions and you're booked — you'll get a confirmation email with a link to add the session to your Google Calendar."
              : "A few quick questions, then Alon reviews your request personally — you'll get an email once it's confirmed."
          }
        >
          <Link href="/book" className="mt-6 inline-block text-sm font-semibold uppercase tracking-wider text-volt underline underline-offset-4">
            ← All programs & prices
          </Link>
        </PageHero>
        <Section>
          {ready ? (
            <BookingForm
              programs={programs.map((p) => ({ id: p.id, slug: p.slug, name: p.name, tagline: p.tagline, pricePerPlayerCents: p.pricePerPlayerCents, minPlayers: p.minPlayers, maxPlayers: p.maxPlayers }))}
              locations={locations.map((l) => ({ id: l.id, name: l.name, area: l.area, timezone: l.timezone, address: l.address, notes: l.notes, seasons: seasonsFor(l.id) }))}
              initialProgram={chosen.slug}
              durationMinutes={settings.sessionDurationMinutes!}
              venmoUsername={venmo.username || undefined}
              waiverRequired={policies.waiverEnabled && policies.waiverReviewed && Boolean(policies.waiverText.trim())}
              autoConfirm={settings.autoConfirm}
            />
          ) : (
            closed
          )}
        </Section>
      </>
    );
  }

  /* -------------------- Step 1: programs, prices, locations, FAQ ------------------ */
  const groupCaps = programs.filter((p) => p.maxPlayers > 1).map((p) => `${p.name.replace(" Training", "").toLowerCase()} up to ${p.maxPlayers}`);

  const faqs = [
    {
      q: "How do I pay?",
      a: "Payment is collected after your training session via Venmo / Zelle. You never pay in advance and no card details are collected on this website.",
    },
    {
      q: "How long is a session?",
      a: settings.sessionDurationMinutes ? `Sessions are ${settings.sessionDurationMinutes} minutes.` : "Session length is confirmed with you when you book.",
    },
    {
      q: "Is my session confirmed when I book?",
      a: settings.autoConfirm
        ? "Yes. As soon as you finish booking, the session is confirmed and you'll get a confirmation email with a link to add it to your Google Calendar."
        : "Not yet. Your request is marked “pending approval” until Alon reviews it. You'll receive a confirmation email once it's approved — or a suggested alternative time.",
    },
    {
      q: "How do group sessions work?",
      a: `Each family books — and pays for — their own goalkeeper. Other goalkeepers can book the remaining spots in the same session until it's full${groupCaps.length ? ` (${groupCaps.join(", ")} goalkeepers)` : ""}. An individual session is always just your goalkeeper and Alon.`,
    },
    {
      q: "Where do sessions take place?",
      a: `${locations.map((l) => `${l.name} (${l.area.charAt(0).toLowerCase()}${l.area.slice(1)})`).join(" and ")}, Tennessee. The booking calendar shows where Alon is on each date. ${policies.trainingLocationNote}`,
    },
    {
      q: "How does pricing work?",
      a: `Prices are per goalkeeper, per session: ${programs.map((p) => `${p.name} ${formatUSD(p.pricePerPlayerCents)}`).join(", ")}. You only pay for your own goalkeeper — never for anyone else in the session.`,
    },
    {
      q: "Who can book?",
      a: "Bookings for athletes under 18 must be made by a parent or guardian, who remains the main point of contact.",
    },
    {
      q: "What should my goalkeeper bring?",
      a: "Goalkeeper gloves, appropriate footwear for grass or turf, water, and weather-appropriate training clothes.",
    },
  ];

  return (
    <>
      <PageHero
        eyebrow="Book a session"
        title={
          <>
            Simple pricing. <span className="text-volt">Serious training.</span>
          </>
        }
        intro="Choose a program to start booking. All prices are per session — book online, train, then pay after the session via Venmo / Zelle."
      >
        <div className="mt-8 flex flex-wrap items-center gap-3 font-display text-xl font-bold uppercase italic tracking-wider">
          <span className="rounded bg-volt px-3 py-1 text-ink">Book</span>
          <span className="text-volt">→</span>
          <span className="rounded bg-white px-3 py-1 text-ink">Train</span>
          <span className="text-volt">→</span>
          <span className="rounded border-2 border-white px-3 py-0.5">Pay</span>
        </div>
      </PageHero>
      <Section id="programs">
        {!ready && <div className="mb-10">{closed}</div>}
        <ProgramCards programs={programs} durationMinutes={settings.sessionDurationMinutes} detailed />
        <PaymentNotice venmoUsername={venmo.username || undefined} className="mt-10" />
      </Section>

      <Section tone="coal">
        <SectionHeading eyebrow="Locations" title="Where we train" intro="Alon coaches in Knoxville during the school year and in Brentwood / Nashville over winter break, spring break and the summer. The booking calendar automatically shows where he is on each date." />
        <ul className="grid gap-6 md:grid-cols-2">
          {locations.map((l) => {
            const upcoming = seasonsFor(l.id).slice(0, 3);
            return (
              <li key={l.id} className="card lift p-6">
                <h3 className="display text-3xl">{l.name}</h3>
                <p className="text-white/70">
                  {l.area} · {zoneLabel(l.timezone)}
                </p>
                {upcoming.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {upcoming.map((x) => (
                      <li key={x.startDate} className="flex flex-wrap gap-x-2">
                        <span className="font-semibold text-white">{fmtRange(x)}</span>
                        {x.label && <span className="text-mute">{x.label}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {l.address && (
                  <p className="mt-3 text-white/85">
                    <span className="font-semibold text-volt">Field:</span> {l.address}
                  </p>
                )}
                {l.notes && <p className="mt-3 text-sm text-mute">{l.notes}</p>}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="faq">
        <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
        <div className="max-w-3xl divide-y divide-line border-y border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold">
                {f.q}
                <span className="display text-3xl text-volt transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 leading-relaxed text-white/75">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-white/70">
          Still have a question?{" "}
          <Link href="/contact" className="text-volt underline underline-offset-4">
            Contact Alon
          </Link>
          .
        </p>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            }).replace(/</g, "\\u003c"),
          }}
        />
      </Section>
    </>
  );
}
