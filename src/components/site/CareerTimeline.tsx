"use client";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { VerifiedBadge } from "@/components/ui/Section";
import { careerSlug } from "@/lib/slug";
import { VideoEmbed } from "./VideoEmbed";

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
  stats: {
    label: string;
    value: string;
    context?: string;
    sourceUrl?: string;
  }[];
  sources: { label: string; url: string }[];
  media: {
    id: string;
    kind: string;
    title: string;
    url: string | null;
    embedUrl: string | null;
    alt: string;
    credit: string | null;
    sourceUrl: string | null;
  }[];
};

/** Interactive timeline: rail of stages + detail panel; deep-linkable via #id. */
export function CareerTimeline({ entries }: { entries: Entry[] }) {
  // Open on the most recent stage backed by official sources.
  const [active, setActive] = useState(
    (
      [...entries].reverse().find((e) => e.verification === "verified") ??
      entries[entries.length - 1]
    )?.id,
  );
  const [zoom, setZoom] = useState<{
    url: string;
    alt: string;
    credit: string | null;
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (zoom) dialog.current?.showModal();
    else dialog.current?.close();
  }, [zoom]);
  useEffect(() => {
    // Links use readable anchors (#tennessee-soccer-club); older links used the entry id.
    const fromHash = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      const hit = entries.find((e) => e.id === h || careerSlug(e.organization) === h);
      if (hit) setActive(hit.id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [entries]);
  const railRef = useRef<HTMLOListElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const tab = rail?.querySelector<HTMLElement>(`[data-stage="${active}"]`);
    if (!rail || !tab || rail.scrollWidth <= rail.clientWidth) return;
    const left = tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2;
    rail.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [active]);
  const entry = entries.find((e) => e.id === active) ?? entries[0];
  if (!entry)
    return <p className="text-white/70">Career details are coming soon.</p>;
  const idx = entries.indexOf(entry);

  /** Select a stage, keep its tab visible in the rail, and bring the panel into view when needed. */
  const select = (
    i: number,
    opts: { focusTab?: boolean; revealPanel?: boolean } = {},
  ) => {
    const target = entries[(i + entries.length) % entries.length];
    if (!target) return;
    setActive(target.id);
    history.replaceState(null, "", `#${careerSlug(target.organization)}`);
    requestAnimationFrame(() => {
      const tab = railRef.current?.querySelector<HTMLButtonElement>(
        `[data-stage="${target.id}"]`,
      );
      tab?.scrollIntoView({
        block: "nearest",
        inline: "center",
        behavior: "smooth",
      });
      if (opts.focusTab) tab?.focus({ preventScroll: true });
      const panel = panelRef.current;
      if (opts.revealPanel && panel) {
        const top = panel.getBoundingClientRect().top;
        // Only scroll when the start of the new panel isn't comfortably on screen.
        if (top < 72 || top > window.innerHeight * 0.6)
          panel.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });
  };
  const onRailKey = (ev: ReactKeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowRight: idx + 1,
      ArrowDown: idx + 1,
      ArrowLeft: idx - 1,
      ArrowUp: idx - 1,
      Home: 0,
      End: entries.length - 1,
    };
    if (!(ev.key in keys)) return;
    ev.preventDefault();
    select(keys[ev.key], { focusTab: true });
  };

  return (
    <div className="relative grid grid-cols-1 gap-10 lg:grid-cols-12">
      {/* One anchor per stage at the top of the timeline: a link to /career#<stage> scrolls here
          (below the sticky header) with that stage selected, so its card is in view. */}
      {entries.flatMap((e) => [careerSlug(e.organization), e.id]).map((a) => (
        <span key={a} id={a} className="pointer-events-none absolute left-0 top-0 h-px w-px scroll-mt-24 md:scroll-mt-28" aria-hidden />
      ))}
      <div className="min-w-0 lg:col-span-4">
        <p
          className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mute lg:hidden"
          aria-hidden
        >
          Tap a stage · swipe for more <span className="text-volt">→</span>
        </p>
        <div className="relative -mx-4 sm:mx-0">
          <ol
            ref={railRef}
            onKeyDown={onRailKey}
            className="relative flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-2 [scrollbar-width:thin] sm:px-0 lg:snap-none lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l-2 lg:border-line lg:px-0 lg:pb-0"
            role="tablist"
            aria-label="Career stages"
          >
            {entries.map((e) => {
              const on = e.id === entry.id;
              return (
                <li
                  key={e.id}
                  role="presentation"
                  className="shrink-0 snap-center lg:relative lg:pl-8"
                >
                  <span
                    className={`absolute -left-[9px] top-6 hidden h-4 w-4 rotate-45 border-2 transition-colors lg:block ${on ? "border-volt bg-volt" : "border-line bg-ink"}`}
                    aria-hidden
                  />
                  <button
                    type="button"
                    role="tab"
                    data-stage={e.id}
                    aria-selected={on}
                    aria-controls="career-panel"
                    tabIndex={on ? 0 : -1}
                    onClick={() =>
                      select(entries.indexOf(e), {
                        revealPanel: window.matchMedia("(max-width: 1023px)")
                          .matches,
                      })
                    }
                    className={`lift group w-56 cursor-pointer rounded-xl border px-5 py-4 text-left sm:w-60 lg:w-full ${
                      on
                        ? "border-volt bg-coal shadow-[inset_3px_0_0_0_var(--color-volt)] lg:border-line"
                        : "border-line hover:border-white/40 hover:bg-coal/70 lg:border-transparent"
                    }`}
                  >
                    <span className="block font-display text-xs font-bold uppercase tracking-widest text-mute">
                      {e.periodLabel}
                    </span>
                    <span
                      className={`display mt-1 block text-2xl transition-colors ${on ? "text-volt" : "group-hover:text-volt"}`}
                    >
                      {e.organization}
                    </span>
                    <span className="mt-0.5 block text-sm text-white/60">
                      {e.country}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {/* edge fades hint that the rail scrolls sideways on phones */}
          <span
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-ink to-transparent lg:hidden"
            aria-hidden
          />
        </div>
      </div>

      <div
        ref={panelRef}
        className="min-w-0 scroll-mt-24 lg:col-span-8"
        id="career-panel"
        role="tabpanel"
        aria-live="polite"
      >
        {/* initial={false}: the first panel renders identically on server and client;
            MotionConfig reducedMotion="user" drops the slide for reduced-motion users. */}
        <MotionConfig reducedMotion="user">
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={entry.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="card overflow-hidden"
            >
              <header className="relative border-b border-line bg-ink/40 p-7 md:p-9">
                <div className="stripe absolute inset-0" aria-hidden />
                <div className="relative flex items-start justify-between gap-5">
                  <div className="min-w-0">
                    <p className="eyebrow">
                      Stage {idx + 1} of {entries.length} · {entry.periodLabel}
                    </p>
                    <h2 className="display mt-2 text-5xl md:text-6xl">
                      {entry.organization}
                    </h2>
                    {entry.team && (
                      <p className="mt-2 text-lg text-white/80">{entry.team}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
                      {[entry.position, entry.level, entry.country]
                        .filter(Boolean)
                        .map((t) => (
                          <span
                            key={t}
                            className="rounded-full border border-line bg-ink px-3 py-1 text-white/80"
                          >
                            {t}
                          </span>
                        ))}
                    </div>
                  </div>
                  {entry.logoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.logoUrl}
                      alt={`${entry.organization} logo`}
                      className="h-16 w-16 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] sm:h-20 sm:w-20 md:h-24 md:w-24"
                    />
                  )}
                </div>
              </header>
              <div className="space-y-9 p-7 md:p-9">
                {entry.summary && (
                  <p className="text-lg leading-relaxed text-white/85">
                    {entry.summary}
                  </p>
                )}

                {entry.stats.length > 0 && (
                  <div>
                    <h3 className="eyebrow mb-4">Statistics</h3>
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {entry.stats.map((s) => (
                        <li
                          key={s.label}
                          className="lift group rounded-xl border border-line bg-ink p-4"
                        >
                          <span className="display block text-4xl text-volt">
                            {s.sourceUrl ? (
                              <a
                                href={s.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="stretched-link"
                              >
                                {s.value}
                                <span className="sr-only">
                                  {" "}
                                  {s.label} (opens official source)
                                </span>
                              </a>
                            ) : (
                              s.value
                            )}
                          </span>
                          <span className="mt-1 block text-sm font-semibold">
                            {s.label}
                          </span>
                          {s.context && (
                            <span className="mt-0.5 block text-xs text-mute">
                              {s.context}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {entry.achievements.length > 0 && (
                  <div>
                    <h3 className="eyebrow mb-4">
                      Highlights & accomplishments
                    </h3>
                    <ul className="space-y-3">
                      {entry.achievements.map((a) => (
                        <li
                          key={a.text}
                          className={`flex flex-wrap items-start gap-x-3 gap-y-1 ${
                            a.status === "verified" && a.sourceUrl
                              ? "lift -mx-3 rounded-lg border border-transparent px-3 py-2"
                              : ""
                          }`}
                        >
                          <span
                            className="mt-2.5 h-1.5 w-3 shrink-0 -skew-x-12 bg-volt"
                            aria-hidden
                          />
                          <span className="flex-1 leading-relaxed text-white/90">
                            {a.text}
                          </span>
                          {a.status === "verified" && (
                            <VerifiedBadge href={a.sourceUrl} stretch />
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {entry.media.some((m) => m.kind === "image" && m.url) && (
                  <div>
                    <h3 className="eyebrow mb-4">Photos</h3>
                    {/* Columns, not a cropped grid: every photo shows in full (wide team photos keep everyone in frame). */}
                    <ul className="columns-2 gap-3 sm:columns-3">
                      {entry.media
                        .filter((m) => m.kind === "image" && m.url)
                        .map((m) => (
                          <li key={m.id} className="mb-3 break-inside-avoid">
                            <button
                              type="button"
                              onClick={() =>
                                setZoom({
                                  url: m.url!,
                                  alt: m.alt || m.title,
                                  credit: m.credit,
                                })
                              }
                              className="lift group block w-full cursor-zoom-in overflow-hidden rounded-xl border border-line"
                              aria-label={`Enlarge photo: ${m.alt || m.title}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={m.url!}
                                alt={m.alt || m.title}
                                loading="lazy"
                                className="block h-auto w-full transition-transform duration-500 group-hover:scale-105"
                              />
                            </button>
                          </li>
                        ))}
                    </ul>
                    <PhotoCredits
                      media={entry.media.filter(
                        (m) => m.kind === "image" && m.url,
                      )}
                    />
                  </div>
                )}

                {entry.media.some((m) => m.kind === "video" && m.embedUrl) && (
                  <div>
                    <h3 className="eyebrow mb-4">
                      Highlight video
                      {entry.media.filter(
                        (m) => m.kind === "video" && m.embedUrl,
                      ).length > 1
                        ? "s"
                        : ""}
                    </h3>
                    <div className="space-y-4">
                      {entry.media
                        .filter((m) => m.kind === "video" && m.embedUrl)
                        .map((m) => (
                          <figure key={m.id}>
                            <VideoEmbed
                              embedUrl={m.embedUrl!}
                              title={m.title}
                            />
                            <figcaption className="mt-2 text-sm text-white/70">
                              {m.title}
                            </figcaption>
                          </figure>
                        ))}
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
                            className="lift inline-block rounded-full border border-line px-3 py-1.5 text-sm text-white/75 hover:text-volt"
                          >
                            {s.label} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {/* Named Previous/Next: say where they go, and bring the new stage's top into view. */}
              <footer className="grid grid-cols-2 gap-3 border-t border-line p-4">
                {idx > 0 ? (
                  <button
                    type="button"
                    className="lift group flex min-h-14 cursor-pointer flex-col items-start justify-center rounded-lg border border-line px-4 py-2 text-left"
                    onClick={() => select(idx - 1, { revealPanel: true })}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                      ← Previous
                    </span>
                    <span className="display text-lg leading-tight group-hover:text-volt">
                      {entries[idx - 1].organization}
                    </span>
                  </button>
                ) : (
                  <span />
                )}
                {idx < entries.length - 1 ? (
                  <button
                    type="button"
                    className="lift group col-start-2 flex min-h-14 cursor-pointer flex-col items-end justify-center rounded-lg border border-line px-4 py-2 text-right"
                    onClick={() => select(idx + 1, { revealPanel: true })}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                      Next →
                    </span>
                    <span className="display text-lg leading-tight group-hover:text-volt">
                      {entries[idx + 1].organization}
                    </span>
                  </button>
                ) : (
                  <span />
                )}
              </footer>
            </motion.article>
          </AnimatePresence>
        </MotionConfig>
      </div>
      <dialog
        ref={dialog}
        onClose={() => setZoom(null)}
        // Click anywhere (the photo too) to go back; Escape also closes.
        onClick={() => setZoom(null)}
        className="m-auto max-h-[92vh] max-w-[94vw] cursor-zoom-out bg-transparent p-0 backdrop:bg-black/85"
      >
        {zoom && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoom.url}
              alt={zoom.alt}
              title="Click to close"
              className="max-h-[80vh] w-auto rounded-lg"
            />
            <figcaption className="mt-3 flex items-center justify-between gap-4 text-sm text-white">
              <span>{zoom.credit ?? ""}</span>
              <button
                type="button"
                onClick={() => setZoom(null)}
                className="btn btn-outline !min-h-10 !text-sm"
              >
                Close
              </button>
            </figcaption>
          </figure>
        )}
      </dialog>
    </div>
  );
}

/** Credit every photo source shown in a section (required for third-party photos). */
function PhotoCredits({
  media,
}: {
  media: { credit: string | null; sourceUrl: string | null }[];
}) {
  const credits = new Map<string, string | null>();
  for (const m of media)
    if (m.credit && !credits.has(m.credit)) credits.set(m.credit, m.sourceUrl);
  if (!credits.size) return null;
  return (
    <p className="mt-3 text-xs text-mute">
      Photos:{" "}
      {[...credits].map(([credit, url], i) => (
        <span key={credit}>
          {i > 0 && " · "}
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:text-white hover:underline"
            >
              {credit}
            </a>
          ) : (
            credit
          )}
        </span>
      ))}
    </p>
  );
}
