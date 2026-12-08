import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { formatUSD, playerRange } from "@/lib/pricing";

type Program = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  focus: string[];
  pricePerPlayerCents: number;
  minPlayers: number;
  maxPlayers: number;
};

export function ProgramCards({ programs, durationMinutes, detailed = false }: { programs: Program[]; durationMinutes: number | null; detailed?: boolean }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {programs.map((p, i) => {
        const featured = p.slug === "individual";
        return (
          <Reveal key={p.id} delay={i * 0.08}>
            <article
              className={`lift group flex h-full flex-col overflow-hidden rounded-2xl border p-7 ${
                featured ? "border-volt bg-coal shadow-[0_0_0_1px_rgba(196,242,0,0.4),0_30px_80px_-30px_rgba(196,242,0,0.35)]" : "border-line bg-coal"
              }`}
            >
              {/* Whole card books this program (the slanted button clip can't host a stretched link).
                  Hidden from assistive tech: the visible button below is the accessible link. */}
              <Link href={`/book?program=${p.slug}`} className="absolute inset-0 z-[1] rounded-2xl" aria-hidden tabIndex={-1} />
              {featured && (
                <span className="absolute right-5 top-5 rounded-full bg-volt px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink">Most personal</span>
              )}
              <p className="eyebrow">{playerRange(p)}</p>
              <h3 className="display mt-3 text-4xl transition-colors group-hover:text-volt">{p.name}</h3>
              {p.tagline && <p className="mt-2 text-white/60">{p.tagline}</p>}
              <div className="mt-6 flex items-end gap-2">
                <span className="display text-7xl text-volt">{formatUSD(p.pricePerPlayerCents)}</span>
                <span className="pb-2 text-sm text-white/60">
                  {p.maxPlayers > 1 ? "per goalkeeper" : "per session"}
                  <br />
                  {p.maxPlayers > 1 ? "per session" : ""}
                </span>
              </div>
              {durationMinutes ? <p className="mt-1 text-sm text-white/50">{durationMinutes}-minute session</p> : null}
              {detailed && p.description && <p className="mt-6 leading-relaxed text-white/75">{p.description}</p>}
              <ul className="mt-6 space-y-2.5 text-white/85">
                {p.focus.map((f) => (
                  <li key={f} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-3 shrink-0 -skew-x-12 bg-volt" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8">
                <Link href={`/book?program=${p.slug}`} className={`btn above-stretch w-full ${featured ? "btn-primary" : "btn-outline"}`}>
                  Book {p.name.replace(" Training", "")}
                </Link>
              </div>
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}

export function MethodGrid({ pillars, approved, light = false }: { pillars: { title: string; description: string }[]; approved: boolean; light?: boolean }) {
  return (
    <>
      <ol className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {pillars.map((p, i) => (
          <li key={p.title} className={`lift group p-7 ${light ? "bg-white text-ink" : "bg-coal"}`}>
            <Reveal delay={i * 0.05}>
              <span className="display text-6xl text-volt/90 transition-colors group-hover:text-volt" aria-hidden>
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="display mt-3 text-3xl">{p.title}</h3>
              <p className={`mt-3 leading-relaxed ${light ? "text-ink/70" : "text-white/70"}`}>{p.description}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      {!approved && <p className="mt-4 text-sm text-mute">Proposed training framework — final coaching philosophy to be confirmed by Alon.</p>}
    </>
  );
}

export function BookingCta() {
  return (
    <section className="relative overflow-hidden bg-volt text-ink">
      <div className="absolute inset-0 opacity-[0.07] [background:repeating-linear-gradient(-55deg,#000_0_14px,transparent_14px_28px)]" aria-hidden />
      <div className="relative mx-auto flex max-w-7xl flex-col items-start gap-10 px-4 py-20 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <p className="font-display text-lg font-bold uppercase tracking-[0.2em]">Book → Train → Pay</p>
          <h2 className="display mt-3 text-6xl md:text-8xl">Ready to train?</h2>
          <p className="mt-4 max-w-xl text-lg text-ink/75">
            Book a session in minutes. No payment up front — payment is collected after your training session via Venmo / Zelle.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/book" className="btn btn-dark !min-h-14 !px-8 !text-lg">
            Book a Session
          </Link>
          <Link href="/contact" className="btn !min-h-14 border-2 border-ink !px-8 !text-lg [clip-path:none] hover:bg-ink hover:text-volt">
            Ask a Question
          </Link>
        </div>
      </div>
    </section>
  );
}

type Profile = { name: string; email: string; phoneDisplay: string; phoneE164: string; instagram: string };

export function ContactCards({ profile }: { profile: Profile }) {
  const items = [
    profile.email && { label: "Email", value: profile.email, href: `mailto:${profile.email}`, icon: "M3 6h18v12H3zM3 6l9 7 9-7" },
    { label: "Call", value: profile.phoneDisplay, href: `tel:${profile.phoneE164}`, icon: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" },
    { label: "Text", value: profile.phoneDisplay, href: `sms:${profile.phoneE164}`, icon: "M4 5h16v11H8l-4 4z" },
    profile.instagram && {
      label: "Instagram",
      value: `@${profile.instagram}`,
      href: `https://www.instagram.com/${profile.instagram}/`,
      icon: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm5.5-1.5h.01",
    },
  ].filter(Boolean) as { label: string; value: string; href: string; icon: string }[];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((it) => (
        <a
          key={it.label}
          href={it.href}
          {...(it.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="card lift group flex items-center gap-4 p-5"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-volt/10 text-volt group-hover:bg-volt group-hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              <path d={it.icon} />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-wider text-mute">{it.label}</span>
            <span className="block break-all font-semibold text-white">{it.value}</span>
          </span>
        </a>
      ))}
    </div>
  );
}

export function PaymentNotice({ venmoUsername, className = "" }: { venmoUsername?: string; className?: string }) {
  return (
    <div className={`flex gap-4 rounded-xl border border-volt/40 bg-volt/[0.07] p-5 ${className}`}>
      <span className="display text-3xl text-volt" aria-hidden>
        $
      </span>
      <div>
        <p className="font-semibold text-white">Payment is collected after your training session via Venmo / Zelle.</p>
        <p className="mt-1 text-sm text-white/70">
          No payment or card details are needed to book.{" "}
          {venmoUsername ? (
            <>
              Venmo: <strong className="text-white">@{venmoUsername}</strong>
            </>
          ) : (
            "Venmo / Zelle details are shared once your session is confirmed."
          )}
        </p>
      </div>
    </div>
  );
}
