import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { BookingActions } from "@/components/admin/BookingActions";
import { Badge, Panel, PageTitle } from "@/components/admin/primitives";
import { db, schema } from "@/db";
import { BookingError, getBookingDetail } from "@/lib/bookings/service";
import { formatUSD } from "@/lib/pricing";
import { formatInZone, zoneLabel } from "@/lib/scheduling/availability";

export const metadata = { title: "Booking" };

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let d;
  try {
    d = await getBookingDetail(id);
  } catch (e) {
    if (e instanceof BookingError) notFound();
    throw e;
  }
  const { booking: b, guardian, athlete, location } = d;
  const [events, payments, history, emails] = await Promise.all([
    db().select().from(schema.bookingEvents).where(eq(schema.bookingEvents.bookingId, id)).orderBy(asc(schema.bookingEvents.createdAt)),
    db().select().from(schema.paymentRecords).where(eq(schema.paymentRecords.bookingId, id)).orderBy(desc(schema.paymentRecords.recordedAt)),
    db()
      .select({ id: schema.bookings.id, reference: schema.bookings.reference, startAt: schema.bookings.startAt, status: schema.bookings.status, paymentStatus: schema.bookings.paymentStatus, timezone: schema.bookings.timezone })
      .from(schema.bookings)
      .where(eq(schema.bookings.guardianId, guardian.id))
      .orderBy(desc(schema.bookings.startAt)),
    db().select().from(schema.emailLog).where(eq(schema.emailLog.bookingId, id)).orderBy(desc(schema.emailLog.createdAt)),
  ]);
  const when = (x: Date) => `${formatInZone(x, b.timezone, "cccc, LLLL d, yyyy 'at' h:mm a")} (${zoneLabel(b.timezone)})`;
  const toLocalInput = (x: Date) => formatInZone(x, b.timezone, "yyyy-LL-dd'T'HH:mm");

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/bookings" className="text-mute hover:text-white">
          ← All bookings
        </Link>
      </p>
      <PageTitle
        title={b.reference}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge value={b.status} /> <Badge value={b.paymentStatus} label={`payment: ${b.paymentStatus.replace("_", " ")}`} /> <Badge value={b.syncStatus} label={`calendar: ${b.syncStatus.replace("_", " ")}`} />
          </span>
        }
      />
      {(b.syncStatus === "conflict" || b.syncStatus === "error") && b.syncMessage && (
        <div role="alert" className="mb-6 rounded-xl border border-danger/60 bg-danger/10 p-4">
          <p className="font-semibold text-danger">{b.syncStatus === "conflict" ? "Calendar conflict — review needed" : "Calendar sync problem"}</p>
          <p className="mt-1 text-sm">{b.syncMessage}</p>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title="Session">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Item k={["pending", "proposed", "declined"].includes(b.status) ? "Requested time" : "Session time"} v={when(b.startAt)} />
              {b.proposedStartAt && <Item k="Proposed time" v={when(b.proposedStartAt)} />}
              <Item k="Program" v={`${b.programName} · ${b.playerCount} goalkeeper${b.playerCount > 1 ? "s" : ""}`} />
              <Item k="Price" v={`${formatUSD(b.totalCents)} (${formatUSD(b.pricePerPlayerCents)} per goalkeeper)`} />
              <Item k="Location" v={`${b.locationName}${location.address ? ` — ${location.address}` : ""}`} />
              <Item k="Duration" v={`${Math.round((b.endAt.getTime() - b.startAt.getTime()) / 60000)} minutes`} />
              {b.goals && <Item k="Training goals" v={b.goals} wide />}
            </dl>
          </Panel>
          <Panel title="Actions">
            <BookingActions
              id={b.id}
              status={b.status}
              paymentStatus={b.paymentStatus}
              syncStatus={b.syncStatus}
              hasEvent={Boolean(b.calendarEventId)}
              totalDollars={b.totalCents / 100}
              defaultWhen={toLocalInput(b.proposedStartAt ?? b.startAt)}
              zone={zoneLabel(b.timezone)}
              notes={b.adminNotes ?? ""}
            />
          </Panel>
          <Panel title="Activity">
            <ol className="space-y-3 text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-36 shrink-0 text-mute">{formatInZone(e.createdAt, b.timezone, "LLL d, h:mm a")}</span>
                  <span>
                    {e.message} <span className="text-xs text-mute">— {e.actor}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Parent / guardian">
            <p className="font-semibold">{guardian.name}</p>
            <p className="mt-2 text-sm">
              <a href={`mailto:${guardian.email}?subject=${encodeURIComponent(`AB1 Goalkeeping — ${b.reference}`)}`} className="text-volt underline">
                {guardian.email}
              </a>
            </p>
            <p className="mt-1 flex gap-3 text-sm">
              <a href={`tel:${guardian.phone.replace(/[^\d+]/g, "")}`} className="text-volt underline">
                Call {guardian.phone}
              </a>
              <a href={`sms:${guardian.phone.replace(/[^\d+]/g, "")}`} className="text-volt underline">
                Text
              </a>
            </p>
          </Panel>
          <Panel title="Goalkeeper">
            <dl className="space-y-2 text-sm">
              <Item k="Name" v={athlete.name} />
              <Item k="Age group" v={athlete.ageGroup} />
              <Item k="Experience" v={athlete.experienceLevel} />
            </dl>
          </Panel>
          <Panel title="Payments">
            {payments.length === 0 ? (
              <p className="text-sm text-mute">No payment recorded. Payment is due after the session via Venmo.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {payments.map((p) => (
                  <li key={p.id}>
                    <Badge value={p.status} /> {formatUSD(p.amountCents)} via {p.method}
                    <span className="block text-xs text-mute">
                      {formatInZone(p.recordedAt, b.timezone, "LLL d, h:mm a")} · {p.recordedBy}
                      {p.note ? ` · ${p.note}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Customer history">
            <ul className="space-y-2 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2">
                  <Link href={`/admin/bookings/${h.id}`} className={h.id === b.id ? "font-semibold text-volt" : "hover:text-volt"}>
                    {formatInZone(h.startAt, h.timezone, "LLL d, yyyy")} · {h.reference}
                  </Link>
                  <Badge value={h.status} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Emails">
            {emails.length === 0 ? (
              <p className="text-sm text-mute">None.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {emails.map((e) => (
                  <li key={e.id}>
                    <Badge value={e.status} /> <span className="text-white/80">{e.template.replace(/_/g, " ")}</span>
                    <span className="block text-xs text-mute">{formatInZone(e.createdAt, b.timezone, "LLL d, h:mm a")}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function Item({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-xs uppercase tracking-wider text-mute">{k}</dt>
      <dd className="mt-0.5 font-medium">{v}</dd>
    </div>
  );
}
