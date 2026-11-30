import type { Metadata } from "next";
import { MediaGallery } from "@/components/site/MediaGallery";
import { PageHero, Section } from "@/components/ui/Section";
import { CATEGORY_LABELS, getProfile, getPublicMedia } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Media & Highlights",
  description: "Goalkeeper highlights, playing career, training and camp media from Alon Biger and AB1 Goalkeeping.",
  alternates: { canonical: "/media" },
};

export default async function MediaPage() {
  const [media, profile] = await Promise.all([getPublicMedia(), getProfile()]);
  return (
    <>
      <PageHero
        eyebrow="Media"
        title={
          <>
            Saves, sessions & <span className="text-volt">stories</span>
          </>
        }
        intro="Highlights from Alon's playing career, training sessions, camps and international soccer."
      />
      <Section>
        {media.length ? (
          <MediaGallery
            items={media.map((m) => ({ id: m.id, title: m.title, kind: m.kind, url: m.url, embedUrl: m.embedUrl, alt: m.alt, credit: m.credit, category: m.category }))}
            labels={CATEGORY_LABELS}
          />
        ) : (
          <div className="card stripe mx-auto max-w-2xl p-10 text-center">
            <p className="display text-4xl">Gallery coming soon</p>
            <p className="mt-4 text-white/70">New photos and highlight videos are being prepared.</p>
            {profile.youtube && (
              <a href={profile.youtube} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-8">
                Watch highlights on YouTube
              </a>
            )}
          </div>
        )}
      </Section>
    </>
  );
}
