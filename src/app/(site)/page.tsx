import Image from "next/image";
import Link from "next/link";
import { BookingCta, ContactCards, MethodGrid, PaymentNotice, ProgramCards } from "@/components/site/blocks";
import { HeroArt } from "@/components/site/HeroArt";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeading, VerifiedBadge } from "@/components/ui/Section";
import {
  getActiveLocations,
  getActivePrograms,
  getBookingSettings,
  getMethod,
  getProfile,
  getPublicCareer,
  getPublicCoaching,
  getPublicTestimonials,
  getVenmo,
} from "@/lib/content";
import { siteUrl } from "@/lib/request";
import { careerSlug } from "@/lib/slug";

export const revalidate = 300;

const HIGHLIGHTS = [
  {
    stat: "2024",
    label: "TSSAA Class AAA State Runner-Up",
    detail: "Ravenwood High School",
    href: "https://tssaasports.com/history/results/champions/?sport=soccer",
  },
  { stat: "110′", label: "Shutout through two overtimes", detail: "7 saves in the 2024 state final", href: "https://tssaasports.com/event/results.cfm?id=126214" },
  { stat: "NCAA", label: "Division III goalkeeper", detail: "Maryville College · No. 1", href: "https://mcscots.com/sports/mens-soccer/roster/alon-biger/6503" },
  {
    stat: "2023",
    label: "State Cup All-Tournament Team",
    detail: "Tennessee State Soccer Association · 19U Div. 2",
    href: "https://www.tnsoccer.org/news/2023/11/29/fall-2023-all-tournament-teams/",
  },
];

export default async function HomePage() {
  const [profile, career, coaching, method, programs, booking, testimonials, venmo, locations] = await Promise.all([
    getProfile(),
    getPublicCareer(),
    getPublicCoaching(),
    getMethod(),
    getActivePrograms(),
    getBookingSettings(),
    getPublicTestimonials(),
    getVenmo(),
    getActiveLocations(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsOrganization",
        "@id": `${siteUrl()}/#business`,
        name: "AB1 Goalkeeping",
        url: siteUrl(),
        logo: `${siteUrl()}/brand/ab1-logo-transparent.png`,
        image: `${siteUrl()}/og-image.png`,
        sport: "Soccer",
        description: "Specialized goalkeeper training with Alon Biger.",
        telephone: profile.phoneE164,
        ...(profile.email ? { email: profile.email } : {}),
        founder: { "@id": `${siteUrl()}/#founder` },
        areaServed: ["Brentwood, TN", "Nashville, TN", "Franklin, TN", "Maryville, TN", "Knoxville, TN"].map((name) => ({ "@type": "City", name })),
        makesOffer: programs.map((p) => ({
          "@type": "Offer",
          name: p.name,
          price: (p.pricePerPlayerCents / 100).toFixed(2),
          priceCurrency: "USD",
          description: p.tagline ?? undefined,
        })),
        sameAs: [profile.instagram && `https://www.instagram.com/${profile.instagram}/`, profile.youtube].filter(Boolean),
      },
      {
        "@type": "Person",
        "@id": `${siteUrl()}/#founder`,
        name: profile.name,
        jobTitle: "Founder & Goalkeeper Coach",
        affiliation: { "@type": "CollegeOrUniversity", name: "Maryville College" },
        birthPlace: "Kfar Saba, Israel",
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* ------------------------------ HERO ------------------------------ */}
      <section className="relative isolate overflow-hidden bg-ink">
        <div className="stripe absolute inset-0 -z-10" aria-hidden />
        <div className="absolute -left-40 top-1/3 -z-10 h-[36rem] w-[36rem] rounded-full bg-volt/10 blur-[120px]" aria-hidden />
        <div
          className="pointer-events-none absolute -bottom-16 right-0 -z-10 select-none font-display text-[38vw] font-extrabold italic leading-none text-white/[0.025] md:text-[26vw]"
          aria-hidden
        >
          AB1
        </div>
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-28 sm:px-6 md:pt-32 lg:min-h-[100svh] lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <Reveal>
              <p className="eyebrow mb-5">Goalkeeper training · Tennessee</p>
              <h1 className="display text-[3.6rem] sm:text-8xl xl:text-[8.5rem]">
                Train with
                <br />
                purpose.
                <br />
                <span className="text-volt">Play with
                  <br />
                  confidence.</span>
              </h1>
              <p className="mt-7 max-w-lg text-lg text-white/80 md:text-xl">Specialized goalkeeper training with Alon Biger.</p>
              <div className="mt-9 flex flex-wrap gap-4">
                <Link href="/book" className="btn btn-primary !min-h-14 !px-8 !text-lg">
                  Book a Session
                </Link>
                <Link href="/about" className="btn btn-outline !min-h-14 !px-8 !text-lg">
                  Meet Your Coach
                </Link>
              </div>
              <p className="mt-8 text-sm text-mute">{profile.serviceAreas.join("  ·  ")}</p>
            </Reveal>
          </div>
          <div className="lg:col-span-6">
            <HeroArt heroImageUrl={profile.heroImageUrl} />
          </div>
        </div>
      </section>

      {/* --------------------------- HIGHLIGHTS --------------------------- */}
      <section aria-label="Career highlights" className="border-y border-line bg-coal">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((h, i) => (
            <li key={h.label} className={`lift group bg-coal ${i % 2 === 1 ? "border-l border-line" : ""} ${i >= 2 ? "border-t border-line lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
              {/* padding lives on the wrapper: its scroll animation makes it the
                  containing block for the stretched link */}
              <Reveal delay={i * 0.06} className="h-full p-6 sm:p-8">
                <p className="display text-5xl text-volt sm:text-6xl">{h.stat}</p>
                <p className="mt-2 font-semibold leading-snug">{h.label}</p>
                <p className="mt-1 text-sm text-mute">{h.detail}</p>
                <a
                  href={h.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stretched-link mt-3 inline-block text-xs font-semibold uppercase tracking-wider text-white/50 group-hover:text-volt"
                >
                  Official source ↗<span className="sr-only"> for {h.label}</span>
                </a>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------------------- MEET ALON --------------------------- */}
      {/* Side by side at every width: photo left, name + bio right. On phones the
          list and buttons drop below, full width. */}
      <Section id="meet-alon">
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-5 gap-y-8 sm:gap-x-8 lg:grid-cols-12 lg:items-center lg:gap-x-14 lg:gap-y-0">
          <Reveal className="lg:col-span-5 lg:row-span-2">
            <div className="relative">
              <div className="absolute -inset-1.5 -skew-y-2 rounded-xl bg-volt sm:-inset-3 sm:rounded-2xl" aria-hidden />
              <div className="relative overflow-hidden rounded-xl border border-line bg-paper sm:rounded-2xl">
                {profile.portraitImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.portraitImageUrl} alt={`${profile.name}, goalkeeper and founder of AB1 Goalkeeping`} className="aspect-[4/5] w-full object-cover" />
                ) : (
                  <Image
                    src="/brand/ab1-logo-transparent.webp"
                    alt="AB1 Goalkeeping illustration of Alon Biger making a diving save"
                    width={1208}
                    height={1138}
                    sizes="(min-width: 1024px) 480px, 40vw"
                    className="aspect-[4/5] w-full object-contain p-2 sm:p-6 lg:p-8"
                  />
                )}
              </div>
            </div>
          </Reveal>
          <div className="min-w-0 lg:col-span-7 lg:self-end">
            <p className="eyebrow mb-2 !text-[0.7rem] sm:mb-3 sm:!text-[0.85rem]">Meet your coach</p>
            <h2 className="display text-4xl sm:text-6xl md:text-7xl">
              Alon <span className="text-volt">Biger</span>
            </h2>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-white/85 sm:mt-6 sm:text-lg lg:mt-8 lg:text-xl">{profile.shortBio}</p>
          </div>
          <Reveal className="col-span-2 lg:col-span-7 lg:col-start-6 lg:self-start">
            <ul className="grid gap-3 sm:grid-cols-2 lg:mt-8">
              {[
                "Founder of AB1 Goalkeeping",
                "NCAA Division III goalkeeper — Maryville College",
                "2024 state runner-up goalkeeper — Ravenwood HS",
                "Played in Israel and the United States",
                "Semi-pro experience with Dream FC (NISA Nation)",
                "Soccer & goalkeeper camp coach",
              ].map((t) => (
                <li key={t} className="flex gap-3 text-white/85">
                  <span className="mt-2 h-1.5 w-3 shrink-0 -skew-x-12 bg-volt" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-4 lg:mt-10">
              <Link href="/about" className="btn btn-primary">
                Read Alon&apos;s story
              </Link>
              <Link href="/career" className="btn btn-outline">
                Playing career
              </Link>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* --------------------------- CAREER PATH -------------------------- */}
      <Section tone="coal" id="career">
        <SectionHeading
          eyebrow="Playing career"
          title={
            <>
              From Israel to <span className="text-volt">NCAA</span>
            </>
          }
          intro="Experience across youth, club, high school, collegiate and semi-pro soccer in two countries."
        />
        <ol className="relative grid gap-5 md:grid-cols-2 lg:grid-cols-5">
          {career.map((c, i) => {
            const top = c.achievements[0];
            return (
              <li key={c.id}>
                <Reveal delay={i * 0.06} className="h-full">
                  <Link href={`/career#${careerSlug(c.organization)}`} className="card lift group flex h-full flex-col p-6">
                    <span className="font-display text-sm font-bold uppercase tracking-widest text-mute">{c.periodLabel}</span>
                    <h3 className="display mt-2 text-3xl group-hover:text-volt">{c.organization}</h3>
                    <p className="mt-1 text-sm text-white/60">{c.level}</p>
                    {top && (
                      <p className="mt-4 flex-1 text-sm leading-relaxed text-white/80">
                        {top.text}
                        {top.status === "verified" && (
                          <span className="ml-2 align-middle">
                            <VerifiedBadge />
                          </span>
                        )}
                      </p>
                    )}
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ol>
        <div className="mt-10">
          <Link href="/career" className="btn btn-outline">
            View full career timeline
          </Link>
        </div>
      </Section>

      {/* ------------------------ COACHING EXPERIENCE ---------------------- */}
      <Section id="coaching">
        <SectionHeading eyebrow="Coaching experience" title={<>Coaching the next <span className="text-volt">No. 1</span></>} />
        <div className="grid gap-6 md:grid-cols-3">
          {coaching.map((c, i) => (
            <Reveal key={c.id} delay={i * 0.08} className="h-full">
              <Link href="/coaching" className="card lift group block h-full p-7">
                <p className="eyebrow">{c.role}</p>
                <h3 className="display mt-3 text-3xl group-hover:text-volt">{c.organization}</h3>
                {c.summary && <p className="mt-4 leading-relaxed text-white/75">{c.summary}</p>}
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ---------------------------- AB1 METHOD -------------------------- */}
      <Section tone="coal" id="method">
        <SectionHeading eyebrow="The AB1 Method" title={<>Six pillars of the <span className="text-volt">position</span></>} intro={method.intro} />
        <MethodGrid pillars={method.pillars} approved={method.approved} />
      </Section>

      {/* ----------------------------- TRAINING --------------------------- */}
      <Section id="training">
        <SectionHeading
          eyebrow="Training programs"
          title={
            <>
              Choose your <span className="text-volt">session</span>
            </>
          }
          intro={`All prices are per session. Training available in ${locations.map((l) => l.name).join(" and ")}, Tennessee.`}
        />
        <ProgramCards programs={programs} durationMinutes={booking.sessionDurationMinutes} />
        <PaymentNotice venmoUsername={venmo.username || undefined} className="mt-10" />
      </Section>

      {/* --------------------------- TESTIMONIALS ------------------------- */}
      {testimonials.length > 0 && (
        <Section tone="coal" id="testimonials">
          <SectionHeading eyebrow="Testimonials" title="What families say" />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="card lift p-7">
                <blockquote className="text-lg leading-relaxed text-white/90">“{t.quote}”</blockquote>
                <figcaption className="mt-5 text-sm font-semibold uppercase tracking-wider text-volt">{t.attribution}</figcaption>
              </figure>
            ))}
          </div>
        </Section>
      )}

      <BookingCta />

      {/* ------------------------------ CONTACT --------------------------- */}
      <Section id="contact">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Get in touch" title={<>Talk to <span className="text-volt">Alon</span></>} intro="Questions about training, availability, camps or club partnerships? Reach out directly." />
          </div>
          <div className="lg:col-span-7">
            <ContactCards profile={profile} />
            <Link href="/contact" className="btn btn-outline mt-6">
              Send a message
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
