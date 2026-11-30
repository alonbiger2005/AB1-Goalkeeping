import type { Metadata } from "next";
import { BookingCta, MethodGrid } from "@/components/site/blocks";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero, Section, SectionHeading } from "@/components/ui/Section";
import { getMethod, getPublicCoaching } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Coaching Experience",
  description:
    "Alon Biger's goalkeeper coaching experience — AB1 Goalkeeping private training, Maryville College soccer camps and the Centennial High School goalkeeper camp — plus the AB1 Method.",
  alternates: { canonical: "/coaching" },
};

export default async function CoachingPage() {
  const [coaching, method] = await Promise.all([getPublicCoaching(), getMethod()]);
  return (
    <>
      <PageHero
        eyebrow="Coaching"
        title={
          <>
            Developing <span className="text-volt">goalkeepers</span>
          </>
        }
        intro="Goalkeeping is a specialist position. AB1 Goalkeeping gives young keepers dedicated, position-specific coaching from someone who plays the position at the collegiate level."
      />
      <Section>
        <div className="space-y-6">
          {coaching.map((c, i) => (
            <Reveal key={c.id}>
              <article className="card lift grid gap-6 p-7 md:grid-cols-12 md:p-10">
                <div className="md:col-span-1">
                  <span className="display text-6xl text-volt">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <div className="md:col-span-5">
                  <p className="eyebrow">{c.role}</p>
                  <h2 className="display mt-2 text-4xl md:text-5xl">{c.organization}</h2>
                  {c.periodLabel && <p className="mt-2 text-sm uppercase tracking-wider text-mute">{c.periodLabel}</p>}
                </div>
                <div className="md:col-span-6">
                  {c.summary && <p className="text-lg leading-relaxed text-white/85">{c.summary}</p>}
                  {c.highlights.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {c.highlights.map((h) => (
                        <li key={h} className="rounded-full border border-line bg-ink px-3 py-1.5 text-sm text-white/80">
                          {h}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </Section>
      <Section tone="coal" id="method">
        <SectionHeading
          eyebrow="The AB1 Method"
          title={
            <>
              Built around the <span className="text-volt">whole goalkeeper</span>
            </>
          }
          intro={method.intro}
        />
        <MethodGrid pillars={method.pillars} approved={method.approved} />
      </Section>
      <BookingCta />
    </>
  );
}
