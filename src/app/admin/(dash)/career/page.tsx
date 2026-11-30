import { asc } from "drizzle-orm";
import { CareerEditor } from "@/components/admin/CareerEditor";
import { Badge, Panel, PageTitle } from "@/components/admin/primitives";
import { db, schema } from "@/db";

export const metadata = { title: "Career" };

export default async function CareerAdmin() {
  const rows = await db().select().from(schema.careerEntries).orderBy(asc(schema.careerEntries.sortOrder));
  return (
    <>
      <PageTitle
        title="Playing career"
        description="Only publish achievements that are verified (with a source link) or that you personally confirm. Items marked Pending never appear on the site."
      />
      <div className="space-y-6">
        {rows.map((r) => (
          <Panel key={r.id} title={r.organization} description={<span className="flex gap-2"><Badge value={r.verification} />{r.published ? <Badge value="confirmed" label="published" /> : <Badge value="none" label="hidden" />}</span>}>
            <CareerEditor entry={{ ...r, achievements: r.achievements, stats: r.stats, sources: r.sources }} />
          </Panel>
        ))}
        <Panel title="Add career entry">
          <CareerEditor
            entry={{ organization: "", team: null, periodLabel: "", country: null, level: null, position: "Goalkeeper", summary: null, logoUrl: null, sortOrder: rows.length + 1, verification: "founder_provided", published: false, achievements: [], stats: [], sources: [] }}
          />
        </Panel>
      </div>
    </>
  );
}
