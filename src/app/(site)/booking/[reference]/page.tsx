import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelBooking } from "@/components/booking/CancelBooking";
import { ProposalResponse } from "@/components/booking/ProposalResponse";
import { PaymentNotice } from "@/components/site/blocks";
import { PageHero, Section } from "@/components/ui/Section";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { findBookingForParent, parentCanCancel } from "@/lib/bookings/service";
import { getVenmo } from "@/lib/content";
import { formatUSD } from "@/lib/pricing";
import { formatInZone, zoneLabel } from "@/lib/scheduling/availability";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };

const STATUS: Record<string, { label: string; text: string }> = {
  pending: { label: "Pending approval", text: "Alon is reviewing your request. You'll receive an email once it's confirmed." },
  proposed: { label: "New time proposed", text: "Alon proposed a different time. Please accept or decline below." },
  confirmed: { label: "Confirmed", text: "Your session is confirmed. See you on the field!" },
  completed: { label: "Completed", text: "Thanks for training with AB1 Goalkeeping." },
  declined: { label: "Not available", text: "This request could not be scheduled. You're welcome to request another time." },
  cancelled: { label: "Cancelled", text: "This session has been cancelled. No payment is due." },
};

export default async function BookingStatusPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ t?: string; done?: string }> }) {
  const [{ reference }, { t, done }] = await Promise.all([params, searchParams]);
  if (!t) notFound();
  const b = await findBookingForParent(reference, t);
  if (!b) notFound();
  const [venmo, location] = await Promise.all([getVenmo(), db().query.locations.findFirst({ where: eq(schema.locations.id, b.locationId) })]);
  const cancellable = parentCanCancel(b);
  const s = STATUS[b.status];
  const fmt = (d: Date) => formatInZone(d, b.timezone, "cccc, LLLL d, yyyy 'at' h:mm a");
  return (
    <>
      <PageHero eyebrow={`Booking ${b.reference}`} title={s.label} intro={s.text} />
      <Section>
        <div className="mx-auto max-w-2xl space-y-6">
          <dl className="card divide-y divide-line">
            {[
              ["Program", `${b.programName} · ${b.playerCount} goalkeeper${b.playerCount > 1 ? "s" : ""}`],
              [b.status === "proposed" ? "Originally requested" : "When", `${fmt(b.startAt)} (${zoneLabel(b.timezone)})`],
              ["Where", location?.address ? `${b.locationName} — ${location.address}` : b.locationName],
              ["Session price", formatUSD(b.totalCents)],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-4 sm:grid-cols-3">
                <dt className="text-sm text-mute">{k}</dt>
                <dd className="font-medium sm:col-span-2">{v}</dd>
              </div>
            ))}
          </dl>
          {b.status === "proposed" && b.proposedStartAt && (
            <div className="card border-volt p-6">
              <p className="eyebrow">Proposed time</p>
              <p className="display mt-2 text-3xl">
                {fmt(b.proposedStartAt)} <span className="text-volt">({zoneLabel(b.timezone)})</span>
              </p>
              {b.proposalMessage && <p className="mt-3 italic text-white/80">“{b.proposalMessage}”</p>}
              <ProposalResponse reference={b.reference} token={t} />
            </div>
          )}
          {/* Shown after the parent's own cancel (the page reloads to the cancelled state). */}
          {b.status === "cancelled" && done === "cancelled" && (
            <p role="status" className="card bg-volt/10 p-5 text-sm">
              Your booking is cancelled and the spot is open again. A confirmation email is on its way.
            </p>
          )}
          {cancellable && <CancelBooking reference={b.reference} token={t} />}
          {["pending", "proposed", "confirmed", "completed"].includes(b.status) && <PaymentNotice venmoUsername={venmo.username || undefined} />}
        </div>
      </Section>
    </>
  );
}
