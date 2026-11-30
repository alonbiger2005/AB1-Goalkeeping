import { asc } from "drizzle-orm";
import { deleteMedia, saveMedia } from "@/app/admin/actions";
import { Badge, Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { CATEGORY_LABELS } from "@/lib/content";

export const metadata = { title: "Media" };
type Row = typeof schema.mediaAssets.$inferSelect;

const RIGHTS = [
  ["founder_owned", "I own this (taken by me / my family)"],
  ["permission_granted", "Owner gave written permission"],
  ["licensed", "Licensed"],
  ["founder_approved", "Third-party photo — published at my request (credited)"],
  ["pending", "Rights not confirmed (hidden)"],
] as const;

function MediaForm({ r, sections }: { r?: Row; sections: { id: string; organization: string }[] }) {
  return (
    <AdminForm action={saveMedia} className="space-y-3" resetOnSuccess={!r}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Title"><input name="title" defaultValue={r?.title} className="field" required /></Field>
        <Field label="Type">
          <select name="kind" defaultValue={r?.kind ?? "image"} className="field">
            <option value="image">Photo</option>
            <option value="video">Video (YouTube / Vimeo / Hudl link)</option>
          </select>
        </Field>
        <Field label="Category">
          <select name="category" defaultValue={r?.category ?? "playing_career"} className="field">
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Career section (optional)">
          <select name="careerEntryId" defaultValue={r?.careerEntryId ?? ""} className="field">
            <option value="">— Media page only —</option>
            {sections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.organization}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Rights">
          <select name="rights" defaultValue={r?.rights ?? "pending"} className="field">
            {RIGHTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Link (video URL or image URL)"><input name="url" defaultValue={r?.url ?? ""} className="field" /></Field>
      {!r && <Field label="…or upload a photo (JPEG/PNG/WebP, max 10 MB)"><input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="field" /></Field>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Alt text (describe the image)"><input name="alt" defaultValue={r?.alt} className="field" /></Field>
        <Field label="Credit"><input name="credit" defaultValue={r?.credit ?? ""} className="field" /></Field>
        <Field label="Order"><input name="sortOrder" type="number" defaultValue={r?.sortOrder ?? 0} className="field" /></Field>
      </div>
      <p className="text-xs text-mute">Never publish photos of other athletes (especially minors) without written permission from a parent or guardian.</p>
      <Toggle name="published" label="Published" defaultChecked={r?.published ?? false} />
      <Submit>{r ? "Save" : "Add media"}</Submit>
    </AdminForm>
  );
}

export default async function MediaAdmin() {
  const [rows, sections] = await Promise.all([
    db().select().from(schema.mediaAssets).orderBy(asc(schema.mediaAssets.sortOrder)),
    db().select({ id: schema.careerEntries.id, organization: schema.careerEntries.organization }).from(schema.careerEntries).orderBy(asc(schema.careerEntries.sortOrder)),
  ]);
  return (
    <>
      <PageTitle title="Media" description="Only media you own or have permission to use can be published. Items with unconfirmed rights stay hidden." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Add media"><MediaForm sections={sections} /></Panel>
        {rows.map((r) => (
          <Panel key={r.id} title={r.title} description={<span className="flex gap-2"><Badge value={r.rights} />{r.published ? <Badge value="confirmed" label="published" /> : <Badge value="none" label="hidden" />}</span>}>
            {r.kind === "image" && r.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.url} alt={r.alt} className="mb-4 max-h-48 rounded-lg object-cover" />
            )}
            {r.kind === "video" && r.url && <p className="mb-3 break-all text-sm"><a href={r.url} target="_blank" rel="noopener noreferrer" className="text-volt underline">{r.url}</a></p>}
            {r.careerEntryId && <p className="mb-2 text-xs text-mute">Shown in: {sections.find((c) => c.id === r.careerEntryId)?.organization}</p>}
            {r.sourceUrl && (
              <p className="mb-3 break-all text-xs text-mute">
                Source:{" "}
                <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {r.sourceUrl}
                </a>
              </p>
            )}
            <MediaForm r={r} sections={sections} />
            <form action={deleteMedia} className="mt-3">
              <input type="hidden" name="id" value={r.id} />
              <button className="text-xs text-mute hover:text-danger">Delete</button>
            </form>
          </Panel>
        ))}
      </div>
    </>
  );
}
