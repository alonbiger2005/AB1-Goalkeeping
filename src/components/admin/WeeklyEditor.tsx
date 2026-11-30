"use client";
import { useState } from "react";
import { saveWeeklyRules } from "@/app/admin/actions";
import { AdminForm, Submit } from "./ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type Block = { startTime: string; endTime: string };

export function WeeklyEditor({ locationId, zone, initial }: { locationId: string; zone: string; initial: { weekday: number; startTime: string; endTime: string }[] }) {
  const [days, setDays] = useState<Record<number, Block[]>>(() => {
    const m: Record<number, Block[]> = {};
    for (let d = 1; d <= 7; d++) m[d] = initial.filter((r) => r.weekday === d).map((r) => ({ startTime: r.startTime, endTime: r.endTime }));
    return m;
  });
  const update = (d: number, i: number, k: keyof Block, v: string) => setDays((s) => ({ ...s, [d]: s[d].map((b, j) => (j === i ? { ...b, [k]: v } : b)) }));
  return (
    <AdminForm action={saveWeeklyRules} className="space-y-3">
      <input type="hidden" name="locationId" value={locationId} />
      <p className="text-xs text-mute">Times are in {zone}. Leave a day empty when you are not available.</p>
      {DAYS.map((name, idx) => {
        const d = idx + 1;
        return (
          <div key={d} className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
            <span className="w-24 text-sm font-semibold">{name}</span>
            <div className="flex flex-1 flex-wrap gap-2">
              {days[d].length === 0 && <span className="py-2 text-sm text-mute">Unavailable</span>}
              {days[d].map((b, i) => (
                <span key={i} className="flex items-center gap-1 rounded-md border border-line bg-ink px-2 py-1">
                  <input aria-label={`${name} block ${i + 1} start`} type="time" name={`start_${d}`} value={b.startTime} onChange={(e) => update(d, i, "startTime", e.target.value)} className="bg-transparent text-sm" required />
                  <span className="text-mute">–</span>
                  <input aria-label={`${name} block ${i + 1} end`} type="time" name={`end_${d}`} value={b.endTime} onChange={(e) => update(d, i, "endTime", e.target.value)} className="bg-transparent text-sm" required />
                  <button type="button" aria-label={`Remove ${name} block ${i + 1}`} className="ml-1 px-1 text-mute hover:text-danger" onClick={() => setDays((s) => ({ ...s, [d]: s[d].filter((_, j) => j !== i) }))}>
                    ×
                  </button>
                </span>
              ))}
            </div>
            <button type="button" className="rounded-md border border-line px-2.5 py-1 text-xs hover:border-white" onClick={() => setDays((s) => ({ ...s, [d]: [...s[d], { startTime: "16:00", endTime: "19:00" }] }))}>
              + Add hours
            </button>
          </div>
        );
      })}
      <Submit>Save weekly hours</Submit>
    </AdminForm>
  );
}
