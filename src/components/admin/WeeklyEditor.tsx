"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveWeeklyRules } from "@/app/admin/actions";
import { blocksToGrid, cellLabel, CELLS_PER_DAY, gridToBlocks } from "@/lib/scheduling/grid";
import { AdminForm, Submit } from "./ui";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ROW_PX = 18;
type Cell = { d: number; c: number };

/**
 * Weekly hours as a 24-hour week calendar: press and drag to paint the times
 * you can coach (drag over painted time to erase). Saves as weekly blocks.
 */
export function WeeklyEditor({ locationId, zone, initial }: { locationId: string; zone: string; initial: { weekday: number; startTime: string; endTime: string }[] }) {
  const [grid, setGrid] = useState(() => blocksToGrid(initial));
  const drag = useRef<{ anchor: Cell; paint: boolean; base: boolean[][] } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const blocks = useMemo(() => gridToBlocks(grid), [grid]);

  useEffect(() => {
    // Start the view at 6 AM, or at the earliest painted time.
    const first = Math.min(12, ...grid.map((cells) => cells.indexOf(true)).filter((i) => i >= 0));
    if (scroller.current) scroller.current.scrollTop = Math.max(0, first - 2) * ROW_PX;
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const up = () => (drag.current = null);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const apply = (to: Cell) => {
    const g = drag.current;
    if (!g) return;
    const [d0, d1] = [Math.min(g.anchor.d, to.d), Math.max(g.anchor.d, to.d)];
    const [c0, c1] = [Math.min(g.anchor.c, to.c), Math.max(g.anchor.c, to.c)];
    setGrid(g.base.map((cells, d) => cells.map((on, c) => (d >= d0 && d <= d1 && c >= c0 && c <= c1 ? g.paint : on))));
  };
  const cellAt = (x: number, y: number): Cell | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const d = el?.dataset.d, c = el?.dataset.c;
    return d !== undefined && c !== undefined ? { d: Number(d), c: Number(c) } : null;
  };

  return (
    <AdminForm action={saveWeeklyRules} className="space-y-3">
      <input type="hidden" name="locationId" value={locationId} />
      {blocks.map((b, i) => (
        <span key={i} hidden>
          <input type="hidden" name={`start_${b.weekday}`} value={b.startTime} />
          <input type="hidden" name={`end_${b.weekday}`} value={b.endTime} />
        </span>
      ))}
      <p className="text-xs text-mute">
        Press and drag to paint the hours you can coach ({zone}). Drag over painted time to erase. Families only see times inside these hours that are also free on your
        Google Calendar.
      </p>
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] border-b border-line bg-ink text-center text-xs font-semibold uppercase tracking-wider">
          <span />
          {DAYS.map((d) => (
            <span key={d} className="py-2">
              {d}
            </span>
          ))}
        </div>
        <div ref={scroller} className="max-h-[27rem] overflow-y-auto" data-testid="week-grid">
          <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] select-none">
            <div>
              {Array.from({ length: CELLS_PER_DAY }, (_, c) => (
                <div key={c} style={{ height: ROW_PX }} className="relative pr-1.5 text-right text-[10px] leading-none text-mute">
                  {c % 2 === 0 && <span className="relative -top-1.5">{c === 0 ? "" : cellLabel(c)}</span>}
                </div>
              ))}
            </div>
            {DAYS.map((name, d) => (
              <div key={name} className="touch-none border-l border-line">
                {grid[d].map((on, c) => (
                  <div
                    key={c}
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${name} ${cellLabel(c)}`}
                    data-d={d}
                    data-c={c}
                    style={{ height: ROW_PX }}
                    className={`${c % 2 === 0 ? "border-t border-line/70" : "border-t border-line/25"} cursor-pointer ${on ? "bg-volt/80 hover:bg-volt" : "hover:bg-white/10"}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      drag.current = { anchor: { d, c }, paint: !on, base: grid };
                      apply({ d, c });
                    }}
                    onPointerMove={(e) => {
                      if (!drag.current) return;
                      const at = cellAt(e.clientX, e.clientY);
                      if (at) apply(at);
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2 text-xs" aria-label="Weekly hours">
        {blocks.length === 0 && <li className="text-mute">No hours yet — nothing can be booked at this location.</li>}
        {blocks.map((b, i) => (
          <li key={i} className="rounded-full border border-line px-2.5 py-1">
            {DAYS[b.weekday - 1]} {cellLabel(Number(b.startTime.slice(0, 2)) * 2 + Number(b.startTime.slice(3)) / 30)}–
            {b.endTime === "23:59" ? "midnight" : cellLabel(Number(b.endTime.slice(0, 2)) * 2 + Number(b.endTime.slice(3)) / 30)}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Submit>Save weekly hours</Submit>
        <button type="button" className="rounded-md border border-line px-3 py-2 text-sm hover:border-white" onClick={() => setGrid(blocksToGrid([]))}>
          Clear all
        </button>
      </div>
    </AdminForm>
  );
}
