/**
 * Idempotently add/link the curated career photos and highlight videos
 * (scripts/career-media-data.ts). Safe to re-run: rows are matched by
 * (url, career section). Existing rows keep any later admin edits to
 * "published"/"rights" unless they were still the untouched seed defaults.
 *
 *   npm run media:sync
 */
import { config } from "dotenv";
import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { CAREER_MEDIA, HIDDEN_SECTIONS, REMOVED_MEDIA_URLS, youtubeEmbed } from "./career-media-data";

config({ path: ".env.local" });
config();

export async function syncCareerMedia(databaseUrl = process.env.DATABASE_URL!) {
  const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const pool = new Pool({ connectionString: databaseUrl, ssl: local ? undefined : { rejectUnauthorized: false } });
  const db = drizzle(pool, { schema });

  // Sections removed from the site at the founder's request (kept, unpublished).
  for (const prefix of HIDDEN_SECTIONS) {
    await db.update(schema.careerEntries).set({ published: false, updatedAt: new Date() }).where(like(schema.careerEntries.organization, `${prefix}%`));
  }
  if (REMOVED_MEDIA_URLS.length) await db.delete(schema.mediaAssets).where(inArray(schema.mediaAssets.url, REMOVED_MEDIA_URLS));

  const entries = await db.select().from(schema.careerEntries);
  const sectionId = (name: string) => {
    if (!name) return null;
    return entries.find((e) => e.organization === name)?.id ?? null;
  };

  let added = 0;
  let updated = 0;
  for (const m of CAREER_MEDIA) {
    const careerEntryId = sectionId(m.section);
    if (m.section && !careerEntryId) {
      console.warn(`! No career section "${m.section}" — skipped ${m.title}`);
      continue;
    }
    const values = {
      title: m.title,
      category: m.category,
      kind: m.kind,
      url: m.url,
      embedUrl: m.kind === "video" ? youtubeEmbed(m.url) : null,
      alt: m.alt,
      credit: m.credit,
      sourceUrl: m.sourceUrl,
      careerEntryId,
      sortOrder: m.sortOrder,
    };
    const existing = await db
      .select()
      .from(schema.mediaAssets)
      .where(
        and(
          eq(schema.mediaAssets.url, m.url),
          careerEntryId ? or(eq(schema.mediaAssets.careerEntryId, careerEntryId), isNull(schema.mediaAssets.careerEntryId)) : isNull(schema.mediaAssets.careerEntryId),
        ),
      );
    const row = existing.find((e) => e.careerEntryId === careerEntryId) ?? existing.find((e) => !e.careerEntryId);
    if (row) {
      const untouched = row.rights === "pending" && !row.published; // still the original hidden seed row
      await db
        .update(schema.mediaAssets)
        .set({ ...values, ...(untouched ? { rights: m.rights, published: m.rights !== "pending" } : {}) })
        .where(eq(schema.mediaAssets.id, row.id));
      updated++;
    } else {
      await db.insert(schema.mediaAssets).values({ ...values, rights: m.rights, published: m.rights !== "pending" });
      added++;
    }
  }
  // Remove stale links: a curated URL attached to a section it no longer belongs to.
  let relinked = 0;
  for (const url of new Set(CAREER_MEDIA.map((m) => m.url))) {
    const allowed = new Set(CAREER_MEDIA.filter((m) => m.url === url).map((m) => sectionId(m.section)));
    const rows = await db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.url, url));
    for (const r of rows) {
      if (!allowed.has(r.careerEntryId)) {
        await db.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, r.id));
        relinked++;
      }
    }
  }
  console.log(`Career media synced: ${added} added, ${updated} updated, ${relinked} stale link(s) removed.`);
  await pool.end();
}

if (process.argv[1]?.endsWith("sync-career-media.ts")) {
  syncCareerMedia().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
