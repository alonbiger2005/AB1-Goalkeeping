import "server-only";
import { createHmac } from "node:crypto";
import { and, asc, eq, gte, inArray, lte, ne, or, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import { z } from "zod";
import { db, schema, type DB } from "@/db";
import type { Booking } from "@/db/schema";
import { bookingReference, safeEqual, sha256 } from "@/lib/crypto";
import { formatUSD, quoteSeats, PricingError } from "@/lib/pricing";
import {
  checkSlot,
  computeSlots,
  excludeInterval,
  REJECTION_MESSAGES,
  sessionFit,
  type BusyInterval,
  type HeldBooking,
  type Slot,
  type SlotProgram,
} from "@/lib/scheduling/availability";
import { getSetting, type BookingSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/request";
import {
  CalendarUnavailableError,
  calendarStatus,
  createBookingEvent,
  deleteBookingEvent,
  getBusy,
  updateBookingEvent,
  type EventInput,
} from "@/lib/google/calendar";
import { adminNotifyAddress, sendEmail } from "@/lib/email/send";
import * as T from "@/lib/email/templates";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Q = DB | Tx;

export class BookingError extends Error {
  constructor(
    message: string,
    public readonly code: string = "booking_error",
  ) {
    super(message);
  }
}

const HOLDING = ["pending", "proposed", "confirmed", "completed"] as const;
const LOCK_KEY = 4210001; // advisory lock id for booking mutations

async function lock(tx: Tx) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_KEY})`);
}

/* ------------------------------------------------------------------ */
/* Manage links (parent-facing, unguessable, no login)                  */
/* ------------------------------------------------------------------ */

export function manageToken(bookingId: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured");
  return createHmac("sha256", secret).update(`manage:${bookingId}`).digest("base64url").slice(0, 32);
}

export function manageUrl(b: Pick<Booking, "id" | "reference">): string {
  return `${siteUrl()}/booking/${b.reference}?t=${manageToken(b.id)}`;
}

export async function findBookingForParent(reference: string, token: string) {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.reference, reference) });
  if (!b || !safeEqual(manageToken(b.id), token)) return null;
  return b;
}

/* ------------------------------------------------------------------ */
/* Availability context                                                 */
/* ------------------------------------------------------------------ */

export type CalendarMode = "live" | "rules_only";

export type AvailabilityContext = {
  location: typeof schema.locations.$inferSelect;
  settings: BookingSettings;
  rules: { weekday: number; startTime: string; endTime: string; active: boolean }[];
  overrides: { date: string; kind: "block" | "extra"; startTime: string | null; endTime: string | null }[];
  seasons: { startDate: string; endDate: string }[];
  bookings: HeldBooking[];
  calendarBusy: BusyInterval[];
  calendarMode: CalendarMode;
};

type ProgramRow = typeof schema.trainingPrograms.$inferSelect;

/** Seat capacity of a program's session (individual = 1). */
export function slotProgram(p: Pick<ProgramRow, "id" | "maxPlayers">): SlotProgram {
  return { id: p.id, capacity: Math.max(1, p.maxPlayers) };
}

/** Session a booking belongs to (see bookings.session_key). */
export function sessionKeyFor(p: Pick<ProgramRow, "id" | "maxPlayers">, bookingId: string, start: Date): string {
  return p.maxPlayers > 1 ? `${p.id}@${start.toISOString()}` : bookingId;
}

async function programFor(q: Q, programId: string): Promise<ProgramRow> {
  const p = await q.query.trainingPrograms.findFirst({ where: eq(schema.trainingPrograms.id, programId) });
  if (!p) throw new BookingError("Training program not found.", "invalid_program");
  return p;
}

async function holdingIntervals(q: Q, from: Date, to: Date, excludeId?: string): Promise<HeldBooking[]> {
  const rows = await q
    .select({
      id: schema.bookings.id,
      status: schema.bookings.status,
      startAt: schema.bookings.startAt,
      endAt: schema.bookings.endAt,
      proposedStartAt: schema.bookings.proposedStartAt,
      proposedEndAt: schema.bookings.proposedEndAt,
      programId: schema.bookings.programId,
      playerCount: schema.bookings.playerCount,
    })
    .from(schema.bookings)
    .where(
      and(
        inArray(schema.bookings.status, [...HOLDING]),
        or(and(lte(schema.bookings.startAt, to), gte(schema.bookings.endAt, from)), and(lte(schema.bookings.proposedStartAt, to), gte(schema.bookings.proposedEndAt, from))),
        excludeId ? ne(schema.bookings.id, excludeId) : undefined,
      ),
    );
  return rows.map((r) => ({
    ...(r.status === "proposed" && r.proposedStartAt && r.proposedEndAt ? { start: r.proposedStartAt, end: r.proposedEndAt } : { start: r.startAt, end: r.endAt }),
    programId: r.programId,
    seats: r.playerCount,
  }));
}

/**
 * Load everything needed to evaluate availability for a location and range.
 * Throws CalendarUnavailableError when the calendar is required but cannot be read.
 */
export async function loadAvailabilityContext(
  q: Q,
  locationId: string,
  from: Date,
  to: Date,
  opts: { excludeBookingId?: string; excludeOwnInterval?: BusyInterval } = {},
): Promise<AvailabilityContext> {
  const location = await q.query.locations.findFirst({ where: eq(schema.locations.id, locationId) });
  if (!location || !location.active) throw new BookingError("Please choose a valid training location.", "invalid_location");
  // Sequential on purpose: `q` may be a single transaction connection.
  const settings = await getSetting("booking");
  const rules = await q.select().from(schema.availabilityRules).where(eq(schema.availabilityRules.locationId, locationId));
  const overrides = await q
      .select()
      .from(schema.availabilityOverrides)
      .where(
        and(
          or(eq(schema.availabilityOverrides.locationId, locationId), sql`${schema.availabilityOverrides.locationId} IS NULL`),
          gte(schema.availabilityOverrides.date, DateTime.fromJSDate(from).minus({ days: 1 }).toISODate()!),
          lte(schema.availabilityOverrides.date, DateTime.fromJSDate(to).plus({ days: 1 }).toISODate()!),
        ),
      );
  const seasons = await q
    .select({ startDate: schema.locationSeasons.startDate, endDate: schema.locationSeasons.endDate })
    .from(schema.locationSeasons)
    .where(eq(schema.locationSeasons.locationId, locationId));
  const bookings = await holdingIntervals(q, DateTime.fromJSDate(from).minus({ days: 1 }).toJSDate(), DateTime.fromJSDate(to).plus({ days: 1 }).toJSDate(), opts.excludeBookingId);

  let calendarBusy: BusyInterval[] = [];
  let calendarMode: CalendarMode = "live";
  const status = await calendarStatus();
  if (status.configured && status.status !== "not_connected" && status.status !== "needs_reauth") {
    try {
      calendarBusy = await getBusy(DateTime.fromJSDate(from).minus({ hours: 12 }).toJSDate(), DateTime.fromJSDate(to).plus({ hours: 12 }).toJSDate());
      if (opts.excludeOwnInterval) calendarBusy = excludeInterval(calendarBusy, opts.excludeOwnInterval);
    } catch (e) {
      if (settings.calendarRequired) throw e;
      calendarMode = "rules_only";
    }
  } else if (settings.calendarRequired) {
    throw new CalendarUnavailableError(
      status.status === "needs_reauth" ? "Google Calendar needs to be reconnected" : "Google Calendar is not connected",
      status.status === "needs_reauth" ? "needs_reauth" : status.configured ? "not_connected" : "not_configured",
    );
  } else {
    calendarMode = "rules_only";
  }

  return {
    location,
    settings,
    rules: rules.map((r) => ({ weekday: r.weekday, startTime: r.startTime, endTime: r.endTime, active: r.active })),
    overrides: overrides.map((o) => ({ date: o.date, kind: o.kind as "block" | "extra", startTime: o.startTime, endTime: o.endTime })),
    seasons,
    bookings,
    calendarBusy,
    calendarMode,
  };
}

export type PublicAvailability =
  | { state: "ok"; slots: Slot[]; timezone: string; calendarMode: CalendarMode }
  | { state: "paused" | "not_ready" | "calendar_unavailable"; message: string; slots: [] };

export async function getPublicAvailability(locationId: string, fromDate: string, days: number, programId?: string): Promise<PublicAvailability> {
  const settings = await getSetting("booking");
  if (!settings.bookingsEnabled) return { state: "paused", message: settings.pausedMessage, slots: [] };
  if (!settings.sessionDurationMinutes)
    return { state: "not_ready", message: "Online scheduling is being set up. Please contact Alon directly to arrange a session.", slots: [] };
  const location = await db().query.locations.findFirst({ where: eq(schema.locations.id, locationId) });
  if (!location || !location.active) throw new BookingError("Unknown location", "invalid_location");
  const start = DateTime.fromISO(fromDate, { zone: location.timezone }).startOf("day");
  if (!start.isValid) throw new BookingError("Invalid date", "invalid_date");
  const end = start.plus({ days });
  const program = programId ? await db().query.trainingPrograms.findFirst({ where: eq(schema.trainingPrograms.id, programId) }) : undefined;
  if (programId && (!program || !program.active)) throw new BookingError("Unknown program", "invalid_program");
  try {
    const ctx = await loadAvailabilityContext(db(), locationId, start.toJSDate(), end.toJSDate());
    const slots = computeSlots({ ...ctx, program: program ? slotProgram(program) : null, timezone: location.timezone, now: new Date(), fromDate: start.toISODate()!, days });
    return { state: "ok", slots, timezone: location.timezone, calendarMode: ctx.calendarMode };
  } catch (e) {
    if (e instanceof CalendarUnavailableError) {
      return {
        state: "calendar_unavailable",
        message: "Live availability is temporarily unavailable. Please try again shortly, or contact Alon directly to arrange a session.",
        slots: [],
      };
    }
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Public booking request                                               */
/* ------------------------------------------------------------------ */

export const bookingRequestSchema = z.object({
  guardianName: z.string().trim().min(2, "Please enter the parent or guardian's name.").max(120),
  guardianEmail: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(200),
  guardianPhone: z
    .string()
    .trim()
    .min(7, "Please enter a contact phone number.")
    .max(30)
    .regex(/^[0-9+().\-\s]+$/, "Please enter a valid phone number."),
  athleteName: z.string().trim().min(1, "Please enter the goalkeeper's name.").max(120),
  ageGroup: z.string().trim().min(1, "Please select an age group.").max(40),
  experienceLevel: z.string().trim().min(1, "Please select an experience level.").max(60),
  programId: z.string().uuid("Please choose a training program."),
  playerCount: z.coerce.number().int().min(1).max(20),
  locationId: z.string().uuid("Please choose a location."),
  startAt: z.string().datetime({ offset: true, message: "Please choose an available time." }),
  goals: z.string().trim().max(1000).optional().default(""),
  policyAccepted: z.literal(true, { message: "Please confirm you are the parent/guardian (or an athlete 18+) and accept the privacy notice." }),
  waiverAccepted: z.boolean().optional().default(false),
});
export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;

export async function createBookingRequest(input: BookingRequestInput, now = new Date()) {
  const settings = await getSetting("booking");
  if (!settings.bookingsEnabled) throw new BookingError(settings.pausedMessage, "paused");
  const policies = await getSetting("policies");
  const waiverRequired = policies.waiverEnabled && policies.waiverReviewed && Boolean(policies.waiverText.trim());
  if (waiverRequired && !input.waiverAccepted) throw new BookingError("Please read and accept the participation waiver.", "waiver_required");
  const duration = settings.sessionDurationMinutes;
  if (!duration) throw new BookingError("Online scheduling is not available yet.", "not_ready");

  const program = await db().query.trainingPrograms.findFirst({ where: eq(schema.trainingPrograms.id, input.programId) });
  if (!program || !program.active) throw new BookingError("Please choose an available training program.", "invalid_program");
  let priced;
  try {
    priced = quoteSeats(program, input.playerCount);
  } catch (e) {
    if (e instanceof PricingError) throw new BookingError(e.message, "invalid_players");
    throw e;
  }
  const start = new Date(input.startAt);
  const end = new Date(start.getTime() + duration * 60_000);

  const booking = await db().transaction(async (tx) => {
    await lock(tx);
    const ctx = await loadAvailabilityContext(tx, input.locationId, start, end);
    const rejection = checkSlot({ ...ctx, program: slotProgram(program), timezone: ctx.location.timezone, now }, start.toISOString(), priced.playerCount);
    if (rejection) throw new BookingError(REJECTION_MESSAGES[rejection], rejection);

    const [guardian] = await tx
      .insert(schema.guardians)
      .values({ name: input.guardianName, email: input.guardianEmail, phone: input.guardianPhone })
      .onConflictDoUpdate({ target: schema.guardians.email, set: { name: input.guardianName, phone: input.guardianPhone, updatedAt: new Date() } })
      .returning();
    const [athlete] = await tx
      .insert(schema.athletes)
      .values({ guardianId: guardian.id, name: input.athleteName, ageGroup: input.ageGroup, experienceLevel: input.experienceLevel })
      .returning();
    const id = crypto.randomUUID();
    const [b] = await tx
      .insert(schema.bookings)
      .values({
        id,
        reference: bookingReference(),
        manageTokenHash: sha256(manageToken(id)),
        guardianId: guardian.id,
        athleteId: athlete.id,
        programId: program.id,
        programName: program.name,
        playerCount: priced.playerCount,
        pricePerPlayerCents: priced.pricePerPlayerCents,
        totalCents: priced.totalCents,
        locationId: ctx.location.id,
        locationName: ctx.location.name,
        timezone: ctx.location.timezone,
        startAt: start,
        endAt: end,
        sessionKey: sessionKeyFor(program, id, start),
        goals: input.goals || null,
        status: "pending",
        paymentStatus: "not_due",
        policyAcknowledgedAt: now,
        waiverAcceptedAt: waiverRequired ? now : null,
      })
      .returning();
    await tx.insert(schema.bookingEvents).values({
      bookingId: b.id,
      type: "requested",
      message: settings.autoConfirm ? "Booking submitted on the website." : "Booking request submitted (PENDING APPROVAL).",
      actor: "parent",
    });
    return b;
  });

  // Instant booking: confirm now (re-checks availability, creates the Google
  // Calendar event, emails the parent their confirmation), then tell the coach.
  let autoProblem: string | null = null;
  if (settings.autoConfirm) {
    const r = await approveBooking(booking.id, "website (instant booking)");
    if (r.ok) {
      const data = await emailData(booking.id);
      await sendEmail({
        to: await adminNotifyAddress(),
        template: "admin_new_booking",
        bookingId: booking.id,
        ...T.adminNewBooking(siteUrl(), { ...data.email, bookingId: booking.id, guardianEmail: data.guardian.email, guardianPhone: data.guardian.phone }, data.contact, r.message),
      });
      return data.booking;
    }
    // Could not confirm automatically (e.g. calendar error) → it stays a pending
    // request for the coach; the parent is told it is not confirmed yet.
    autoProblem = r.message;
  }

  const data = await emailData(booking.id);
  await Promise.all([
    sendEmail({
      to: await adminNotifyAddress(),
      template: "admin_new_request",
      bookingId: booking.id,
      ...T.adminNewRequest(siteUrl(), { ...data.email, bookingId: booking.id }, autoProblem),
    }),
    sendEmail({ to: data.guardianEmail, template: "parent_request_received", bookingId: booking.id, ...T.parentRequestReceived(siteUrl(), data.email, data.contact, manageUrl(booking)) }),
  ]);
  return data.booking;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

export async function getContact(): Promise<T.Contact> {
  const [profile, venmo] = await Promise.all([getSetting("profile"), getSetting("venmo")]);
  return { name: profile.name, email: profile.email, phoneDisplay: profile.phoneDisplay, phoneE164: profile.phoneE164, venmoUsername: venmo.username || undefined };
}

export async function getBookingDetail(id: string) {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) throw new BookingError("Booking not found", "not_found");
  const [guardian, athlete, location] = await Promise.all([
    db().query.guardians.findFirst({ where: eq(schema.guardians.id, b.guardianId) }),
    db().query.athletes.findFirst({ where: eq(schema.athletes.id, b.athleteId) }),
    db().query.locations.findFirst({ where: eq(schema.locations.id, b.locationId) }),
  ]);
  return { booking: b, guardian: guardian!, athlete: athlete!, location: location! };
}

async function emailData(id: string) {
  const { booking: b, guardian, athlete, location } = await getBookingDetail(id);
  const contact = await getContact();
  const email: T.EmailBooking = {
    reference: b.reference,
    programName: b.programName,
    playerCount: b.playerCount,
    totalCents: b.totalCents,
    pricePerPlayerCents: b.pricePerPlayerCents,
    locationName: b.locationName,
    locationAddress: location.address,
    timezone: b.timezone,
    startAt: b.startAt,
    endAt: b.endAt,
    guardianName: guardian.name,
    athleteName: athlete.name,
  };
  return { booking: b, guardian, athlete, location, contact, email, guardianEmail: guardian.email };
}

const PAYMENT_LABEL: Record<string, string> = {
  not_due: "Not due",
  unpaid: "Due after training (Venmo / Zelle)",
  paid: "Paid",
  waived: "Waived",
  refunded: "Refunded",
};

async function eventInput(id: string, override?: { startAt: Date; endAt: Date; paymentStatus?: string }): Promise<EventInput> {
  const d = await emailData(id);
  return {
    bookingId: d.booking.id,
    reference: d.booking.reference,
    programName: d.booking.programName,
    playerCount: d.booking.playerCount,
    priceLabel: formatUSD(d.booking.totalCents),
    paymentLabel: PAYMENT_LABEL[override?.paymentStatus ?? d.booking.paymentStatus] ?? d.booking.paymentStatus,
    guardianName: d.guardian.name,
    guardianEmail: d.guardian.email,
    guardianPhone: d.guardian.phone,
    athleteName: d.athlete.name,
    locationName: d.booking.locationName,
    locationAddress: d.location.address,
    timezone: d.booking.timezone,
    startAt: override?.startAt ?? d.booking.startAt,
    endAt: override?.endAt ?? d.booking.endAt,
  };
}

async function logEvent(q: Q, bookingId: string, type: string, message: string, actor: string) {
  await q.insert(schema.bookingEvents).values({ bookingId, type, message, actor });
}

function calendarMessage(e: unknown): string {
  if (e instanceof CalendarUnavailableError) return e.message;
  return e instanceof Error ? e.message : String(e);
}

/** Validate a start time for an existing booking (excluding its own hold + own calendar event). */
async function validateTime(tx: Tx, b: Booking, start: Date, end: Date, force: boolean) {
  const ctx = await loadAvailabilityContext(tx, b.locationId, start, end, {
    excludeBookingId: b.id,
    excludeOwnInterval: b.calendarEventId ? { start: b.startAt, end: b.endAt } : undefined,
  });
  const program = slotProgram(await programFor(tx, b.programId));
  if (force) {
    // Even when overriding rules, never overlap another session held on the
    // website (joining the same group session is fine while spots remain).
    const fit = sessionFit(ctx.bookings, start.getTime(), end.getTime(), program);
    if (fit.kind === "blocked") throw new BookingError("That time overlaps another booking on the website.", "conflict");
    if (fit.kind === "join" && fit.taken + b.playerCount > program.capacity) throw new BookingError(REJECTION_MESSAGES.session_full, "session_full");
    return ctx;
  }
  const rejection = checkSlot({ ...ctx, program, timezone: ctx.location.timezone, now: new Date() }, start.toISOString(), b.playerCount);
  if (rejection) throw new BookingError(`${REJECTION_MESSAGES[rejection]} (Use "override" only if you're sure.)`, rejection);
  return ctx;
}

function isExclusionViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23P01" || err?.cause?.code === "23P01";
}

/* ------------------------------------------------------------------ */
/* Coach actions                                                        */
/* ------------------------------------------------------------------ */

export type ActionResult = { ok: true; message: string; warning?: string } | { ok: false; message: string };

/**
 * Approve: re-check availability → create Google event → mark confirmed.
 * The booking is NOT confirmed if the required calendar event cannot be created.
 */
export async function approveBooking(id: string, actor: string, opts: { force?: boolean } = {}): Promise<ActionResult> {
  const settings = await getSetting("booking");
  const b0 = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b0) return { ok: false, message: "Booking not found." };
  if (b0.status !== "pending") return { ok: false, message: `Only pending requests can be approved (current status: ${b0.status}).` };

  let created: { eventId: string; calendarId: string } | null = null;
  let mode: "synced" | "not_connected" = "synced";
  try {
    await db().transaction(async (tx) => {
      await lock(tx);
      const b = (await tx.query.bookings.findFirst({ where: eq(schema.bookings.id, id) }))!;
      if (b.status !== "pending") throw new BookingError("This request was already processed.", "stale");
      const ctx = await validateTime(tx, b, b.startAt, b.endAt, Boolean(opts.force));
      const cal = await calendarStatus();
      if (cal.connected || (cal.configured && cal.status === "error")) {
        try {
          created = await createBookingEvent(await eventInput(b.id, { startAt: b.startAt, endAt: b.endAt, paymentStatus: "unpaid" }));
        } catch (e) {
          throw new BookingError(`Google Calendar event could not be created, so the booking was NOT confirmed: ${calendarMessage(e)}`, "calendar_failed");
        }
      } else if (settings.calendarRequired) {
        throw new BookingError("Connect Google Calendar before confirming bookings (or turn off “Require Google Calendar” in Availability settings).", "calendar_required");
      } else {
        mode = "not_connected";
      }
      void ctx;
      const createdEvent = created as { eventId: string; calendarId: string } | null;
      await tx
        .update(schema.bookings)
        .set({
          status: "confirmed",
          paymentStatus: "unpaid",
          calendarEventId: createdEvent?.eventId ?? null,
          calendarId: createdEvent?.calendarId ?? null,
          syncStatus: mode,
          syncMessage: mode === "not_connected" ? "Confirmed without a Google Calendar event (calendar not connected)." : null,
          confirmedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.bookings.id, b.id));
      await logEvent(tx, b.id, "confirmed", opts.force ? "Booking approved (availability override used)." : "Booking approved.", actor);
    });
  } catch (e) {
    // Compensate: remove the event if the DB update failed after it was created.
    const ev = created as { eventId: string; calendarId: string } | null;
    if (ev) await deleteBookingEvent(ev.calendarId, ev.eventId).catch(() => undefined);
    const message = isExclusionViolation(e) ? "Another confirmed session already occupies this time." : e instanceof Error ? e.message : String(e);
    if (e instanceof BookingError && e.code === "calendar_failed") {
      await db().update(schema.bookings).set({ syncStatus: "error", syncMessage: message, updatedAt: new Date() }).where(eq(schema.bookings.id, id));
      await logEvent(db(), id, "calendar_error", message, actor);
    }
    return { ok: false, message };
  }

  const d = await emailData(id);
  const sent = await sendEmail({ to: d.guardianEmail, template: "parent_confirmed", bookingId: id, ...T.parentConfirmed(siteUrl(), d.email, d.contact, manageUrl(d.booking)) });
  return {
    ok: true,
    message: mode === "synced" ? "Booking confirmed and added to Google Calendar." : "Booking confirmed (no calendar event — calendar not connected).",
    warning: sent.status === "sent" ? undefined : `Confirmation email not sent (${sent.status}).`,
  };
}

export async function declineBooking(id: string, actor: string, reason: string | null): Promise<ActionResult> {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, message: "Booking not found." };
  if (!["pending", "proposed"].includes(b.status)) return { ok: false, message: "Only pending requests can be declined." };
  await db().update(schema.bookings).set({ status: "declined", syncStatus: "none", syncMessage: null, updatedAt: new Date() }).where(eq(schema.bookings.id, id));
  await logEvent(db(), id, "declined", reason ? `Declined: ${reason}` : "Declined.", actor);
  const d = await emailData(id);
  const sent = await sendEmail({ to: d.guardianEmail, template: "parent_declined", bookingId: id, ...T.parentDeclined(siteUrl(), d.email, reason, d.contact) });
  return { ok: true, message: "Request declined.", warning: sent.status === "sent" ? undefined : `Email not sent (${sent.status}).` };
}

export async function proposeTime(id: string, actor: string, startIso: string, message: string | null, force = false): Promise<ActionResult> {
  const settings = await getSetting("booking");
  if (!settings.sessionDurationMinutes) return { ok: false, message: "Set the session duration first." };
  const start = new Date(startIso);
  if (isNaN(start.getTime())) return { ok: false, message: "Invalid time." };
  const b0 = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b0) return { ok: false, message: "Booking not found." };
  if (!["pending", "proposed"].includes(b0.status)) return { ok: false, message: "You can only propose a new time for pending requests." };
  const end = new Date(start.getTime() + (b0.endAt.getTime() - b0.startAt.getTime()));
  try {
    await db().transaction(async (tx) => {
      await lock(tx);
      const b = (await tx.query.bookings.findFirst({ where: eq(schema.bookings.id, id) }))!;
      await validateTime(tx, b, start, end, force);
      await tx
        .update(schema.bookings)
        .set({ status: "proposed", proposedStartAt: start, proposedEndAt: end, proposalMessage: message, updatedAt: new Date() })
        .where(eq(schema.bookings.id, id));
      await logEvent(tx, id, "proposed", `Proposed new time ${start.toISOString()}${message ? ` — "${message}"` : ""}`, actor);
    });
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
  const d = await emailData(id);
  const sent = await sendEmail({
    to: d.guardianEmail,
    template: "parent_proposed",
    bookingId: id,
    ...T.parentProposed(siteUrl(), d.email, { startAt: start, endAt: end }, message, d.contact, manageUrl(d.booking)),
  });
  return { ok: true, message: "New time proposed to the parent.", warning: sent.status === "sent" ? undefined : `Email not sent (${sent.status}).` };
}

/** Parent accepts/declines a proposed time via their manage link. */
export async function respondToProposal(reference: string, token: string, accept: boolean): Promise<ActionResult> {
  const b = await findBookingForParent(reference, token);
  if (!b) return { ok: false, message: "This link is not valid." };
  if (b.status !== "proposed" || !b.proposedStartAt || !b.proposedEndAt) return { ok: false, message: "There is no pending proposal for this booking." };
  if (accept) {
    try {
      await db().transaction(async (tx) => {
        await lock(tx);
        const ctx = await loadAvailabilityContext(tx, b.locationId, b.proposedStartAt!, b.proposedEndAt!, { excludeBookingId: b.id });
        const program = await programFor(tx, b.programId);
        const fit = sessionFit(ctx.bookings, b.proposedStartAt!.getTime(), b.proposedEndAt!.getTime(), slotProgram(program));
        const clash = fit.kind === "blocked" || (fit.kind === "join" && fit.taken + b.playerCount > slotProgram(program).capacity);
        const busy =
          fit.kind !== "join" && ctx.calendarBusy.some((x) => new Date(x.start) < b.proposedEndAt! && new Date(x.end) > b.proposedStartAt!);
        if (clash || busy) throw new BookingError("Sorry — the proposed time is no longer available. Please contact Alon to find another time.");
        await tx
          .update(schema.bookings)
          .set({
            status: "pending",
            startAt: b.proposedStartAt!,
            endAt: b.proposedEndAt!,
            sessionKey: sessionKeyFor(program, b.id, b.proposedStartAt!),
            proposedStartAt: null,
            proposedEndAt: null,
            updatedAt: new Date(),
          })
          .where(eq(schema.bookings.id, b.id));
        await logEvent(tx, b.id, "proposal_accepted", "Parent accepted the proposed time; awaiting final approval.", "parent");
      });
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  } else {
    await db().update(schema.bookings).set({ status: "declined", updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
    await logEvent(db(), b.id, "proposal_declined", "Parent declined the proposed time.", "parent");
  }
  const d = await emailData(b.id);
  await sendEmail({ to: await adminNotifyAddress(), template: "admin_parent_response", bookingId: b.id, ...T.adminParentResponse(siteUrl(), { ...d.email, bookingId: b.id }, accept) });
  return { ok: true, message: accept ? "Thanks! The new time has been sent to Alon for final confirmation." : "Thanks — the proposal has been declined." };
}

/** Reschedule a confirmed booking: calendar event is updated first; DB only changes if that succeeds. */
export async function rescheduleBooking(id: string, actor: string, startIso: string, force = false): Promise<ActionResult> {
  const start = new Date(startIso);
  if (isNaN(start.getTime())) return { ok: false, message: "Invalid time." };
  const b0 = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b0) return { ok: false, message: "Booking not found." };
  if (b0.status !== "confirmed") return { ok: false, message: "Only confirmed sessions can be rescheduled. For pending requests, propose a new time." };
  const end = new Date(start.getTime() + (b0.endAt.getTime() - b0.startAt.getTime()));
  const previous = { startAt: b0.startAt, endAt: b0.endAt };
  let eventMoved = false;
  try {
    await db().transaction(async (tx) => {
      await lock(tx);
      const b = (await tx.query.bookings.findFirst({ where: eq(schema.bookings.id, id) }))!;
      await validateTime(tx, b, start, end, force);
      const program = await programFor(tx, b.programId);
      if (b.calendarEventId && b.calendarId) {
        try {
          await updateBookingEvent(b.calendarId, b.calendarEventId, await eventInput(b.id, { startAt: start, endAt: end }));
          eventMoved = true;
        } catch (e) {
          throw new BookingError(`Google Calendar event could not be updated, so the booking was not changed: ${calendarMessage(e)}`, "calendar_failed");
        }
      }
      await tx
        .update(schema.bookings)
        .set({
          startAt: start,
          endAt: end,
          sessionKey: sessionKeyFor(program, b.id, start),
          syncStatus: b.calendarEventId ? "synced" : b.syncStatus,
          syncMessage: null,
          updatedAt: new Date(),
        })
        .where(eq(schema.bookings.id, id));
      await logEvent(tx, id, "rescheduled", `Rescheduled from ${previous.startAt.toISOString()} to ${start.toISOString()}.`, actor);
    });
  } catch (e) {
    if (eventMoved && b0.calendarEventId && b0.calendarId) {
      await updateBookingEvent(b0.calendarId, b0.calendarEventId, await eventInput(id, previous)).catch(() => undefined);
    }
    return { ok: false, message: isExclusionViolation(e) ? "Another confirmed session already occupies this time." : e instanceof Error ? e.message : String(e) };
  }
  const d = await emailData(id);
  const sent = await sendEmail({ to: d.guardianEmail, template: "parent_rescheduled", bookingId: id, ...T.parentRescheduled(siteUrl(), d.email, previous, d.contact, manageUrl(d.booking)) });
  return { ok: true, message: "Session rescheduled.", warning: sent.status === "sent" ? undefined : `Email not sent (${sent.status}).` };
}

/** Cancel: the booking is cancelled even if calendar removal fails (then flagged for retry). */
export async function cancelBooking(id: string, actor: string, reason: string | null, notify = true): Promise<ActionResult> {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, message: "Booking not found." };
  if (!["pending", "proposed", "confirmed"].includes(b.status)) return { ok: false, message: `A ${b.status} booking cannot be cancelled.` };
  let calendarProblem: string | null = null;
  if (b.calendarEventId && b.calendarId) {
    try {
      await deleteBookingEvent(b.calendarId, b.calendarEventId);
    } catch (e) {
      calendarProblem = `Calendar event could not be removed: ${calendarMessage(e)}`;
    }
  }
  await db()
    .update(schema.bookings)
    .set({
      status: "cancelled",
      paymentStatus: b.paymentStatus === "unpaid" ? "not_due" : b.paymentStatus,
      cancelledAt: new Date(),
      calendarEventId: calendarProblem ? b.calendarEventId : null,
      syncStatus: calendarProblem ? "error" : "none",
      syncMessage: calendarProblem,
      updatedAt: new Date(),
    })
    .where(eq(schema.bookings.id, id));
  await logEvent(db(), id, "cancelled", reason ? `Cancelled: ${reason}` : "Cancelled.", actor);
  let warning = calendarProblem ?? undefined;
  if (notify) {
    const d = await emailData(id);
    const sent = await sendEmail({ to: d.guardianEmail, template: "parent_cancelled", bookingId: id, ...T.parentCancelled(siteUrl(), d.email, reason, d.contact) });
    if (sent.status !== "sent") warning = [warning, `Email not sent (${sent.status}).`].filter(Boolean).join(" ");
  }
  return { ok: true, message: "Booking cancelled.", warning };
}

/**
 * A parent cancels their own booking from their private manage link, any time
 * before the session starts. The spot opens up again (cancelled bookings hold no
 * seats), the event is removed from the coach's Google Calendar, and both the
 * parent and the coach get an email.
 */
/** A parent may cancel online until the session starts. */
export function parentCanCancel(b: Pick<Booking, "status" | "startAt">, now = new Date()): boolean {
  return ["pending", "proposed", "confirmed"].includes(b.status) && b.startAt.getTime() > now.getTime();
}

export async function cancelBookingByParent(reference: string, token: string, now = new Date()): Promise<ActionResult> {
  const b = await findBookingForParent(reference, token);
  if (!b) return { ok: false, message: "This link is not valid." };
  if (b.status === "cancelled") return { ok: false, message: "This booking is already cancelled." };
  if (!["pending", "proposed", "confirmed"].includes(b.status)) return { ok: false, message: "This booking can no longer be cancelled online." };
  if (b.startAt.getTime() <= now.getTime()) return { ok: false, message: "This session has already started. Please call or text Alon." };
  const r = await cancelBooking(b.id, "parent", null, false);
  if (!r.ok) return r;
  const d = await emailData(b.id);
  await Promise.all([
    sendEmail({ to: d.guardianEmail, template: "parent_cancelled_by_parent", bookingId: b.id, ...T.parentCancelledByParent(siteUrl(), d.email, d.contact) }),
    sendEmail({
      to: await adminNotifyAddress(),
      template: "admin_parent_cancelled",
      bookingId: b.id,
      ...T.adminParentCancelled(siteUrl(), { ...d.email, bookingId: b.id, guardianEmail: d.guardian.email, guardianPhone: d.guardian.phone }, d.contact, r.warning ?? null),
    }),
  ]);
  return { ok: true, message: "Your booking is cancelled and the spot is open again. A confirmation email is on its way." };
}

export async function completeBooking(id: string, actor: string): Promise<ActionResult> {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, message: "Booking not found." };
  if (b.status !== "confirmed") return { ok: false, message: "Only confirmed sessions can be marked completed." };
  await db().update(schema.bookings).set({ status: "completed", completedAt: new Date(), updatedAt: new Date() }).where(eq(schema.bookings.id, id));
  await logEvent(db(), id, "completed", "Session marked as completed. Payment due via Venmo / Zelle.", actor);
  return { ok: true, message: "Session marked completed." };
}

/** Manual payment recording — only after the coach verifies the Venmo / Zelle payment. */
export async function recordPayment(
  id: string,
  actor: string,
  status: "paid" | "waived" | "refunded" | "unpaid",
  method: string,
  note: string | null,
  amountCents?: number,
): Promise<ActionResult> {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, message: "Booking not found." };
  if (!["confirmed", "completed", "cancelled"].includes(b.status)) return { ok: false, message: "Payments can only be recorded for confirmed or completed sessions." };
  await db().transaction(async (tx) => {
    await tx.insert(schema.paymentRecords).values({ bookingId: id, status, amountCents: amountCents ?? b.totalCents, method, note, recordedBy: actor });
    await tx.update(schema.bookings).set({ paymentStatus: status, updatedAt: new Date() }).where(eq(schema.bookings.id, id));
    await logEvent(tx, id, "payment", `Payment marked ${status} (${method})${note ? ` — ${note}` : ""}.`, actor);
  });
  // Keep the calendar event description's payment status current (best effort).
  if (b.calendarEventId && b.calendarId && b.status === "confirmed") {
    await updateBookingEvent(b.calendarId, b.calendarEventId, await eventInput(id)).catch(() => undefined);
  }
  return { ok: true, message: `Payment marked ${status}.` };
}

/** Retry whatever calendar operation previously failed for a booking. */
export async function retryCalendarSync(id: string, actor: string): Promise<ActionResult> {
  const b = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, message: "Booking not found." };
  try {
    if (b.status === "pending") return approveBooking(id, actor);
    if (b.status === "cancelled" && b.calendarEventId && b.calendarId) {
      await deleteBookingEvent(b.calendarId, b.calendarEventId);
      await db().update(schema.bookings).set({ calendarEventId: null, syncStatus: "none", syncMessage: null }).where(eq(schema.bookings.id, id));
      await logEvent(db(), id, "calendar_retry", "Calendar event removed.", actor);
      return { ok: true, message: "Calendar event removed." };
    }
    if (b.status === "confirmed") {
      const ev = await createBookingEvent(await eventInput(id)); // idempotent: creates or overwrites with booking time
      await db()
        .update(schema.bookings)
        .set({ calendarEventId: ev.eventId, calendarId: ev.calendarId, syncStatus: "synced", syncMessage: null, updatedAt: new Date() })
        .where(eq(schema.bookings.id, id));
      await logEvent(db(), id, "calendar_retry", "Calendar event restored to match the booking.", actor);
      return { ok: true, message: "Calendar event now matches the booking." };
    }
    return { ok: false, message: "Nothing to retry for this booking." };
  } catch (e) {
    const message = calendarMessage(e);
    await db().update(schema.bookings).set({ syncStatus: "error", syncMessage: message }).where(eq(schema.bookings.id, id));
    return { ok: false, message: `Retry failed: ${message}` };
  }
}

/** Founder reviewed a calendar conflict and chooses to keep things as they are. */
export async function acknowledgeConflict(id: string, actor: string): Promise<ActionResult> {
  await db().update(schema.bookings).set({ syncStatus: "synced", syncMessage: null, updatedAt: new Date() }).where(eq(schema.bookings.id, id));
  await logEvent(db(), id, "conflict_acknowledged", "Calendar conflict reviewed and acknowledged.", actor);
  return { ok: true, message: "Conflict acknowledged." };
}

export async function updateAdminNotes(id: string, notes: string) {
  await db().update(schema.bookings).set({ adminNotes: notes || null, updatedAt: new Date() }).where(eq(schema.bookings.id, id));
}

/* ------------------------------------------------------------------ */
/* Queries for the dashboard                                            */
/* ------------------------------------------------------------------ */

export async function listBookings(filter: { status?: string[]; from?: Date; to?: Date } = {}) {
  return db()
    .select({
      id: schema.bookings.id,
      reference: schema.bookings.reference,
      status: schema.bookings.status,
      paymentStatus: schema.bookings.paymentStatus,
      syncStatus: schema.bookings.syncStatus,
      programName: schema.bookings.programName,
      playerCount: schema.bookings.playerCount,
      totalCents: schema.bookings.totalCents,
      locationName: schema.bookings.locationName,
      timezone: schema.bookings.timezone,
      startAt: schema.bookings.startAt,
      endAt: schema.bookings.endAt,
      proposedStartAt: schema.bookings.proposedStartAt,
      createdAt: schema.bookings.createdAt,
      guardianName: schema.guardians.name,
      guardianEmail: schema.guardians.email,
      athleteName: schema.athletes.name,
    })
    .from(schema.bookings)
    .innerJoin(schema.guardians, eq(schema.guardians.id, schema.bookings.guardianId))
    .innerJoin(schema.athletes, eq(schema.athletes.id, schema.bookings.athleteId))
    .where(
      and(
        filter.status?.length ? inArray(schema.bookings.status, filter.status as Booking["status"][]) : undefined,
        filter.from ? gte(schema.bookings.startAt, filter.from) : undefined,
        filter.to ? lte(schema.bookings.startAt, filter.to) : undefined,
      ),
    )
    .orderBy(asc(schema.bookings.startAt));
}
