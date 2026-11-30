import { asc } from "drizzle-orm";
import { saveProgram } from "@/app/admin/actions";
import { Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { formatUSD } from "@/lib/pricing";

export const metadata = { title: "Pricing" };

export default async function PricingPage() {
  const programs = await db().select().from(schema.trainingPrograms).orderBy(asc(schema.trainingPrograms.sortOrder));
  return (
    <>
      <PageTitle title="Pricing & programs" description="Prices are per goalkeeper, per session. Changes apply to new requests; existing bookings keep their original price. No referral discounts are active." />
      <div className="grid gap-6 xl:grid-cols-3">
        {programs.map((p) => (
          <Panel key={p.id} title={p.name} description={`Currently ${formatUSD(p.pricePerPlayerCents)} per goalkeeper · ${p.minPlayers}–${p.maxPlayers} players`}>
            <AdminForm action={saveProgram} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <Field label="Name">
                <input name="name" defaultValue={p.name} className="field" required />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Price ($)">
                  <input name="price" type="number" step="0.01" min="0" defaultValue={p.pricePerPlayerCents / 100} className="field" required />
                </Field>
                <Field label="Min players">
                  <input name="minPlayers" type="number" min={1} max={20} defaultValue={p.minPlayers} className="field" required />
                </Field>
                <Field label="Max players">
                  <input name="maxPlayers" type="number" min={1} max={20} defaultValue={p.maxPlayers} className="field" required />
                </Field>
              </div>
              <Field label="Tagline">
                <input name="tagline" defaultValue={p.tagline ?? ""} className="field" />
              </Field>
              <Field label="Description">
                <textarea name="description" rows={3} defaultValue={p.description ?? ""} className="field" />
              </Field>
              <Field label="Training focus (one per line)">
                <textarea name="focus" rows={3} defaultValue={p.focus.join("\n")} className="field" />
              </Field>
              <Toggle name="active" label="Offered (visible & bookable)" defaultChecked={p.active} />
              <Submit>Save</Submit>
            </AdminForm>
          </Panel>
        ))}
      </div>
    </>
  );
}
