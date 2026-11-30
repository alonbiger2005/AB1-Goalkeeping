import { count, eq, inArray } from "drizzle-orm";
import { AdminNav } from "@/components/admin/AdminNav";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [[pending], [inquiries], [conflicts]] = await Promise.all([
    db().select({ n: count() }).from(schema.bookings).where(inArray(schema.bookings.status, ["pending"])),
    db().select({ n: count() }).from(schema.inquiries).where(eq(schema.inquiries.status, "new")),
    db().select({ n: count() }).from(schema.bookings).where(inArray(schema.bookings.syncStatus, ["conflict", "error"])),
  ]);
  return (
    <div className="lg:flex">
      <AdminNav admin={{ name: admin.name, email: admin.email }} counts={{ pending: pending.n, inquiries: inquiries.n, conflicts: conflicts.n }} />
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">{children}</main>
    </div>
  );
}
