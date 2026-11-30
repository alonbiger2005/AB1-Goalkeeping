import type { ReactNode } from "react";

export function Section({
  id,
  children,
  className = "",
  tone = "ink",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  tone?: "ink" | "coal" | "paper" | "volt";
}) {
  const tones = {
    ink: "bg-ink text-white",
    coal: "bg-coal text-white",
    paper: "bg-paper text-ink",
    volt: "bg-volt text-ink",
  } as const;
  return (
    <section id={id} className={`${tones[tone]} relative scroll-mt-20 ${className}`}>
      <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "left",
  dark = true,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: "left" | "center";
  dark?: boolean;
}) {
  return (
    <div className={`mb-12 max-w-3xl ${align === "center" ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className={`eyebrow mb-3 ${dark ? "" : "!text-ink/70"}`}>{eyebrow}</p>}
      <h2 className="display text-5xl sm:text-6xl md:text-7xl">{title}</h2>
      {intro && <p className={`mt-5 text-lg leading-relaxed ${dark ? "text-white/70" : "text-ink/70"}`}>{intro}</p>}
    </div>
  );
}

export function PageHero({ eyebrow, title, intro, children }: { eyebrow: string; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-ink">
      <div className="stripe absolute inset-0" aria-hidden />
      <div className="absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-volt/10 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-32 sm:px-6 md:pb-20 md:pt-40 lg:px-8">
        <p className="eyebrow mb-4">{eyebrow}</p>
        <h1 className="display max-w-5xl text-6xl sm:text-7xl md:text-8xl">{title}</h1>
        {intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75 md:text-xl">{intro}</p>}
        {children}
      </div>
    </section>
  );
}

export function VerifiedBadge({ href, stretch = false }: { href?: string; stretch?: boolean }) {
  const inner = (
    <span className="inline-flex items-center gap-1 rounded-full border border-volt/40 bg-volt/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-volt">
      <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden fill="currentColor">
        <path d="M6.5 11.2 3.3 8l1.1-1.1 2.1 2.1 5.1-5.1L12.7 5z" />
      </svg>
      Verified
    </span>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" title="View official source" className={`shrink-0 hover:opacity-80 ${stretch ? "stretched-link" : ""}`}>
      {inner}
      <span className="sr-only"> (opens official source)</span>
    </a>
  ) : (
    inner
  );
}
