import Script from "next/script";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getActivePrograms, getAnnouncement, getProfile } from "@/lib/content";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [profile, announcement, programs] = await Promise.all([getProfile(), getAnnouncement(), getActivePrograms()]);
  // The assistant quotes prices only from the live programs (never hardcoded).
  const assistantConfig = {
    programs: programs.map((p) => ({ slug: p.slug, name: p.name, price: p.pricePerPlayerCents, min: p.minPlayers, max: p.maxPlayers })),
  };
  return (
    <>
      <SiteHeader announcement={announcement} />
      <main id="main">{children}</main>
      <SiteFooter profile={profile} />
      {/* Site assistant (bottom-right chat): plain JS module in public/assistant; it loads assistant.css itself — see docs/ASSISTANT.md */}
      <script
        id="site-assistant-config"
        dangerouslySetInnerHTML={{ __html: `window.siteAssistantConfig=${JSON.stringify(assistantConfig).replace(/</g, "\\u003c")};` }}
      />
      <Script src="/assistant/assistant.js" strategy="lazyOnload" />
    </>
  );
}
