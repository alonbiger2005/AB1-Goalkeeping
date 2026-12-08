import "server-only";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/* Each setting has a schema and a default. Defaults contain ONLY information
 * supplied by the founder; anything unknown is left empty and surfaced in the
 * admin "Setup checklist" instead of being invented. */

const profile = z.object({
  name: z.string().default("Alon Biger"),
  title: z.string().default("Founder & Goalkeeper Coach — AB1 Goalkeeping"),
  shortBio: z.string().default(""),
  bio: z.array(z.string()).default([]),
  // Set via the CONTACT_EMAIL environment variable or the admin dashboard.
  email: z.string().default(() => process.env.CONTACT_EMAIL ?? ""),
  phoneE164: z.string().default("+16157673883"),
  phoneDisplay: z.string().default("(615) 767-3883"),
  instagram: z.string().default("alon_biger"),
  youtube: z.string().default(""),
  serviceAreas: z.array(z.string()).default(["Brentwood / Nashville, TN", "Maryville / Knoxville, TN"]),
  heroImageUrl: z.string().default(""),
  portraitImageUrl: z.string().default(""),
});

const booking = z.object({
  bookingsEnabled: z.boolean().default(true),
  sessionDurationMinutes: z.number().int().min(15).max(240).nullable().default(null),
  bufferMinutes: z.number().int().min(0).max(240).default(15),
  minNoticeHours: z.number().int().min(0).max(24 * 30).default(24),
  maxAdvanceDays: z.number().int().min(1).max(365).default(45),
  maxSessionsPerDay: z.number().int().min(1).max(20).default(4),
  slotIntervalMinutes: z.number().int().min(5).max(120).default(30),
  /** When true, a booking is confirmed instantly (calendar event + confirmation
   * emails). When false, each booking waits for the coach's approval. */
  autoConfirm: z.boolean().default(true),
  /** When true, public slots are only offered while Google Calendar is connected and readable. */
  calendarRequired: z.boolean().default(true),
  pausedMessage: z.string().default("Online booking is temporarily paused. Please contact Alon directly to arrange a session."),
});

const venmo = z.object({
  username: z.string().default(""), // founder must supply – never invented
  qrImageUrl: z.string().default(""),
  isBusinessProfile: z.boolean().default(false),
  note: z.string().default("Payment is collected after your training session via Venmo / Zelle."),
});

const announcement = z.object({
  enabled: z.boolean().default(false),
  message: z.string().default(""),
  linkLabel: z.string().default(""),
  linkHref: z.string().default(""),
});

const method = z.object({
  approved: z.boolean().default(false),
  intro: z
    .string()
    .default(
      "A structured approach to goalkeeper development, built around six core areas of the position. This framework is a working draft and will be finalized by Alon.",
    ),
  pillars: z
    .array(z.object({ title: z.string(), description: z.string() }))
    .default([
      { title: "Shot-Stopping & Handling", description: "Set position, hand shapes and secure catching, parrying and diving technique." },
      { title: "Footwork & Positioning", description: "Efficient movement, angle play and starting positions relative to the ball and goal." },
      { title: "Crosses & Aerial Control", description: "Reading flight, timing, take-off and commanding the six-yard box." },
      { title: "One-on-One Situations", description: "Closing down, body shape, timing and decision making when the striker is through." },
      { title: "Distribution & Playing with the Feet", description: "Passing, throwing, kicking and composure when building out from the back." },
      { title: "Communication & Mentality", description: "Organizing the defense, staying focused and responding to mistakes with confidence." },
    ]),
});

const policies = z.object({
  privacyReviewed: z.boolean().default(false),
  waiverEnabled: z.boolean().default(false),
  waiverReviewed: z.boolean().default(false),
  waiverText: z.string().default(""),
  trainingLocationNote: z
    .string()
    .default("Sessions take place at outdoor fields in the selected area. The exact field is confirmed by Alon when your booking is approved."),
});

export const SETTINGS = { profile, booking, venmo, announcement, method, policies } as const;
export type SettingKey = keyof typeof SETTINGS;
export type Settings = { [K in SettingKey]: z.infer<(typeof SETTINGS)[K]> };
export type BookingSettings = Settings["booking"];

export function defaultSetting<K extends SettingKey>(key: K): Settings[K] {
  return SETTINGS[key].parse({}) as Settings[K];
}

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await db().query.siteSettings.findFirst({ where: eq(schema.siteSettings.key, key) });
  const parsed = SETTINGS[key].safeParse(row?.value ?? {});
  return (parsed.success ? parsed.data : defaultSetting(key)) as Settings[K];
}

export async function setSetting<K extends SettingKey>(key: K, value: Partial<Settings[K]>): Promise<Settings[K]> {
  const current = await getSetting(key);
  const next = SETTINGS[key].parse({ ...current, ...value }) as Settings[K];
  await db()
    .insert(schema.siteSettings)
    .values({ key, value: next as object })
    .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value: next as object, updatedAt: new Date() } });
  return next;
}
