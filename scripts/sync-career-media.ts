/**
 * Idempotently add/link the curated career photos and highlight videos
 * (scripts/career-media-data.ts). Safe to re-run: rows are matched by
 * (url, career section). Existing rows keep any later admin edits to
 * "published"/"rights" unless they were still the untouched seed defaults.
 *
 *   npm run media:sync
 */
import { config } from "dotenv";
import { and, eq, isNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { CAREER_MEDIA, TOUR_UPDATE, youtubeEmbed } from "./career-media-data";

config({ path: ".env.local" });
config();

export async function syncCareerMedia(databaseUrl = process.env.DATABASE_URL!) {
  const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const pool = new Pool({ connectionString: databaseUrl, ssl: local ? undefined : { rejectUnauthorized: false } });
  const db = drizzle(pool, { schema });

  // Publish the 2026 tour section (founder-confirmed via his own post).
  await db
    .update(schema.careerEntries)
    .set({ ...TOUR_UPDATE.values, updatedAt: new Date() })
    .where(and(eq(schema.careerEntries.organization, TOUR_UPDATE.organization), eq(schema.careerEntries.verification, "pending")));

  const entries = await db.select().from(schema.careerEntries);
  const sectionId = (name: string) => {
    if (!name) return null;
    // The tour entry is renamed above, so match it by prefix.
    const match = name.startsWith("International Tour") ? entries.find((e) => e.organization.startsWith("International Tour")) : entries.find((e) => e.organization === name);
    return match?.id ?? null;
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
  console.log(`Career media synced: ${added} added, ${updated} updated.`);
  await pool.end();
}

if (process.argv[1]?.endsWith("sync-career-media.ts")) {
  syncCareerMedia().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
