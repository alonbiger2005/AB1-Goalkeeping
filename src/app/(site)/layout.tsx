import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getAnnouncement, getProfile } from "@/lib/content";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [profile, announcement] = await Promise.all([getProfile(), getAnnouncement()]);
  return (
    <>
      <SiteHeader announcement={announcement} />
      <main id="main">{children}</main>
      <SiteFooter profile={profile} />
    </>
  );
}
