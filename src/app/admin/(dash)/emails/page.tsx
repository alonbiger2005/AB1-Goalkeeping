import { desc } from "drizzle-orm";
import { Badge, Empty, PageTitle } from "@/components/admin/primitives";
import { db, schema } from "@/db";
import { emailProvider } from "@/lib/email/send";
import { formatInZone } from "@/lib/scheduling/availability";

export const metadata = { title: "Email log" };

export default async function EmailsPage() {
  const rows = await db().select().from(schema.emailLog).orderBy(desc(schema.emailLog.createdAt)).limit(200);
  const provider = await emailProvider();
  return (
    <>
      <PageTitle
        title="Email log"
        description={
          provider?.kind === "gmail"
            ? `Emails are sent from your Gmail (${provider.from}) and appear in its Sent folder. Every notification attempt is listed below.`
            : provider
              ? `Emails are sent through Resend (${provider.from}). Every notification attempt is listed below.`
              : "Email delivery is NOT set up yet — notifications are recorded here as “skipped no provider” and are not delivered. Connect Google in Calendar (it also sends email from your Gmail)."
        }
      />
      {rows.length === 0 ? (
        <Empty>No emails yet.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-coal text-xs uppercase tracking-wider text-mute">
              <tr>
                <th className="px-4 py-3">Sent</th>
                <th className="px-4 py-3">To</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-mute">{formatInZone(e.createdAt, "America/Chicago", "LLL d, h:mm a")}</td>
                  <td className="px-4 py-3">{e.toAddress}</td>
                  <td className="px-4 py-3">
                    {e.subject}
                    {e.error && <span className="block text-xs text-mute">{e.error}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge value={e.status} />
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
