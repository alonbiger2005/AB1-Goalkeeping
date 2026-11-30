"use client";
import Image from "next/image";
import { useRef, useState } from "react";

const VIDEO = "/media/animation/save-to-logo-hero.mp4";
const POSTER = "/media/animation/save-to-logo-hero-poster.webp";

/**
 * Hero visual. The approved logo is always rendered (LCP, no-JS, reduced
 * motion). On top, the "save → logo" film plays once: Alon's real penalty
 * save morphs into the logo and ends on the identical logo frame, then the
 * video fades away onto the static logo. Reduced-motion users never see the
 * video (CSS), and without JS it simply rests on its final (logo) frame.
 */
export function HeroArt({ heroImageUrl }: { heroImageUrl?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [done, setDone] = useState(false);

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

  const replay = () => {
    const v = video.current;
    if (!v) return;
    setDone(false);
    v.currentTime = 0;
    void v.play().catch(() => setDone(true));
  };

  return (
    <div className="relative mx-auto w-full max-w-[320px] sm:max-w-[460px] lg:max-w-[640px]">
      <div className="absolute inset-[12%] rounded-full bg-volt/25 blur-[90px]" aria-hidden />
      <div className="relative">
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
          className={`hero-video absolute inset-0 h-full w-full rounded-3xl object-cover transition-opacity duration-700 ${done ? "pointer-events-none opacity-0" : "opacity-100"}`}
          src={VIDEO}
          poster={POSTER}
          muted
          autoPlay
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-label="Alon Biger's penalty save turning into the AB1 Goalkeeping logo"
          onEnded={() => setDone(true)}
          onError={() => setDone(true)}
        />
      </div>
      <button
        type="button"
        onClick={replay}
        className={`hero-video mx-auto mt-3 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/70 transition-opacity duration-500 hover:border-volt hover:text-volt ${
          done ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        tabIndex={done ? 0 : -1}
        aria-hidden={!done}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        Replay the save
      </button>
    </div>
  );
}
