"use client";
import { useEffect, useRef, useState } from "react";
import { freeFromAncestors } from "@/lib/theater";

/** YouTube video id from a youtube(-nocookie).com/embed/ID URL, else null. */
export function youtubeId(embedUrl: string): string | null {
  const m = /youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/.exec(embedUrl);
  return m ? m[1] : null;
}

/**
 * Lightweight video embed: YouTube videos show their thumbnail and a play
 * button; the (heavy) player iframe loads only after the visitor clicks.
 * Other providers (Vimeo, Hudl) fall back to a lazy iframe.
 */
export function VideoEmbed({ embedUrl, title, stretch = false }: { embedUrl: string; title: string; stretch?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [big, setBig] = useState(false);
  const outer = useRef<HTMLDivElement>(null);
  const id = youtubeId(embedUrl);

  // Enlarged: fill the window (the photo-lightbox look); Escape or the backdrop closes.
  useEffect(() => {
    if (!big || !outer.current) return;
    const restore = freeFromAncestors(outer.current);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    const onFs = () => !document.fullscreenElement && setBig(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      restore();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement === outer.current) void document.exitFullscreen().catch(() => {});
    };
  }, [big]);

  function enlarge() {
    setBig(true);
    // True full screen where the browser allows it; otherwise the window-filling view stays.
    outer.current?.requestFullscreen?.().catch(() => {});
  }

  if (!id || playing) {
    return (
      <div
        ref={outer}
        onClick={(e) => big && e.target === e.currentTarget && setBig(false)}
        className={big ? "fixed inset-0 flex cursor-zoom-out flex-col items-center justify-center gap-3 bg-black/90 p-4" : undefined}
        style={big ? { zIndex: 2147483646 } : undefined}
        role={big ? "dialog" : undefined}
        aria-modal={big || undefined}
        aria-label={big ? title : undefined}
      >
        <div
          className={`aspect-video overflow-hidden bg-black ${big ? "w-[min(94vw,calc(84vh*16/9))] rounded-lg" : "rounded-xl border border-line"}`}
        >
          <iframe
            src={id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1` : embedUrl}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            // YouTube refuses to play embeds without a referrer (player error 153).
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full"
          />
        </div>
        {big ? (
          <button type="button" onClick={() => setBig(false)} className="btn btn-outline !min-h-10 !text-sm">
            Close
          </button>
        ) : (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={enlarge}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 text-sm text-white/80 hover:border-volt hover:text-volt"
              aria-label={`Enlarge video: ${title}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
              Enlarge
            </button>
          </div>
        )}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      // stretch: the button's ::after covers the whole surrounding card
      className={`group block w-full ${stretch ? "stretched-link" : ""}`}
      aria-label={`Play video: ${title}`}
    >
      <span className="relative block aspect-video w-full overflow-hidden rounded-xl border border-line bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-volt text-ink shadow-lg transition-transform group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
      </span>
    </button>
  );
}
