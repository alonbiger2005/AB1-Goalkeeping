import "server-only";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { DateTime } from "luxon";
import { db, schema } from "@/db";
import type { Achievement, CareerEntry, StatItem } from "@/db/schema";
import { getSetting } from "@/lib/settings";

/* Public read model. Only published, approved content is returned and
 * "pending" claims are always stripped. */

export type CareerMedia = { id: string; kind: string; title: string; url: string | null; embedUrl: string | null; alt: string; credit: string | null; sourceUrl: string | null };
export type PublicCareerEntry = Omit<CareerEntry, "achievements" | "stats"> & { achievements: Achievement[]; stats: StatItem[]; media: CareerMedia[] };

const PUBLIC_RIGHTS = ["founder_owned", "licensed", "permission_granted", "founder_approved"] as const;

export async function getPublicCareer(): Promise<PublicCareerEntry[]> {
  const rows = await db()
    .select()
    .from(schema.careerEntries)
    .where(and(eq(schema.careerEntries.published, true), inArray(schema.careerEntries.verification, ["verified", "founder_provided"])))
    .orderBy(asc(schema.careerEntries.sortOrder));
  const media = await db()
    .select()
    .from(schema.mediaAssets)
    .where(and(eq(schema.mediaAssets.published, true), inArray(schema.mediaAssets.rights, [...PUBLIC_RIGHTS])))
    .orderBy(asc(schema.mediaAssets.sortOrder));
  return rows.map((r) => ({
    ...r,
    achievements: (r.achievements ?? []).filter((a) => a.status !== "pending"),
    stats: (r.stats ?? []).filter((s) => !s.pending),
    media: media
      .filter((m) => m.careerEntryId === r.id)
      .map((m) => ({ id: m.id, kind: m.kind, title: m.title, url: m.url, embedUrl: m.embedUrl, alt: m.alt, credit: m.credit, sourceUrl: m.sourceUrl })),
  }));
}

export async function getPublicCoaching() {
  return db()
    .select()
    .from(schema.coachingEntries)
    .where(and(eq(schema.coachingEntries.published, true), inArray(schema.coachingEntries.verification, ["verified", "founder_provided"])))
    .orderBy(asc(schema.coachingEntries.sortOrder));
}

export async function getPublicMedia() {
  return db()
    .select()
    .from(schema.mediaAssets)
    .where(and(eq(schema.mediaAssets.published, true), inArray(schema.mediaAssets.rights, [...PUBLIC_RIGHTS])))
    .orderBy(asc(schema.mediaAssets.sortOrder));
}

export async function getPublicTestimonials() {
  return db()
    .select()
    .from(schema.testimonials)
    .where(and(eq(schema.testimonials.published, true), eq(schema.testimonials.permissionConfirmed, true)))
    .orderBy(asc(schema.testimonials.sortOrder));
}

export async function getActivePrograms() {
  return db().select().from(schema.trainingPrograms).where(eq(schema.trainingPrograms.active, true)).orderBy(asc(schema.trainingPrograms.sortOrder));
}

export async function getActiveLocations() {
  return db().select().from(schema.locations).where(eq(schema.locations.active, true)).orderBy(asc(schema.locations.sortOrder));
}

/** Upcoming "where Alon is" date ranges, per location, soonest first. */
export async function getUpcomingSeasons() {
  const today = DateTime.now().setZone("America/Chicago").toISODate()!;
  return db()
    .select({ locationId: schema.locationSeasons.locationId, startDate: schema.locationSeasons.startDate, endDate: schema.locationSeasons.endDate, label: schema.locationSeasons.label })
    .from(schema.locationSeasons)
    .where(gte(schema.locationSeasons.endDate, today))
    .orderBy(asc(schema.locationSeasons.startDate));
}

export const getProfile = () => getSetting("profile");
export const getAnnouncement = () => getSetting("announcement");
export const getMethod = () => getSetting("method");
export const getVenmo = () => getSetting("venmo");
export const getBookingSettings = () => getSetting("booking");
export const getPolicies = () => getSetting("policies");

export const CATEGORY_LABELS: Record<string, string> = {
  playing_career: "Playing Career",
  highlights: "Goalkeeper Highlights",
  private_training: "Private Training",
  camps: "Soccer Camps",
  international: "International",
};

export function smsHref(phoneE164: string) {
  return `sms:${phoneE164}`;
}

/**
 * The most recent highlight videos: taken from the latest career stages first
 * (e.g. Maryville & Dream FC, then Ravenwood), without duplicates.
 */
export function recentHighlightVideos(career: PublicCareerEntry[], count = 2): CareerMedia[] {
  const out: CareerMedia[] = [];
  for (const entry of [...career].reverse()) {
    for (const m of entry.media) {
      if (m.kind === "video" && m.embedUrl && !out.some((o) => o.embedUrl === m.embedUrl)) out.push(m);
    }
  }
  return out.slice(0, count);
}
