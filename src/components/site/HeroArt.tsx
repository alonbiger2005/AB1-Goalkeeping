"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const VIDEO = "/media/animation/save-to-logo-hero.mp4";
const POSTER = "/media/animation/save-to-logo-hero-poster.webp";

/**
 * Hero visual. The approved logo is always rendered (LCP, no-JS). Over it,
 * the "save → logo" film (Alon's real penalty save turning into the logo)
 * plays once, starting only when the hero is actually on screen: on phones
 * the logo sits below the headline, so playing on page load would finish
 * before anyone scrolled to it. The film ends on the identical logo frame and
 * fades away onto the static logo. If autoplay is blocked (e.g. iPhone Low
 * Power Mode) or the visitor prefers reduced motion, a "Watch the save"
 * button lets them start it instead.
 */
type Phase = "waiting" | "playing" | "done" | "manual" | "error";

export function HeroArt({ heroImageUrl }: { heroImageUrl?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("waiting");

  const play = useCallback(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true; // required for inline autoplay on iOS/Android
    v.currentTime = 0;
    setPhase("playing");
    v.play().catch(() => setPhase("manual"));
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || heroImageUrl) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          // reduced motion: never autoplay, offer the button instead
          if (reduced) setPhase("manual");
          else play();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [heroImageUrl, play]);

  if (heroImageUrl) {
    return (
      <div className="hero-art-in relative mx-auto w-full max-w-[320px] sm:max-w-[460px] lg:max-w-[640px]">
        <div className="relative overflow-hidden rounded-3xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heroImageUrl} alt="Alon Biger making a save" className="aspect-[4/5] w-full object-cover" />
        </div>
      </div>
    );
  }

  const showButton = phase === "done" || phase === "manual";

  return (
    <div className="relative mx-auto w-full max-w-[320px] sm:max-w-[460px] lg:max-w-[640px]">
      <div className="absolute inset-[12%] rounded-full bg-volt/25 blur-[90px]" aria-hidden />
      <div ref={box} className="relative">
        <Image
          src="/brand/ab1-logo-dark-bg.webp"
          alt="AB1 Goalkeeping logo — Alon Biger making an extended diving save"
          width={1226}
          height={1156}
          preload
          loading="eager"
          sizes="(min-width: 1024px) 640px, (min-width: 640px) 460px, 320px"
          className="relative h-auto w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]"
        />
        <video
          ref={video}
          data-phase={phase}
          className={`hero-video absolute inset-0 h-full w-full rounded-3xl object-cover transition-opacity duration-500 ${
            phase === "playing" ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          src={VIDEO}
          poster={POSTER}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-label="Alon Biger's penalty save turning into the AB1 Goalkeeping logo"
          onEnded={() => setPhase("done")}
          onError={() => setPhase("error")}
        />
      </div>
      <button
        type="button"
        onClick={play}
        className={`mx-auto mt-3 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/70 transition-opacity duration-500 hover:border-volt hover:text-volt ${
          showButton ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        tabIndex={showButton ? 0 : -1}
        aria-hidden={!showButton}
      >
        {phase === "done" ? (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
        {phase === "done" ? "Replay the save" : "Watch the save"}
      </button>
    </div>
  );
}
