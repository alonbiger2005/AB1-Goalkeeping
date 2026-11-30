import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BookingCta } from "@/components/site/blocks";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero, Section, SectionHeading } from "@/components/ui/Section";
import { getProfile, getPublicCareer, getPublicMedia } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "About Alon Biger",
  description:
    "Meet Alon Biger — founder of AB1 Goalkeeping, NCAA Division III goalkeeper at Maryville College, and starting goalkeeper on Ravenwood's 2024 TSSAA Class AAA state runner-up team.",
  alternates: { canonical: "/about" },
};

const FACTS = [
  ["Position", "Goalkeeper"],
  ["Born", "Kfar Saba, Israel"],
  ["Hometown", "Brentwood, Tennessee"],
  ["College", "Maryville College (NCAA D-III)"],
  ["Jersey", "No. 1"],
  ["Coaching", "Founder, AB1 Goalkeeping"],
];

export default async function AboutPage() {
  const [profile, career, media] = await Promise.all([getProfile(), getPublicCareer(), getPublicMedia()]);
  const featuredVideo = media.find((m) => m.kind === "video" && m.embedUrl);
  return (
    <>
      <PageHero
        eyebrow="About Alon"
        title={
          <>
            Goalkeeper. Coach. <span className="text-volt">Founder.</span>
          </>
        }
        intro={profile.shortBio}
      />
      <Section>
        <div className="grid gap-14 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-line bg-paper sm:max-w-sm lg:max-w-none">
                {profile.portraitImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.portraitImageUrl} alt={`Portrait of ${profile.name}`} className="aspect-[4/5] w-full object-cover" />
                ) : (
                  <Image
                    src="/brand/ab1-logo-transparent.webp"
                    alt="AB1 Goalkeeping illustration of Alon Biger making a diving save"
                    width={1208}
                    height={1138}
                    className="aspect-square w-full object-contain p-6"
                  />
                )}
              </div>
              <dl className="card mt-6 divide-y divide-line">
                {FACTS.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-5 py-3.5 text-sm">
                    <dt className="text-mute">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
          <div className="lg:col-span-8">
            <SectionHeading eyebrow="The journey" title={<>From Kfar Saba <span className="text-volt">to the No. 1 shirt</span></>} />
            <div className="prose-ab1 text-lg">
              {profile.bio.map((p, i) => (
                <Reveal key={i}>
                  <p>{p}</p>
                </Reveal>
              ))}
            </div>

            <h3 className="display mt-14 text-4xl">Career path</h3>
            <ol className="mt-6 border-l-2 border-line">
              {career.map((c) => (
                <li key={c.id} className="relative pb-8 pl-8 last:pb-0">
                  <span className="absolute -left-[9px] top-1.5 h-4 w-4 rotate-45 border-2 border-volt bg-ink" aria-hidden />
                  <p className="font-display text-sm font-bold uppercase tracking-widest text-mute">
                    {c.periodLabel} · {c.country}
                  </p>
                  <p className="display mt-1 text-2xl">{c.organization}</p>
                  <p className="text-white/70">{c.level}</p>
                </li>
              ))}
            </ol>

            {featuredVideo && (
              <div className="mt-14">
                <h3 className="display text-4xl">Highlights</h3>
                <div className="mt-6 aspect-video overflow-hidden rounded-2xl border border-line">
                  <iframe
                    src={featuredVideo.embedUrl!}
                    title={featuredVideo.title}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}

            <div className="mt-14 flex flex-wrap gap-4">
              <Link href="/career" className="btn btn-primary">
                Full playing career
              </Link>
              <Link href="/coaching" className="btn btn-outline">
                Coaching experience
              </Link>
            </div>
          </div>
        </div>
      </Section>
      <BookingCta />
    </>
  );
}
