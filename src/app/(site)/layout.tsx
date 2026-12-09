import Script from "next/script";
import { SamePageTop } from "@/components/site/SamePageTop";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getActiveLocations, getActivePrograms, getAnnouncement, getBookingSettings, getPolicies, getProfile, getPublicCareer, getPublicCoaching } from "@/lib/content";
import { assistantFaqs, bookingFaqs } from "@/lib/faq";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [profile, announcement, programs, locations, settings, policies, career, coaching] = await Promise.all([
    getProfile(),
    getAnnouncement(),
    getActivePrograms(),
    getActiveLocations(),
    getBookingSettings(),
    getPolicies(),
    getPublicCareer(),
    getPublicCoaching(),
  ]);
  // The assistant runs offline (no AI): it answers from the site's own FAQ and published About /
  // Career / Coaching content, and quotes prices only from the live programs.
  const faq = assistantFaqs({ booking: bookingFaqs({ programs, locations, settings, policies }), profile, career, coaching });
  const assistantConfig = {
    programs: programs.map((p) => ({ slug: p.slug, name: p.name, price: p.pricePerPlayerCents, min: p.minPlayers, max: p.maxPlayers })),
    phone: profile.phoneDisplay,
    faq: faq.map((f) => ({ label: f.label, match: f.match, answer: f.a, chips: f.links })),
  };
  return (
    <>
      <SiteHeader announcement={announcement} />
      <main id="main">{children}</main>
      <SiteFooter profile={profile} />
      <SamePageTop />
      {/* Site assistant (bottom-right chat): plain JS module in public/assistant; it loads assistant.css itself — see docs/ASSISTANT.md */}
      <script
        id="site-assistant-config"
        dangerouslySetInnerHTML={{ __html: `window.siteAssistantConfig=${JSON.stringify(assistantConfig).replace(/</g, "\\u003c")};` }}
      />
      <Script src="/assistant/assistant.js" strategy="lazyOnload" />
    </>
  );
}
