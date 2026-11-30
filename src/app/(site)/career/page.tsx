import type { Metadata } from "next";
import { BookingCta } from "@/components/site/blocks";
import { CareerTimeline } from "@/components/site/CareerTimeline";
import { PageHero, Section } from "@/components/ui/Section";
import { getPublicCareer, getPublicMedia } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Playing Career",
  description:
    "Alon Biger's goalkeeper career: youth soccer in Israel, Tennessee Soccer Club, Ravenwood High School (2024 TSSAA Class AAA runner-up), Maryville College (NCAA D-III) and Dream FC.",
  alternates: { canonical: "/career" },
};

export default async function CareerPage() {
  const [career, media] = await Promise.all([getPublicCareer(), getPublicMedia()]);
  const videos = media.filter((m) => m.kind === "video" && m.embedUrl).map((m) => ({ id: m.id, title: m.title, embedUrl: m.embedUrl!, category: m.category }));
  return (
    <>
      <PageHero
        eyebrow="Playing career"
        title={
          <>
            Two countries. <span className="text-volt">Every level.</span>
          </>
        }
        intro="A chronological look at Alon's goalkeeper career. Achievements marked Verified link to the official source."
      />
      <Section>
        <CareerTimeline entries={career} videos={videos} />
        <p className="mt-12 max-w-3xl text-sm text-mute">
          Statistics and awards are shown only when confirmed by an official source (TSSAA, Tennessee State Soccer Association, Maryville College Athletics, league
          sites). Other details are provided by Alon. Team names and marks belong to their respective organizations; no endorsement is implied.
        </p>
      </Section>
      <BookingCta />
    </>
  );
}
