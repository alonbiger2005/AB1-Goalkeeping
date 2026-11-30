import Link from "next/link";
import { Badge, Empty, PageTitle } from "@/components/admin/primitives";
import { listBookings } from "@/lib/bookings/service";
import { formatUSD } from "@/lib/pricing";
import { formatInZone, zoneLabel } from "@/lib/scheduling/availability";

export const metadata = { title: "Bookings" };

const TABS = [
  { key: "pending", label: "Requests", statuses: ["pending", "proposed"] },
  { key: "confirmed", label: "Confirmed", statuses: ["confirmed"] },
  { key: "completed", label: "Completed", statuses: ["completed"] },
  { key: "closed", label: "Declined / cancelled", statuses: ["declined", "cancelled"] },
  { key: "all", label: "All", statuses: [] },
];

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ status?: string; payment?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.status) ?? (sp.payment ? TABS[4] : TABS[0]);
  let rows = await listBookings({ status: tab.statuses });
  if (sp.payment) rows = rows.filter((r) => r.paymentStatus === sp.payment && ["confirmed", "completed"].includes(r.status));
  if (sp.q) {
    const q = sp.q.toLowerCase();
    rows = rows.filter((r) => [r.reference, r.guardianName, r.guardianEmail, r.athleteName].some((v) => v.toLowerCase().includes(q)));
  }
  if (tab.key === "completed" || tab.key === "closed" || tab.key === "all") rows = rows.reverse();
  return (
    <>
      <PageTitle title="Bookings" description="Review requests, manage sessions and record payments." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/bookings?status=${t.key}`}
            aria-current={tab.key === t.key && !sp.payment ? "page" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${tab.key === t.key && !sp.payment ? "border-volt bg-volt text-ink" : "border-line hover:border-white"}`}
          >
            {t.label}
          </Link>
        ))}
        <Link
          href="/admin/bookings?payment=unpaid"
          className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${sp.payment === "unpaid" ? "border-volt bg-volt text-ink" : "border-line hover:border-white"}`}
        >
          Unpaid
        </Link>
        <form className="ml-auto" action="/admin/bookings">
          <input type="hidden" name="status" value={tab.key} />
          <input name="q" defaultValue={sp.q} placeholder="Search name, email, ref…" aria-label="Search bookings" className="field !min-h-9 !py-1.5 text-sm" />
        </form>
      </div>
      {rows.length === 0 ? (
        <Empty>No bookings here.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-coal text-xs uppercase tracking-wider text-mute">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Family</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Calendar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((b) => (
                <tr key={b.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/bookings/${b.id}`} className="font-semibold hover:text-volt">
                      {formatInZone(b.status === "proposed" && b.proposedStartAt ? b.proposedStartAt : b.startAt, b.timezone, "ccc LLL d, h:mm a")}
                    </Link>
                    <span className="block text-xs text-mute">
                      {zoneLabel(b.timezone)} · {b.reference}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {b.guardianName}
                    <span className="block text-xs text-mute">GK: {b.athleteName}</span>
                  </td>
                  <td className="px-4 py-3">
                    {b.programName} ({b.playerCount})<span className="block text-xs text-mute">{b.locationName}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatUSD(b.totalCents)}</td>
                  <td className="px-4 py-3">
                    <Badge value={b.status} />
                  </td>
                  <td className="px-4 py-3">
                    <Badge value={b.paymentStatus} label={b.paymentStatus === "unpaid" ? "due after session" : undefined} />
                  </td>
                  <td className="px-4 py-3">
                    <Badge value={b.syncStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
