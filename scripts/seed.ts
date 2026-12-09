/**
 * Idempotent content seed: `npm run db:seed`.
 * Inserts initial content only into EMPTY tables, so it never overwrites
 * edits made in the admin dashboard.
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { DEFAULT_PROGRAMS } from "../src/lib/pricing";
import { placeForLocationName, SCHOOL_SEASONS } from "../src/lib/scheduling/school-calendar";
import { BIO, CAREER, COACHING, LOCATIONS, MEDIA } from "./seed-data";
import { syncCareerMedia } from "./sync-career-media";

config({ path: ".env.local" });
config();

function youtubeEmbed(url: string): string {
  const id = new URL(url).searchParams.get("v");
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export async function seed(databaseUrl = process.env.DATABASE_URL!) {
  const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const pool = new Pool({ connectionString: databaseUrl, ssl: local ? undefined : { rejectUnauthorized: false } });
  const db = drizzle(pool, { schema });
  const empty = async (table: string) => Number((await db.execute(sql.raw(`SELECT count(*)::int AS n FROM ${table}`))).rows[0].n) === 0;

  if (await empty("training_programs")) {
    await db.insert(schema.trainingPrograms).values(DEFAULT_PROGRAMS.map((p) => ({ ...p, focus: [...p.focus] })));
    console.log("· training programs");
  }
  if (await empty("locations")) {
    await db.insert(schema.locations).values(LOCATIONS);
    console.log("· locations");
  }
  if (await empty("location_seasons")) {
    const locs = await db.select().from(schema.locations);
    const rows = locs.flatMap((l) => {
      const place = placeForLocationName(l.name);
      return SCHOOL_SEASONS.filter((x) => x.place === place).map((x) => ({ locationId: l.id, startDate: x.startDate, endDate: x.endDate, label: x.label }));
    });
    if (rows.length) await db.insert(schema.locationSeasons).values(rows);
    console.log("· location seasons (UT Knoxville calendar)");
  }
  if (await empty("career_entries")) {
    await db.insert(schema.careerEntries).values(CAREER);
    console.log("· career entries");
  }
  if (await empty("coaching_entries")) {
    await db.insert(schema.coachingEntries).values(COACHING);
    console.log("· coaching entries");
  }
  if (await empty("media_assets")) {
    await db.insert(schema.mediaAssets).values(
      MEDIA.map((m) => ({
        title: m.title,
        category: m.category,
        kind: "video",
        url: m.url,
        embedUrl: youtubeEmbed(m.url),
        alt: m.title,
        credit: "Alon Biger — YouTube",
        rights: "pending" as const, // founder must confirm footage rights before publishing
        published: false,
        sortOrder: m.sortOrder,
      })),
    );
    console.log("· media inventory (unpublished, rights pending)");
  }
  const hasProfile = (await db.execute(sql`SELECT 1 FROM site_settings WHERE key = 'profile'`)).rows.length > 0;
  if (!hasProfile) {
    await db.insert(schema.siteSettings).values({
      key: "profile",
      value: {
        name: "Alon Biger",
        title: "Founder & Goalkeeper Coach — AB1 Goalkeeping",
        shortBio: BIO.shortBio,
        bio: BIO.bio,
        email: process.env.CONTACT_EMAIL ?? "",
        phoneE164: "+16157673883",
        phoneDisplay: "(615) 767-3883",
        instagram: "alon_biger",
        youtube: "https://www.youtube.com/@alonbiger2005",
        serviceAreas: ["Brentwood / Nashville, TN", "Knoxville, TN"],
        heroImageUrl: "",
        portraitImageUrl: "",
      },
    });
    console.log("· founder profile");
  }
  await pool.end();
  await syncCareerMedia(databaseUrl);
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seed()
    .then(() => console.log("Seed complete."))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
