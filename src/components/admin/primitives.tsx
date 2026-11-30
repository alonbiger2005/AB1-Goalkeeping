import type { ReactNode } from "react";

export function Panel({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-coal">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">{title}</h2>
          {description && <p className="mt-1 text-sm text-mute">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

export function Toggle({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-5 w-5 accent-[#c4f200]" />
      <span>
        <span className="text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-mute">{hint}</span>}
      </span>
    </label>
  );
}

const BADGE: Record<string, string> = {
  pending: "bg-warn/15 text-warn",
  proposed: "bg-sky-400/15 text-sky-300",
  confirmed: "bg-ok/15 text-ok",
  completed: "bg-white/10 text-white",
  declined: "bg-white/5 text-mute",
  cancelled: "bg-danger/15 text-danger",
  unpaid: "bg-warn/15 text-warn",
  paid: "bg-ok/15 text-ok",
  waived: "bg-white/10 text-white",
  refunded: "bg-sky-400/15 text-sky-300",
  not_due: "bg-white/5 text-mute",
  synced: "bg-ok/15 text-ok",
  error: "bg-danger/15 text-danger",
  conflict: "bg-danger/15 text-danger",
  not_connected: "bg-warn/15 text-warn",
  none: "bg-white/5 text-mute",
  verified: "bg-ok/15 text-ok",
  founder_provided: "bg-sky-400/15 text-sky-300",
  founder_owned: "bg-ok/15 text-ok",
  licensed: "bg-ok/15 text-ok",
  permission_granted: "bg-ok/15 text-ok",
  founder_approved: "bg-sky-400/15 text-sky-300",
  new: "bg-warn/15 text-warn",
  replied: "bg-ok/15 text-ok",
  archived: "bg-white/5 text-mute",
  sent: "bg-ok/15 text-ok",
  failed: "bg-danger/15 text-danger",
  skipped_no_provider: "bg-warn/15 text-warn",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE[value] ?? "bg-white/10 text-white"}`}>
      {label ?? value.replace(/_/g, " ")}
    </span>
  );
}

export function PageTitle({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-4xl md:text-5xl">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-mute">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-mute">{children}</p>;
}
