"use client";
import { useState } from "react";
import { deleteCareerEntry, saveCareerEntry } from "@/app/admin/actions";
import { AdminForm, Submit } from "./ui";

type Achievement = { text: string; status: "verified" | "founder_provided" | "pending"; sourceUrl?: string };
type Stat = { label: string; value: string; context?: string; sourceUrl?: string; pending?: boolean };
type Link = { label: string; url: string };
export type CareerInput = {
  id?: string;
  organization: string;
  team: string | null;
  periodLabel: string;
  country: string | null;
  level: string | null;
  position: string;
  summary: string | null;
  logoUrl: string | null;
  sortOrder: number;
  verification: "verified" | "founder_provided" | "pending";
  published: boolean;
  achievements: Achievement[];
  stats: Stat[];
  sources: Link[];
};

export function CareerEditor({ entry }: { entry: CareerInput }) {
  const [ach, setAch] = useState<Achievement[]>(entry.achievements);
  const [stats, setStats] = useState<Stat[]>(entry.stats);
  const [sources, setSources] = useState<Link[]>(entry.sources);
  return (
    <div>
      <AdminForm action={saveCareerEntry} className="space-y-3" resetOnSuccess={!entry.id}>
        {entry.id && <input type="hidden" name="id" value={entry.id} />}
        <input type="hidden" name="achievements" value={JSON.stringify(ach)} />
        <input type="hidden" name="stats" value={JSON.stringify(stats)} />
        <input type="hidden" name="sources" value={JSON.stringify(sources)} />
        <div className="grid gap-3 sm:grid-cols-3">
          <L label="Organization"><input name="organization" defaultValue={entry.organization} className="field" required /></L>
          <L label="Team"><input name="team" defaultValue={entry.team ?? ""} className="field" /></L>
          <L label="Period"><input name="periodLabel" defaultValue={entry.periodLabel} className="field" required /></L>
          <L label="Country"><input name="country" defaultValue={entry.country ?? ""} className="field" /></L>
          <L label="Competition level"><input name="level" defaultValue={entry.level ?? ""} className="field" /></L>
          <L label="Position"><input name="position" defaultValue={entry.position} className="field" /></L>
          <L label="Team logo URL (with permission)"><input name="logoUrl" defaultValue={entry.logoUrl ?? ""} className="field" /></L>
          <L label="Order"><input name="sortOrder" type="number" defaultValue={entry.sortOrder} className="field" /></L>
          <L label="Verification">
            <select name="verification" defaultValue={entry.verification} className="field">
              <option value="verified">Verified (official source)</option>
              <option value="founder_provided">Founder-provided</option>
              <option value="pending">Pending (hidden)</option>
            </select>
          </L>
        </div>
        <L label="Summary"><textarea name="summary" rows={2} defaultValue={entry.summary ?? ""} className="field" /></L>

        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-mute">Achievements</legend>
          {ach.map((a, i) => (
            <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[1fr_11rem_1fr_auto]">
              <input aria-label="Achievement" value={a.text} onChange={(e) => setAch(ach.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className="field" />
              <select aria-label="Status" value={a.status} onChange={(e) => setAch(ach.map((x, j) => (j === i ? { ...x, status: e.target.value as Achievement["status"] } : x)))} className="field">
                <option value="verified">Verified</option>
                <option value="founder_provided">Founder-provided</option>
                <option value="pending">Pending (hidden)</option>
              </select>
              <input aria-label="Source URL" placeholder="Source URL" value={a.sourceUrl ?? ""} onChange={(e) => setAch(ach.map((x, j) => (j === i ? { ...x, sourceUrl: e.target.value } : x)))} className="field" />
              <button type="button" className="px-2 text-mute hover:text-danger" aria-label="Remove achievement" onClick={() => setAch(ach.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" className="text-sm text-volt" onClick={() => setAch([...ach, { text: "", status: "founder_provided" }])}>+ Add achievement</button>
        </fieldset>

        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-mute">Statistics</legend>
          {stats.map((s, i) => (
            <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[8rem_6rem_1fr_1fr_auto_auto]">
              <input aria-label="Label" placeholder="Label" value={s.label} onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="field" />
              <input aria-label="Value" placeholder="Value" value={s.value} onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} className="field" />
              <input aria-label="Context" placeholder="Context" value={s.context ?? ""} onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, context: e.target.value } : x)))} className="field" />
              <input aria-label="Source URL" placeholder="Source URL" value={s.sourceUrl ?? ""} onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, sourceUrl: e.target.value } : x)))} className="field" />
              <label className="flex items-center gap-1 text-xs text-mute"><input type="checkbox" checked={Boolean(s.pending)} onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, pending: e.target.checked } : x)))} />Hide</label>
              <button type="button" className="px-2 text-mute hover:text-danger" aria-label="Remove stat" onClick={() => setStats(stats.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" className="text-sm text-volt" onClick={() => setStats([...stats, { label: "", value: "" }])}>+ Add stat</button>
        </fieldset>

        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-mute">Source links</legend>
          {sources.map((s, i) => (
            <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input aria-label="Label" placeholder="Label" value={s.label} onChange={(e) => setSources(sources.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="field" />
              <input aria-label="URL" placeholder="https://…" value={s.url} onChange={(e) => setSources(sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} className="field" />
              <button type="button" className="px-2 text-mute hover:text-danger" aria-label="Remove source" onClick={() => setSources(sources.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" className="text-sm text-volt" onClick={() => setSources([...sources, { label: "", url: "" }])}>+ Add source</button>
        </fieldset>

        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={entry.published} className="h-4 w-4 accent-[#c4f200]" /> Published on the website</label>
        <Submit>{entry.id ? "Save entry" : "Add entry"}</Submit>
      </AdminForm>
      {entry.id && (
        <form action={deleteCareerEntry} className="mt-3" onSubmit={(e) => { if (!confirm("Delete this career entry?")) e.preventDefault(); }}>
          <input type="hidden" name="id" value={entry.id} />
          <button className="text-xs text-mute hover:text-danger">Delete entry</button>
        </form>
      )}
    </div>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
