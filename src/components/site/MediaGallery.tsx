"use client";
import { useEffect, useRef, useState } from "react";
import { VideoEmbed } from "./VideoEmbed";

type Item = { id: string; title: string; kind: string; url: string | null; embedUrl: string | null; alt: string; credit: string | null; category: string };

export function MediaGallery({ items, labels }: { items: Item[]; labels: Record<string, string> }) {
  const cats = Object.keys(labels).filter((c) => items.some((i) => i.category === c));
  const [cat, setCat] = useState<string>("all");
  const [open, setOpen] = useState<Item | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = cat === "all" ? items : items.filter((i) => i.category === cat);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter media by category">
        {["all", ...cats].map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={cat === c}
            data-filter={c}
            onClick={() => setCat(c)}
            className={`lift rounded-full border px-4 py-2 text-sm font-semibold ${cat === c ? "border-volt bg-volt text-ink" : "border-line text-white/80 hover:border-white"}`}
          >
            {c === "all" ? "All" : labels[c]}
          </button>
        ))}
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((m) => (
          <li key={m.id} className="card lift group/card overflow-hidden" data-category={m.category}>
            {m.kind === "video" && m.embedUrl ? (
              <VideoEmbed embedUrl={m.embedUrl} title={m.title} stretch />
            ) : m.url ? (
              <button type="button" onClick={() => setOpen(m)} className="stretched-link block w-full overflow-hidden" aria-label={`Open image: ${m.title}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt || m.title} loading="lazy" className="aspect-[4/3] w-full object-cover object-[50%_25%] transition-transform duration-500 group-hover/card:scale-105" />
              </button>
            ) : null}
            <div className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-volt">{labels[m.category]}</p>
              <p className="mt-1 font-semibold">{m.title}</p>
              {m.credit && <p className="mt-1 text-xs text-mute">{m.credit}</p>}
            </div>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        // Click anywhere (the photo too) to go back; Escape also closes.
        onClick={() => setOpen(null)}
        className="m-auto max-h-[90vh] max-w-5xl cursor-zoom-out bg-transparent p-0 backdrop:bg-black/85"
      >
        {open?.url && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.url} alt={open.alt || open.title} title="Click to close" className="max-h-[80vh] w-auto rounded-lg" />
            <figcaption className="mt-3 flex items-center justify-between gap-4 text-white">
              <span>{open.title}</span>
              <button type="button" onClick={() => setOpen(null)} className="btn btn-outline !min-h-10 !text-sm">
                Close
              </button>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
