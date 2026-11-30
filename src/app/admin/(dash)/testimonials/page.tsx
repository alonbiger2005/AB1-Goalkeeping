import { asc } from "drizzle-orm";
import { deleteTestimonial, saveTestimonial } from "@/app/admin/actions";
import { Badge, Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { db, schema } from "@/db";

export const metadata = { title: "Testimonials" };
type Row = typeof schema.testimonials.$inferSelect;

function TForm({ r }: { r?: Row }) {
  return (
    <AdminForm action={saveTestimonial} className="space-y-3" resetOnSuccess={!r}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Quote (exact words)"><textarea name="quote" rows={3} defaultValue={r?.quote} className="field" required /></Field>
      <Field label="Attribution" hint="Do not use a minor's name. e.g. “Parent of a U14 goalkeeper, Brentwood”."><input name="attribution" defaultValue={r?.attribution} className="field" required /></Field>
      <Field label="Order"><input name="sortOrder" type="number" defaultValue={r?.sortOrder ?? 0} className="field" /></Field>
      <Toggle name="permissionConfirmed" label="I have written permission to publish this" defaultChecked={r?.permissionConfirmed} />
      <Toggle name="published" label="Published" defaultChecked={r?.published} />
      <Submit>{r ? "Save" : "Add testimonial"}</Submit>
    </AdminForm>
  );
}

export default async function TestimonialsAdmin() {
  const rows = await db().select().from(schema.testimonials).orderBy(asc(schema.testimonials.sortOrder));
  return (
    <>
      <PageTitle title="Testimonials" description="The homepage testimonial section only appears once at least one real, approved testimonial is published. Never write testimonials yourself." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Add testimonial"><TForm /></Panel>
        {rows.map((r) => (
          <Panel key={r.id} title={r.attribution} description={<span className="flex gap-2">{r.permissionConfirmed ? <Badge value="verified" label="permission confirmed" /> : <Badge value="pending" label="no permission" />}{r.published ? <Badge value="confirmed" label="published" /> : <Badge value="none" label="hidden" />}</span>}>
            <TForm r={r} />
            <form action={deleteTestimonial} className="mt-3">
              <input type="hidden" name="id" value={r.id} />
              <button className="text-xs text-mute hover:text-danger">Delete</button>
            </form>
          </Panel>
        ))}
      </div>
    </>
  );
}
