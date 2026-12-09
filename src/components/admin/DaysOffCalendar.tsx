"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { saveDaysOff } from "@/app/admin/actions";
import { AdminForm, Submit } from "./ui";

export type SeasonView = { place: "brentwood" | "knoxville" | null; locationName: string; startDate: string; endDate: string; label: string };

const ZONE = "America/Chicago";
export const PLACE_COLOR = { brentwood: "rgba(56,189,248,0.22)", knoxville: "rgba(255,130,0,0.25)" } as const;

/**
 * Month calendar: click a day, or press and drag across days (e.g. Dec 24 → Jan 2),
 * to mark them as days off (red). Days are tinted by where you are that day.
 */
export function DaysOffCalendar({ initialOff, seasons }: { initialOff: string[]; seasons: SeasonView[] }) {
  const today = DateTime.now().setZone(ZONE).toISODate()!;
  const [month, setMonth] = useState(() => DateTime.now().setZone(ZONE).startOf("month"));
  const [off, setOff] = useState(() => new Set(initialOff));
  const drag = useRef<{ anchor: string; paint: boolean; base: Set<string> } | null>(null);
  const saved = useMemo(() => new Set(initialOff), [initialOff]);
  const add = [...off].filter((d) => !saved.has(d)).sort();
  const remove = [...saved].filter((d) => !off.has(d)).sort();

  useEffect(() => {
    const up = () => (drag.current = null);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const apply = (to: string) => {
    const g = drag.current;
    if (!g) return;
    const [a, b] = g.anchor <= to ? [g.anchor, to] : [to, g.anchor];
    const next = new Set(g.base);
    for (let d = DateTime.fromISO(a); d.toISODate()! <= b; d = d.plus({ days: 1 })) {
      const iso = d.toISODate()!;
      if (iso < today) continue;
      if (g.paint) next.add(iso);
      else next.delete(iso);
    }
    setOff(next);
  };
  const seasonOf = (iso: string) => seasons.find((x) => iso >= x.startDate && iso <= x.endDate);

  const months = [month, month.plus({ months: 1 })];
  return (
    <AdminForm action={saveDaysOff} className="space-y-4">
      {add.map((d) => (
        <input key={"a" + d} type="hidden" name="add" value={d} />
      ))}
      {remove.map((d) => (
        <input key={"r" + d} type="hidden" name="remove" value={d} />
      ))}
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Previous month" className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-white" onClick={() => setMonth((m) => m.minus({ months: 1 }))}>
          ←
        </button>
        <p className="text-sm text-mute">Click a day, or press and drag across days, to mark days off. Do it again to undo.</p>
        <button type="button" aria-label="Next month" className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-white" onClick={() => setMonth((m) => m.plus({ months: 1 }))}>
          →
        </button>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {months.map((m) => {
          const lead = m.weekday - 1; // Monday-first
          const cells = Array.from({ length: lead + m.daysInMonth! }, (_, i) => (i < lead ? null : m.plus({ days: i - lead })));
          return (
            <div key={m.toISODate()} data-testid="month">
              <p className="mb-2 font-display text-lg font-bold uppercase tracking-wide">{m.toFormat("LLLL yyyy")}</p>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] uppercase text-mute">
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="mt-1 grid touch-none select-none grid-cols-7 gap-1">
                {cells.map((d, i) => {
                  if (!d) return <span key={i} />;
                  const iso = d.toISODate()!;
                  const past = iso < today;
                  const isOff = off.has(iso);
                  const season = seasonOf(iso);
                  return (
                    <button
                      key={iso}
                      type="button"
                      data-date={iso}
                      disabled={past}
                      aria-pressed={isOff}
                      aria-label={`${d.toFormat("cccc LLLL d")}${isOff ? ", day off" : ""}${season ? `, ${season.locationName}` : ""}`}
                      title={season ? `${season.locationName} · ${season.label}` : undefined}
                      style={!isOff && !past && season?.place ? { backgroundColor: PLACE_COLOR[season.place] } : undefined}
                      className={`relative h-10 rounded-md text-sm font-semibold transition-colors ${past ? "cursor-default text-white/25" : isOff ? "bg-danger text-ink line-through" : "hover:ring-1 hover:ring-white"} ${iso === today ? "ring-1 ring-volt" : ""}`}
                      onPointerDown={(e) => {
                        if (past) return;
                        e.preventDefault();
                        drag.current = { anchor: iso, paint: !isOff, base: off };
                        apply(iso);
                      }}
                      onPointerMove={(e) => {
                        if (!drag.current) return;
                        const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
                        const at = el?.closest<HTMLElement>("[data-date]")?.dataset.date;
                        if (at) apply(at);
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" && e.key !== " ") return;
                        e.preventDefault();
                        const next = new Set(off);
                        if (isOff) next.delete(iso);
                        else next.add(iso);
                        setOff(next);
                      }}
                    >
                      {d.day}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-mute">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: PLACE_COLOR.brentwood }} /> Brentwood / Nashville
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: PLACE_COLOR.knoxville }} /> Knoxville
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-danger" /> Day off — no bookings
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Submit>Save days off</Submit>
        {add.length + remove.length > 0 && (
          <span className="text-sm text-warn">
            Unsaved: {add.length} new day{add.length === 1 ? "" : "s"} off, {remove.length} removed
          </span>
        )}
      </div>
    </AdminForm>
  );
}
