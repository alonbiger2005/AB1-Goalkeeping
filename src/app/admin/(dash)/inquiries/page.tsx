import { desc } from "drizzle-orm";
import { setInquiryStatus } from "@/app/admin/actions";
import { Badge, Empty, PageTitle } from "@/components/admin/primitives";
import { db, schema } from "@/db";
import { formatInZone } from "@/lib/scheduling/availability";

export const metadata = { title: "Inquiries" };

export default async function InquiriesPage() {
  const rows = await db().select().from(schema.inquiries).orderBy(desc(schema.inquiries.createdAt)).limit(200);
  return (
    <>
      <PageTitle title="Inquiries" description="Messages sent through the contact form." />
      {rows.length === 0 ? (
        <Empty>No inquiries yet.</Empty>
      ) : (
        <ul className="space-y-4">
          {rows.map((i) => (
            <li key={i.id} className="rounded-xl border border-line bg-coal p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {i.name} <span className="font-normal text-mute">· {i.topic}</span>
                  </p>
                  <p className="text-sm text-mute">{formatInZone(i.createdAt, "America/Chicago", "LLL d, yyyy h:mm a ZZZZ")}</p>
                </div>
                <Badge value={i.status} />
              </div>
              <p className="mt-3 whitespace-pre-wrap text-white/85">{i.message}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                <a className="text-volt underline" href={`mailto:${i.email}?subject=${encodeURIComponent(`Re: ${i.topic} — AB1 Goalkeeping`)}`}>
                  Reply to {i.email}
                </a>
                {i.phone && (
                  <a className="text-volt underline" href={`tel:${i.phone.replace(/[^\d+]/g, "")}`}>
                    Call {i.phone}
                  </a>
                )}
                {(["new", "replied", "archived"] as const)
                  .filter((s) => s !== i.status)
                  .map((s) => (
                    <form key={s} action={setInquiryStatus}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className="rounded-md border border-line px-2.5 py-1 text-xs hover:border-white">Mark {s}</button>
                    </form>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
