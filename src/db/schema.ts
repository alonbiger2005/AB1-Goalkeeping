import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const bookingStatus = pgEnum("booking_status", [
  "pending", // request submitted, awaiting coach approval
  "proposed", // coach proposed a different time, awaiting parent response
  "confirmed", // approved and (if required) placed on Google Calendar
  "completed", // session took place
  "declined", // coach declined the request
  "cancelled", // cancelled after confirmation (or withdrawn)
]);

export const paymentStatus = pgEnum("payment_status", [
  "not_due", // not confirmed yet
  "unpaid", // due after training via Venmo / Zelle
  "paid",
  "waived",
  "refunded",
]);

export const syncStatus = pgEnum("sync_status", [
  "none", // no calendar event expected (not confirmed yet)
  "synced", // event exists and matches booking
  "error", // last calendar operation failed – retry available
  "conflict", // external calendar change conflicts with booking – needs review
  "not_connected", // confirmed while calendar integration was optional/disconnected
]);

export const verificationStatus = pgEnum("verification_status", [
  "verified", // confirmed on an official/primary source
  "founder_provided", // supplied by the founder, not independently verified
  "pending", // awaiting founder confirmation – never shown publicly
]);

export const mediaRights = pgEnum("media_rights", [
  "founder_owned",
  "licensed",
  "permission_granted",
  "pending", // never shown publicly
  "founder_approved", // third-party photo (e.g. newspaper, team account) published at the founder's request, credited to its source
]);

export const mediaCategory = pgEnum("media_category", [
  "playing_career",
  "highlights",
  "private_training",
  "camps",
  "international",
]);

/* ------------------------------------------------------------------ */
/* Admin & security                                                     */
/* ------------------------------------------------------------------ */

export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("owner"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

/** Generic fixed-window rate limiter (login attempts, public forms). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Site content                                                         */
/* ------------------------------------------------------------------ */

/** Key/value JSON settings: profile, booking rules, venmo, announcement… */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Achievement = { text: string; status: "verified" | "founder_provided" | "pending"; sourceUrl?: string };
export type StatItem = { label: string; value: string; context?: string; sourceUrl?: string; pending?: boolean };
export type SourceLink = { label: string; url: string };

export const careerEntries = pgTable("career_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  organization: text("organization").notNull(),
  team: text("team"),
  periodLabel: text("period_label").notNull(),
  startYear: integer("start_year"),
  endYear: integer("end_year"),
  country: text("country"),
  level: text("level"),
  position: text("position").notNull().default("Goalkeeper"),
  summary: text("summary"),
  achievements: jsonb("achievements").$type<Achievement[]>().notNull().default([]),
  stats: jsonb("stats").$type<StatItem[]>().notNull().default([]),
  sources: jsonb("sources").$type<SourceLink[]>().notNull().default([]),
  logoUrl: text("logo_url"),
  verification: verificationStatus("verification").notNull().default("pending"),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coachingEntries = pgTable("coaching_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  organization: text("organization").notNull(),
  role: text("role").notNull(),
  periodLabel: text("period_label"),
  summary: text("summary"),
  highlights: jsonb("highlights").$type<string[]>().notNull().default([]),
  sources: jsonb("sources").$type<SourceLink[]>().notNull().default([]),
  verification: verificationStatus("verification").notNull().default("pending"),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  category: mediaCategory("category").notNull(),
  kind: text("kind").notNull(), // 'image' | 'video'
  url: text("url"), // image URL (storage or external)
  storagePath: text("storage_path"),
  embedUrl: text("embed_url"), // YouTube/Vimeo/Hudl embed URL
  alt: text("alt").notNull().default(""),
  credit: text("credit"),
  sourceUrl: text("source_url"), // where the media was found (post, article, video page)
  /** Optional: show this item inside a playing-career section. */
  careerEntryId: uuid("career_entry_id").references(() => careerEntries.id, { onDelete: "set null" }),
  rights: mediaRights("rights").notNull().default("pending"),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  quote: text("quote").notNull(),
  attribution: text("attribution").notNull(), // e.g. "Parent of a U14 goalkeeper" – no minor names
  permissionConfirmed: boolean("permission_confirmed").notNull().default(false),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Training programs, locations & availability                          */
/* ------------------------------------------------------------------ */

export const trainingPrograms = pgTable("training_programs", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  description: text("description"),
  focus: jsonb("focus").$type<string[]>().notNull().default([]),
  pricePerPlayerCents: integer("price_per_player_cents").notNull(),
  minPlayers: integer("min_players").notNull(),
  maxPlayers: integer("max_players").notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  area: text("area").notNull(), // e.g. "Brentwood / Nashville, TN"
  address: text("address"), // public field/park address, optional
  timezone: text("timezone").notNull(), // IANA zone, e.g. America/Chicago
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Recurring weekly availability, interpreted in the location's time zone. */
export const availabilityRules = pgTable(
  "availability_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(), // ISO 1=Mon … 7=Sun
    startTime: text("start_time").notNull(), // "HH:MM" local
    endTime: text("end_time").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("availability_rules_location_idx").on(t.locationId)],
);

/**
 * Where the coach is, by date: a location's weekly hours apply only inside its
 * seasons (e.g. Knoxville during the UT school year, Brentwood during breaks).
 * A location with no seasons uses its weekly hours on every date.
 */
export const locationSeasons = pgTable(
  "location_seasons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(), // inclusive, local
    endDate: date("end_date").notNull(), // inclusive, local
    label: text("label").notNull().default(""),
  },
  (t) => [index("location_seasons_location_idx").on(t.locationId)],
);

/** Date-specific changes: block a day/time, or open extra time. */
export const availabilityOverrides = pgTable(
  "availability_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    date: date("date").notNull(), // local calendar date
    locationId: uuid("location_id").references(() => locations.id, { onDelete: "cascade" }), // null = all locations
    kind: text("kind").notNull(), // 'block' | 'extra'
    startTime: text("start_time"), // null + kind=block → whole day
    endTime: text("end_time"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("availability_overrides_date_idx").on(t.date)],
);

/* ------------------------------------------------------------------ */
/* Customers & bookings                                                 */
/* ------------------------------------------------------------------ */

export const guardians = pgTable("guardians", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(), // stored lower-cased
  phone: text("phone").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const athletes = pgTable(
  "athletes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guardianId: uuid("guardian_id")
      .notNull()
      .references(() => guardians.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ageGroup: text("age_group").notNull(),
    experienceLevel: text("experience_level").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("athletes_guardian_idx").on(t.guardianId)],
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(),
    manageTokenHash: text("manage_token_hash").notNull(),
    guardianId: uuid("guardian_id")
      .notNull()
      .references(() => guardians.id),
    athleteId: uuid("athlete_id")
      .notNull()
      .references(() => athletes.id),
    programId: uuid("program_id")
      .notNull()
      .references(() => trainingPrograms.id),
    programName: text("program_name").notNull(),
    playerCount: integer("player_count").notNull(),
    pricePerPlayerCents: integer("price_per_player_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id),
    locationName: text("location_name").notNull(),
    timezone: text("timezone").notNull(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    /** Which session this booking belongs to: the booking id for an individual
     * session, "<programId>@<start ISO>" for a shared group session. Confirmed
     * bookings may only overlap when their session keys are equal (DB constraint). */
    sessionKey: text("session_key").notNull(),
    proposedStartAt: timestamp("proposed_start_at", { withTimezone: true }),
    proposedEndAt: timestamp("proposed_end_at", { withTimezone: true }),
    proposalMessage: text("proposal_message"),
    goals: text("goals"),
    status: bookingStatus("status").notNull().default("pending"),
    paymentStatus: paymentStatus("payment_status").notNull().default("not_due"),
    calendarEventId: text("calendar_event_id"),
    calendarId: text("calendar_id"),
    syncStatus: syncStatus("sync_status").notNull().default("none"),
    syncMessage: text("sync_message"),
    adminNotes: text("admin_notes"),
    policyAcknowledgedAt: timestamp("policy_acknowledged_at", { withTimezone: true }),
    waiverAcceptedAt: timestamp("waiver_accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    index("bookings_start_idx").on(t.startAt),
    index("bookings_status_idx").on(t.status),
    index("bookings_guardian_idx").on(t.guardianId),
    uniqueIndex("bookings_calendar_event_idx").on(t.calendarEventId),
  ],
);

export const bookingEvents = pgTable(
  "booking_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    message: text("message").notNull(),
    actor: text("actor").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("booking_events_booking_idx").on(t.bookingId)],
);

export const paymentRecords = pgTable(
  "payment_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    status: paymentStatus("status").notNull(),
    amountCents: integer("amount_cents").notNull(),
    method: text("method").notNull().default("venmo"),
    note: text("note"),
    recordedBy: text("recorded_by").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_records_booking_idx").on(t.bookingId)],
);

/* ------------------------------------------------------------------ */
/* Integrations                                                         */
/* ------------------------------------------------------------------ */

export const calendarConnections = pgTable("calendar_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: text("provider").notNull().default("google"),
  accountEmail: text("account_email"),
  calendarId: text("calendar_id").notNull().default("primary"),
  calendarSummary: text("calendar_summary"),
  refreshTokenEnc: text("refresh_token_enc"),
  accessTokenEnc: text("access_token_enc"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  scopes: text("scopes"),
  status: text("status").notNull().default("connected"), // connected | needs_reauth | error | disconnected
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  lastError: text("last_error"),
  syncToken: text("sync_token"),
  channelId: text("channel_id"),
  channelResourceId: text("channel_resource_id"),
  channelTokenHash: text("channel_token_hash"),
  channelExpiresAt: timestamp("channel_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inquiries = pgTable("inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"), // new | replied | archived
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailLog = pgTable(
  "email_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    toAddress: text("to_address").notNull(),
    subject: text("subject").notNull(),
    template: text("template").notNull(),
    status: text("status").notNull(), // sent | failed | skipped_no_provider
    providerId: text("provider_id"),
    error: text("error"),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_log_created_idx").on(t.createdAt)],
);

export type Booking = typeof bookings.$inferSelect;
export type TrainingProgram = typeof trainingPrograms.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type AvailabilityRule = typeof availabilityRules.$inferSelect;
export type AvailabilityOverride = typeof availabilityOverrides.$inferSelect;
export type LocationSeason = typeof locationSeasons.$inferSelect;
export type CalendarConnection = typeof calendarConnections.$inferSelect;
export type CareerEntry = typeof careerEntries.$inferSelect;
export type CoachingEntry = typeof coachingEntries.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type Testimonial = typeof testimonials.$inferSelect;
export type Inquiry = typeof inquiries.$inferSelect;
