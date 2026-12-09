"use client";
import { useState } from "react";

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
  const id = youtubeId(embedUrl);
  if (!id || playing) {
    return (
      <div className="aspect-video overflow-hidden rounded-xl border border-line bg-black">
        <iframe
          src={id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : embedUrl}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          // YouTube refuses to play embeds without a referrer (player error 153).
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full"
        />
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
