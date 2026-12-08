import Image from "next/image";
import Link from "next/link";
import { NAV } from "./nav";

type Profile = { name: string; email: string; phoneDisplay: string; phoneE164: string; instagram: string; youtube: string; serviceAreas: string[] };

export function SiteFooter({ profile }: { profile: Profile }) {
  return (
    <footer className="border-t border-line bg-coal text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <Image src="/brand/ab1-logo-dark-bg.webp" alt="AB1 Goalkeeping logo" width={1226} height={1156} className="h-auto w-48" />
          <p className="display mt-6 text-3xl">
            Train with purpose.
            <br />
            <span className="text-volt">Play with confidence.</span>
          </p>
        </div>
        <div className="md:col-span-3">
          <h2 className="eyebrow mb-4">Explore</h2>
          <ul className="space-y-2 text-white/80">
            {[{ href: "/", label: "Home" }, ...NAV, { href: "/book", label: "Book a Session" }].map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-volt">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="md:col-span-4">
          <h2 className="eyebrow mb-4">Contact</h2>
          <ul className="space-y-3 text-white/80">
            <li className="font-semibold text-white">{profile.name} — Founder, AB1 Goalkeeping</li>
            {profile.email && (
              <li>
                <a href={`mailto:${profile.email}`} className="break-all hover:text-volt">
                  {profile.email}
                </a>
              </li>
            )}
            <li>
              <a href={`tel:${profile.phoneE164}`} className="hover:text-volt">
                {profile.phoneDisplay}
              </a>
              <span className="mx-2 text-white/30">·</span>
              <a href={`sms:${profile.phoneE164}`} className="hover:text-volt">
                Text
              </a>
            </li>
            {profile.instagram && (
              <li>
                <a href={`https://www.instagram.com/${profile.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:text-volt">
                  Instagram @{profile.instagram}
                </a>
              </li>
            )}
            {profile.youtube && (
              <li>
                <a href={profile.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-volt">
                  YouTube highlights
                </a>
              </li>
            )}
            <li className="pt-2 text-sm text-mute">Training areas: {profile.serviceAreas.join(" · ")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-mute sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} AB1 Goalkeeping. All rights reserved.</p>
          <p className="flex gap-4">
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <span>Payment after training via Venmo / Zelle · No online checkout</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
