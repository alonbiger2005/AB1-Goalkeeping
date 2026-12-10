import Link from "next/link";
import { and, count, desc, eq, gte, inArray, lt, sum } from "drizzle-orm";
import { Badge, Panel, PageTitle } from "@/components/admin/primitives";
import { db, schema } from "@/db";
import { listBookings } from "@/lib/bookings/service";
import { emailConfigured } from "@/lib/email/send";
import { calendarStatus } from "@/lib/google/calendar";
import { formatUSD } from "@/lib/pricing";
import { formatInZone, zoneLabel } from "@/lib/scheduling/availability";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const now = new Date();
  const [upcoming, pending, cal, booking, venmo, profile, method, policies, rules, [completed], [outstanding], inquiries, mediaCount] = await Promise.all([
    listBookings({ status: ["confirmed"], from: now }),
    listBookings({ status: ["pending", "proposed"] }),
    calendarStatus(),
    getSetting("booking"),
    getSetting("venmo"),
    getSetting("profile"),
    getSetting("method"),
    getSetting("policies"),
    db().select({ n: count() }).from(schema.availabilityRules),
    db().select({ n: count() }).from(schema.bookings).where(eq(schema.bookings.status, "completed")),
    db()
      .select({ n: count(), total: sum(schema.bookings.totalCents) })
      .from(schema.bookings)
      .where(and(eq(schema.bookings.paymentStatus, "unpaid"), inArray(schema.bookings.status, ["confirmed", "completed"]), lt(schema.bookings.startAt, now))),
    db().select().from(schema.inquiries).orderBy(desc(schema.inquiries.createdAt)).limit(5),
    db().select({ n: count() }).from(schema.mediaAssets).where(and(eq(schema.mediaAssets.published, true), gte(schema.mediaAssets.sortOrder, -1))),
  ]);

  const checklist = [
    { done: cal.configured, label: "Google OAuth credentials configured on the server", href: "/admin/calendar" },
    { done: cal.connected, label: "Google Calendar connected", href: "/admin/calendar" },
    { done: await emailConfigured(), label: "Email delivery set up (your Gmail via Google, or Resend)", href: "/admin/emails" },
    { done: Boolean(profile.email), label: "Public contact email set", href: "/admin/content" },
    { done: Boolean(booking.sessionDurationMinutes), label: "Session length set", href: "/admin/availability" },
    { done: rules[0].n > 0, label: "Weekly training hours set", href: "/admin/availability" },
    { done: Boolean(venmo.username), label: "Venmo business username added", href: "/admin/content#venmo" },
    { done: Boolean(profile.heroImageUrl || profile.portraitImageUrl), label: "Founder photos uploaded", href: "/admin/content" },
    { done: mediaCount[0].n > 0, label: "At least one media item published (rights confirmed)", href: "/admin/media" },
    { done: method.approved, label: "AB1 Method approved", href: "/admin/content#method" },
    { done: policies.privacyReviewed, label: "Privacy notice reviewed", href: "/admin/content#policies" },
  ];
  const remaining = checklist.filter((c) => !c.done).length;

  const stats = [
    { label: "Pending requests", value: pending.length, href: "/admin/bookings?status=pending" },
    { label: "Upcoming sessions", value: upcoming.length, href: "/admin/bookings?status=confirmed" },
    { label: "Completed sessions", value: completed.n, href: "/admin/bookings?status=completed" },
    { label: "Outstanding payments", value: `${outstanding.n} · ${formatUSD(Number(outstanding.total ?? 0))}`, href: "/admin/bookings?payment=unpaid" },
  ];

  return (
    <>
      <PageTitle title="Overview" description={`Welcome back. ${booking.bookingsEnabled ? "Online booking is ON." : "Online booking is PAUSED."}`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-line bg-coal p-5 transition-colors hover:border-volt">
            <p className="text-xs font-semibold uppercase tracking-wider text-mute">{s.label}</p>
            <p className="display mt-2 text-4xl text-volt">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Pending requests" actions={<Link href="/admin/bookings?status=pending" className="text-sm text-volt">All →</Link>}>
          {pending.length === 0 ? (
            <p className="text-sm text-mute">No requests waiting.</p>
          ) : (
            <ul className="divide-y divide-line">
              {pending.slice(0, 6).map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-volt">
                    <span>
                      <span className="block font-semibold">
                        {b.guardianName} · {b.programName}
                      </span>
                      <span className="text-sm text-mute">
                        {formatInZone(b.startAt, b.timezone, "ccc LLL d, h:mm a")} {zoneLabel(b.timezone)} · {b.locationName}
                      </span>
                    </span>
                    <Badge value={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Upcoming sessions" actions={<Link href="/admin/bookings?status=confirmed" className="text-sm text-volt">All →</Link>}>
          {upcoming.length === 0 ? (
            <p className="text-sm text-mute">No confirmed sessions coming up.</p>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.slice(0, 6).map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-volt">
                    <span>
                      <span className="block font-semibold">
                        {formatInZone(b.startAt, b.timezone, "ccc LLL d, h:mm a")} <span className="text-xs text-mute">{zoneLabel(b.timezone)}</span>
                      </span>
                      <span className="text-sm text-mute">
                        {b.athleteName} · {b.programName} ({b.playerCount}) · {formatUSD(b.totalCents)}
                      </span>
                    </span>
                    {b.syncStatus !== "synced" ? <Badge value={b.syncStatus} /> : <Badge value="confirmed" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Google Calendar" actions={<Link href="/admin/calendar" className="text-sm text-volt">Manage →</Link>}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt className="text-mute">Status</dt>
            <dd>
              <Badge value={cal.connected ? "synced" : cal.status === "needs_reauth" || cal.status === "error" ? "error" : "not_connected"} label={cal.status.replace(/_/g, " ")} />
            </dd>
            <dt className="text-mute">Account</dt>
            <dd>{cal.accountEmail ?? "—"}</dd>
            <dt className="text-mute">Calendar</dt>
            <dd>{cal.calendarSummary ?? "—"}</dd>
            <dt className="text-mute">Last sync</dt>
            <dd>{cal.lastSyncAt ? formatInZone(cal.lastSyncAt, "America/Chicago", "LLL d, h:mm a ZZZZ") : "—"}</dd>
          </dl>
          {cal.lastError && <p className="mt-3 rounded-md bg-danger/10 p-3 text-sm text-danger">{cal.lastError}</p>}
        </Panel>

        <Panel title="Recent inquiries" actions={<Link href="/admin/inquiries" className="text-sm text-volt">All →</Link>}>
          {inquiries.length === 0 ? (
            <p className="text-sm text-mute">No inquiries yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {inquiries.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block font-semibold">
                      {i.name} · {i.topic}
                    </span>
                    <span className="line-clamp-1 text-sm text-mute">{i.message}</span>
                  </span>
                  <Badge value={i.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title={`Setup checklist${remaining ? ` — ${remaining} remaining` : " — complete"}`} description="Items only the founder can complete before launch.">
          <ul className="grid gap-2 md:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-white/5">
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${c.done ? "bg-ok text-ink" : "border border-warn text-warn"}`} aria-hidden>
                    {c.done ? "✓" : "!"}
                  </span>
                  <span className={c.done ? "text-mute line-through" : ""}>{c.label}</span>
                  <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
