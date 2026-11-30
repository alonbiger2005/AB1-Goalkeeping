import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Achievement, CareerEntry, StatItem } from "@/db/schema";
import { getSetting } from "@/lib/settings";

/* Public read model. Only published, approved content is returned and
 * "pending" claims are always stripped. */

export type PublicCareerEntry = Omit<CareerEntry, "achievements" | "stats"> & { achievements: Achievement[]; stats: StatItem[] };

export async function getPublicCareer(): Promise<PublicCareerEntry[]> {
  const rows = await db()
    .select()
    .from(schema.careerEntries)
    .where(and(eq(schema.careerEntries.published, true), inArray(schema.careerEntries.verification, ["verified", "founder_provided"])))
    .orderBy(asc(schema.careerEntries.sortOrder));
  return rows.map((r) => ({
    ...r,
    achievements: (r.achievements ?? []).filter((a) => a.status !== "pending"),
    stats: (r.stats ?? []).filter((s) => !s.pending),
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
    .where(and(eq(schema.mediaAssets.published, true), inArray(schema.mediaAssets.rights, ["founder_owned", "licensed", "permission_granted"])))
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
