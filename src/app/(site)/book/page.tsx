import type { Metadata } from "next";
import Link from "next/link";
import { BookingForm } from "@/components/booking/BookingForm";
import { PaymentNotice, ProgramCards } from "@/components/site/blocks";
import { PageHero, Section, SectionHeading } from "@/components/ui/Section";
import { getActiveLocations, getActivePrograms, getBookingSettings, getPolicies, getProfile, getVenmo } from "@/lib/content";
import { formatUSD } from "@/lib/pricing";
import { zoneLabel } from "@/lib/scheduling/availability";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Book a Goalkeeper Training Session — Programs & Pricing",
  description:
    "Book individual ($70), small-group ($55 per goalkeeper) or group ($50 per goalkeeper) goalkeeper training with Alon Biger in Brentwood / Nashville and Maryville / Knoxville, Tennessee. Pay after training via Venmo / Zelle.",
  alternates: { canonical: "/book" },
};

export default async function BookPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const [{ program: programSlug }, programs, locations, settings, venmo, profile, policies] = await Promise.all([
    searchParams,
    getActivePrograms(),
    getActiveLocations(),
    getBookingSettings(),
    getVenmo(),
    getProfile(),
    getPolicies(),
  ]);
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
              locations={locations.map((l) => ({ id: l.id, name: l.name, area: l.area, timezone: l.timezone, notes: l.notes }))}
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
  const examples = [1, 2, 3, 4, 5]
    .map((n) => {
      const p = programs.find((x) => n >= x.minPlayers && n <= x.maxPlayers);
      return p ? { n, total: p.pricePerPlayerCents * n, name: p.name } : null;
    })
    .filter(Boolean) as { n: number; total: number; name: string }[];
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
      a: `Book a spot for your goalkeeper (or several). Other goalkeepers can book the remaining spots in the same session until it's full${groupCaps.length ? ` (${groupCaps.join(", ")} goalkeepers)` : ""}. An individual session is always just your goalkeeper and Alon.`,
    },
    {
      q: "Where do sessions take place?",
      a: `${locations.map((l) => l.name).join(" and ")}, Tennessee. ${policies.trainingLocationNote}`,
    },
    {
      q: "How do group prices work?",
      a: `Prices are per goalkeeper, per session: ${programs.map((p) => `${p.name} ${formatUSD(p.pricePerPlayerCents)}`).join(", ")}. For example, three goalkeepers training together pay ${formatUSD(
        (programs.find((p) => 3 >= p.minPlayers && 3 <= p.maxPlayers)?.pricePerPlayerCents ?? 0) * 3,
      )} in total.`,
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
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Price examples" title="What you'll pay" />
            <table className="w-full text-left">
              <caption className="sr-only">Total session price by number of goalkeepers</caption>
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-mute">
                  <th className="py-3 font-semibold">Goalkeepers</th>
                  <th className="py-3 font-semibold">Program</th>
                  <th className="py-3 text-right font-semibold">Total per session</th>
                </tr>
              </thead>
              <tbody>
                {examples.map((e) => (
                  <tr key={e.n} className="border-b border-line">
                    <td className="py-4 font-display text-2xl font-bold">{e.n}</td>
                    <td className="py-4 text-white/80">{e.name}</td>
                    <td className="py-4 text-right font-display text-2xl font-bold text-volt">{formatUSD(e.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <SectionHeading eyebrow="Locations" title="Where we train" />
            <ul className="space-y-4">
              {locations.map((l) => (
                <li key={l.id} className="card lift p-6">
                  <h3 className="display text-3xl">{l.name}</h3>
                  <p className="text-white/70">
                    {l.area} · {zoneLabel(l.timezone)}
                  </p>
                  {l.address && <p className="mt-2 text-white/85">{l.address}</p>}
                  {l.notes && <p className="mt-2 text-sm text-mute">{l.notes}</p>}
                </li>
              ))}
            </ul>
          </div>
        </div>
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
