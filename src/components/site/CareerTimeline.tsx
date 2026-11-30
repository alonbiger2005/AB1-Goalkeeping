"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { VerifiedBadge } from "@/components/ui/Section";

type Entry = {
  id: string;
  verification: string;
  organization: string;
  team: string | null;
  periodLabel: string;
  country: string | null;
  level: string | null;
  position: string;
  summary: string | null;
  logoUrl: string | null;
  achievements: { text: string; status: string; sourceUrl?: string }[];
  stats: { label: string; value: string; context?: string; sourceUrl?: string }[];
  sources: { label: string; url: string }[];
};
type Video = { id: string; title: string; embedUrl: string; category: string };

/** Interactive timeline: rail of stages + detail panel; deep-linkable via #id. */
export function CareerTimeline({ entries, videos }: { entries: Entry[]; videos: Video[] }) {
  // Open on the most recent stage backed by official sources.
  const [active, setActive] = useState(([...entries].reverse().find((e) => e.verification === "verified") ?? entries[entries.length - 1])?.id);
  const reduce = useReducedMotion();
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (entries.some((e) => e.id === id)) setActive(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [entries]);
  const entry = entries.find((e) => e.id === active) ?? entries[0];
  if (!entry) return <p className="text-white/70">Career details are coming soon.</p>;
  const idx = entries.indexOf(entry);

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <ol className="relative flex gap-3 overflow-x-auto pb-3 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l-2 lg:border-line lg:pb-0" role="tablist" aria-label="Career stages">
          {entries.map((e) => {
            const on = e.id === entry.id;
            return (
              <li key={e.id} id={e.id} role="presentation" className="shrink-0 scroll-mt-28 lg:relative lg:pl-8">
                <span
                  className={`absolute -left-[9px] top-6 hidden h-4 w-4 rotate-45 border-2 transition-colors lg:block ${on ? "border-volt bg-volt" : "border-line bg-ink"}`}
                  aria-hidden
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="career-panel"
                  onClick={() => {
                    setActive(e.id);
                    history.replaceState(null, "", `#${e.id}`);
                  }}
                  className={`w-60 rounded-xl border px-5 py-4 text-left transition-colors lg:w-full lg:border-transparent ${
                    on ? "border-volt bg-coal lg:border-line" : "border-line hover:bg-coal/60"
                  }`}
                >
                  <span className="block font-display text-xs font-bold uppercase tracking-widest text-mute">{e.periodLabel}</span>
                  <span className={`display mt-1 block text-2xl ${on ? "text-volt" : ""}`}>{e.organization}</span>
                  <span className="mt-0.5 block text-sm text-white/60">{e.country}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="lg:col-span-8" id="career-panel" role="tabpanel" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.article
            key={entry.id}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="card overflow-hidden"
          >
            <header className="relative border-b border-line bg-ink/40 p-7 md:p-9">
              <div className="stripe absolute inset-0" aria-hidden />
              <div className="relative flex items-start gap-5">
                {entry.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={entry.logoUrl} alt={`${entry.organization} logo`} className="h-16 w-16 rounded-lg bg-white object-contain p-1" />
                )}
                <div>
                  <p className="eyebrow">
                    Stage {idx + 1} of {entries.length} · {entry.periodLabel}
                  </p>
                  <h2 className="display mt-2 text-5xl md:text-6xl">{entry.organization}</h2>
                  {entry.team && <p className="mt-2 text-lg text-white/80">{entry.team}</p>}
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
                    {[entry.position, entry.level, entry.country].filter(Boolean).map((t) => (
                      <span key={t} className="rounded-full border border-line bg-ink px-3 py-1 text-white/80">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </header>
            <div className="space-y-9 p-7 md:p-9">
              {entry.summary && <p className="text-lg leading-relaxed text-white/85">{entry.summary}</p>}

              {entry.stats.length > 0 && (
                <div>
                  <h3 className="eyebrow mb-4">Statistics</h3>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {entry.stats.map((s) => (
                      <li key={s.label} className="rounded-xl border border-line bg-ink p-4">
                        <span className="display block text-4xl text-volt">{s.value}</span>
                        <span className="mt-1 block text-sm font-semibold">{s.label}</span>
                        {s.context && <span className="mt-0.5 block text-xs text-mute">{s.context}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {entry.achievements.length > 0 && (
                <div>
                  <h3 className="eyebrow mb-4">Highlights & accomplishments</h3>
                  <ul className="space-y-3">
                    {entry.achievements.map((a) => (
                      <li key={a.text} className="flex flex-wrap items-start gap-x-3 gap-y-1">
                        <span className="mt-2.5 h-1.5 w-3 shrink-0 -skew-x-12 bg-volt" aria-hidden />
                        <span className="flex-1 leading-relaxed text-white/90">{a.text}</span>
                        {a.status === "verified" && <VerifiedBadge href={a.sourceUrl} />}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {videos.length > 0 && idx === entries.length - 1 && (
                <div>
                  <h3 className="eyebrow mb-4">Highlight video</h3>
                  <div className="aspect-video overflow-hidden rounded-xl border border-line">
                    <iframe src={videos[0].embedUrl} title={videos[0].title} loading="lazy" allowFullScreen className="h-full w-full" />
                  </div>
                </div>
              )}

              {entry.sources.length > 0 && (
                <div>
                  <h3 className="eyebrow mb-3">Sources</h3>
                  <ul className="flex flex-wrap gap-2">
                    {entry.sources.map((s) => (
                      <li key={s.url}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block rounded-full border border-line px-3 py-1.5 text-sm text-white/75 hover:border-volt hover:text-volt"
                        >
                          {s.label} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <footer className="flex justify-between border-t border-line p-4">
              <button type="button" className="btn btn-outline !min-h-10 !text-sm" disabled={idx === 0} onClick={() => setActive(entries[idx - 1].id)}>
                ← Previous
              </button>
              <button type="button" className="btn btn-outline !min-h-10 !text-sm" disabled={idx === entries.length - 1} onClick={() => setActive(entries[idx + 1].id)}>
                Next →
              </button>
            </footer>
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
