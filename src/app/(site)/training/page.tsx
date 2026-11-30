import type { Metadata } from "next";
import Link from "next/link";
import { BookingCta, PaymentNotice, ProgramCards } from "@/components/site/blocks";
import { PageHero, Section, SectionHeading } from "@/components/ui/Section";
import { getActiveLocations, getActivePrograms, getBookingSettings, getPolicies, getVenmo } from "@/lib/content";
import { formatUSD } from "@/lib/pricing";
import { zoneLabel } from "@/lib/scheduling/availability";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Goalkeeper Training Programs & Pricing",
  description:
    "Individual ($70), small-group ($55 per goalkeeper) and group ($50 per goalkeeper) goalkeeper training in Brentwood / Nashville and Maryville / Knoxville, Tennessee. Pay after training via Venmo.",
  alternates: { canonical: "/training" },
};

export default async function TrainingPage() {
  const [programs, booking, locations, venmo, policies] = await Promise.all([
    getActivePrograms(),
    getBookingSettings(),
    getActiveLocations(),
    getVenmo(),
    getPolicies(),
  ]);
  const examples = [1, 2, 3, 4, 5]
    .map((n) => {
      const p = programs.find((x) => n >= x.minPlayers && n <= x.maxPlayers);
      return p ? { n, total: p.pricePerPlayerCents * n, name: p.name } : null;
    })
    .filter(Boolean) as { n: number; total: number; name: string }[];

  const faqs = [
    {
      q: "How do I pay?",
      a: "Payment is collected after the training session through Venmo. You never pay in advance and no card details are collected on this website.",
    },
    {
      q: "How long is a session?",
      a: booking.sessionDurationMinutes
        ? `Sessions are ${booking.sessionDurationMinutes} minutes.`
        : "Session length is confirmed with you when your booking is approved.",
    },
    {
      q: "Is my session confirmed when I submit the form?",
      a: "Not yet. Your request is marked “pending approval” until Alon reviews it. You'll receive a confirmation email once it's approved — or a suggested alternative time.",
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
        eyebrow="Training programs"
        title={
          <>
            Simple pricing. <span className="text-volt">Serious training.</span>
          </>
        }
        intro="All prices are per session. Book online, train, then pay after the session via Venmo."
      >
        <div className="mt-8 flex flex-wrap items-center gap-3 font-display text-xl font-bold uppercase italic tracking-wider">
          <span className="rounded bg-volt px-3 py-1 text-ink">Book</span>
          <span className="text-volt">→</span>
          <span className="rounded bg-white px-3 py-1 text-ink">Train</span>
          <span className="text-volt">→</span>
          <span className="rounded border-2 border-white px-3 py-0.5">Pay</span>
        </div>
      </PageHero>
      <Section>
        <ProgramCards programs={programs} durationMinutes={booking.sessionDurationMinutes} detailed />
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
      <BookingCta />
    </>
  );
}
