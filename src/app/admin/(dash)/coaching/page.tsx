import { asc } from "drizzle-orm";
import { deleteCoachingEntry, saveCoachingEntry } from "@/app/admin/actions";
import { Badge, Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { db, schema } from "@/db";

export const metadata = { title: "Coaching" };

type Row = typeof schema.coachingEntries.$inferSelect;

function EntryForm({ r }: { r?: Row }) {
  return (
    <AdminForm action={saveCoachingEntry} className="space-y-3" resetOnSuccess={!r}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Organization"><input name="organization" defaultValue={r?.organization} className="field" required /></Field>
        <Field label="Role"><input name="role" defaultValue={r?.role} className="field" required /></Field>
        <Field label="Period (optional)" hint="Only add dates you can confirm."><input name="periodLabel" defaultValue={r?.periodLabel ?? ""} className="field" /></Field>
        <Field label="Order"><input name="sortOrder" type="number" defaultValue={r?.sortOrder ?? 9} className="field" /></Field>
      </div>
      <Field label="Summary"><textarea name="summary" rows={3} defaultValue={r?.summary ?? ""} className="field" /></Field>
      <Field label="Highlights (one per line)"><textarea name="highlights" rows={2} defaultValue={r?.highlights.join("\n")} className="field" /></Field>
      <Field label="Verification">
        <select name="verification" defaultValue={r?.verification ?? "founder_provided"} className="field">
          <option value="verified">Verified (official source)</option>
          <option value="founder_provided">Founder-provided</option>
          <option value="pending">Pending (hidden)</option>
        </select>
      </Field>
      <Toggle name="published" label="Published" defaultChecked={r?.published ?? false} />
      <Submit>{r ? "Save" : "Add"}</Submit>
    </AdminForm>
  );
}

export default async function CoachingAdmin() {
  const rows = await db().select().from(schema.coachingEntries).orderBy(asc(schema.coachingEntries.sortOrder));
  return (
    <>
      <PageTitle title="Coaching experience" description="Do not add certifications, dates or statistics you can't confirm." />
      <div className="grid gap-6 xl:grid-cols-2">
        {rows.map((r) => (
          <Panel key={r.id} title={r.organization} description={<span className="flex gap-2"><Badge value={r.verification} />{r.published ? <Badge value="confirmed" label="published" /> : <Badge value="none" label="hidden" />}</span>}>
            <EntryForm r={r} />
            <form action={deleteCoachingEntry} className="mt-3">
              <input type="hidden" name="id" value={r.id} />
              <button className="text-xs text-mute hover:text-danger">Delete</button>
            </form>
          </Panel>
        ))}
        <Panel title="Add coaching experience"><EntryForm /></Panel>
      </div>
    </>
  );
}
