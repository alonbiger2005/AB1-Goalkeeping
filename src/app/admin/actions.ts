"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, destroySession, requireAdmin } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import * as svc from "@/lib/bookings/service";
import { disconnectCalendar, ensureWatch, reconcileCalendar, selectCalendar } from "@/lib/google/calendar";
import { setSetting, SETTINGS } from "@/lib/settings";
import { saveUpload } from "@/lib/storage";
import { DateTime } from "luxon";
import { placeForLocationName, SCHOOL_SEASONS } from "@/lib/scheduling/school-calendar";

export type ActionState = { ok: boolean; message: string; warning?: string } | null;

const publicPaths = ["/", "/about", "/career", "/coaching", "/media", "/contact", "/book", "/privacy", "/waiver"];
function revalidatePublic() {
  for (const p of publicPaths) revalidatePath(p);
}
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const b = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const fail = (e: unknown): ActionState => ({ ok: false, message: e instanceof z.ZodError ? e.issues.map((i) => i.message).join(" ") : e instanceof Error ? e.message : String(e) });

/* ------------------------------ Auth ------------------------------- */

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const ip = await clientIp();
  const key = `login:${ip}:${email}`;
  if (!(await rateLimit(key, 5, 15 * 60))) return { ok: false, message: "Too many attempts. Please wait 15 minutes and try again." };
  const user = await db().query.adminUsers.findFirst({ where: eq(schema.adminUsers.email, email) });
  // Always run bcrypt to keep timing similar for unknown users.
  const valid = await verifyPassword(password, user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!user || !valid) return { ok: false, message: "Incorrect email or password." };
  await resetRateLimit(key);
  await db().update(schema.adminUsers).set({ lastLoginAt: new Date() }).where(eq(schema.adminUsers.id, user.id));
  await createSession({ id: user.id, email: user.email, name: user.name, role: user.role });
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

/* ---------------------------- Bookings ----------------------------- */

function toResult(r: svc.ActionResult): ActionState {
  return r.ok ? { ok: true, message: r.message, warning: r.warning } : { ok: false, message: r.message };
}

/** Parse "YYYY-MM-DDTHH:MM" entered in the booking's location zone. */
function localToIso(local: string, zone: string): string {
  const dt = DateTime.fromISO(local, { zone });
  if (!dt.isValid) throw new Error("Please enter a valid date and time.");
  return dt.toUTC().toISO()!;
}

export async function bookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = s(fd, "id");
  const op = s(fd, "op");
  const actor = admin.email;
  try {
    const booking = await db().query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
    if (!booking) return { ok: false, message: "Booking not found." };
    let r: svc.ActionResult;
    switch (op) {
      case "approve":
        r = await svc.approveBooking(id, actor, { force: b(fd, "force") });
        break;
      case "decline":
        r = await svc.declineBooking(id, actor, s(fd, "reason") || null);
        break;
      case "propose":
        r = await svc.proposeTime(id, actor, localToIso(s(fd, "when"), booking.timezone), s(fd, "message") || null, b(fd, "force"));
        break;
      case "reschedule":
        r = await svc.rescheduleBooking(id, actor, localToIso(s(fd, "when"), booking.timezone), b(fd, "force"));
        break;
      case "cancel":
        r = await svc.cancelBooking(id, actor, s(fd, "reason") || null, b(fd, "notify"));
        break;
      case "complete":
        r = await svc.completeBooking(id, actor);
        break;
      case "payment": {
        const status = z.enum(["paid", "waived", "refunded", "unpaid"]).parse(s(fd, "status"));
        const amount = s(fd, "amount") ? Math.round(Number(s(fd, "amount")) * 100) : undefined;
        r = await svc.recordPayment(id, actor, status, s(fd, "method") || "venmo", s(fd, "note") || null, amount);
        break;
      }
      case "retry_calendar":
        r = await svc.retryCalendarSync(id, actor);
        break;
      case "ack_conflict":
        r = await svc.acknowledgeConflict(id, actor);
        break;
      case "notes":
        await svc.updateAdminNotes(id, s(fd, "notes"));
        r = { ok: true, message: "Notes saved." };
        break;
      default:
        return { ok: false, message: "Unknown action." };
    }
    revalidatePath("/admin", "layout");
    return toResult(r);
  } catch (e) {
    return fail(e);
  }
}

/* --------------------------- Availability -------------------------- */

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times must be HH:MM");

export async function saveBookingSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const dur = s(fd, "sessionDurationMinutes");
    await setSetting("booking", {
      bookingsEnabled: b(fd, "bookingsEnabled"),
      sessionDurationMinutes: dur ? Number(dur) : null,
      bufferMinutes: Number(s(fd, "bufferMinutes")),
      minNoticeHours: Number(s(fd, "minNoticeHours")),
      maxAdvanceDays: Number(s(fd, "maxAdvanceDays")),
      maxSessionsPerDay: Number(s(fd, "maxSessionsPerDay")),
      slotIntervalMinutes: Number(s(fd, "slotIntervalMinutes")),
      autoConfirm: b(fd, "autoConfirm"),
      calendarRequired: b(fd, "calendarRequired"),
      pausedMessage: s(fd, "pausedMessage") || SETTINGS.booking.parse({}).pausedMessage,
    });
    revalidatePublic();
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Booking settings saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function saveWeeklyRules(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const locationId = z.string().uuid().parse(s(fd, "locationId"));
    const rows: { weekday: number; startTime: string; endTime: string }[] = [];
    for (let d = 1; d <= 7; d++) {
      const starts = fd.getAll(`start_${d}`).map(String);
      const ends = fd.getAll(`end_${d}`).map(String);
      starts.forEach((st, i) => {
        const en = ends[i];
        if (!st && !en) return;
        const start = hhmm.parse(st);
        const end = hhmm.parse(en);
        if (end <= start) throw new Error("Each time block must end after it starts.");
        rows.push({ weekday: d, startTime: start, endTime: end });
      });
    }
    await db().transaction(async (tx) => {
      await tx.delete(schema.availabilityRules).where(eq(schema.availabilityRules.locationId, locationId));
      if (rows.length) await tx.insert(schema.availabilityRules).values(rows.map((r) => ({ ...r, locationId })));
    });
    revalidatePath("/admin/availability");
    return { ok: true, message: "Weekly hours saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function addOverride(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const kind = z.enum(["block", "extra"]).parse(s(fd, "kind"));
    const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").parse(s(fd, "date"));
    const start = s(fd, "startTime") || null;
    const end = s(fd, "endTime") || null;
    if (kind === "extra" && (!start || !end)) throw new Error("Extra availability needs a start and end time.");
    if ((start && !end) || (!start && end)) throw new Error("Provide both start and end times, or neither (whole day).");
    if (start) hhmm.parse(start);
    if (end) hhmm.parse(end);
    if (start && end && end <= start) throw new Error("End time must be after start time.");
    await db().insert(schema.availabilityOverrides).values({
      date,
      kind,
      startTime: start,
      endTime: end,
      locationId: s(fd, "locationId") || null,
      note: s(fd, "note") || null,
    });
    revalidatePath("/admin/availability");
    return { ok: true, message: kind === "block" ? "Time blocked." : "Extra availability added." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteOverride(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.availabilityOverrides).where(eq(schema.availabilityOverrides.id, s(fd, "id")));
  revalidatePath("/admin/availability");
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

/** Days off from the month calendar: whole-day blocks for every location. */
export async function saveDaysOff(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const add = [...new Set(fd.getAll("add").map(String))].map((d) => isoDate.parse(d));
    const remove = [...new Set(fd.getAll("remove").map(String))].map((d) => isoDate.parse(d));
    if (add.length + remove.length > 800) throw new Error("Too many days at once.");
    await db().transaction(async (tx) => {
      const wholeDay = and(eq(schema.availabilityOverrides.kind, "block"), isNull(schema.availabilityOverrides.startTime), isNull(schema.availabilityOverrides.locationId));
      const touched = [...add, ...remove];
      if (touched.length) await tx.delete(schema.availabilityOverrides).where(and(wholeDay, inArray(schema.availabilityOverrides.date, touched)));
      if (add.length) await tx.insert(schema.availabilityOverrides).values(add.map((date) => ({ date, kind: "block", startTime: null, endTime: null, locationId: null, note: "Day off" })));
    });
    revalidatePath("/admin/availability");
    return { ok: true, message: `Days off saved (${add.length} added, ${remove.length} removed).` };
  } catch (e) {
    return fail(e);
  }
}

export async function addSeason(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const locationId = z.string().uuid("Choose a location").parse(s(fd, "locationId"));
    const startDate = isoDate.parse(s(fd, "startDate"));
    const endDate = isoDate.parse(s(fd, "endDate"));
    if (endDate < startDate) throw new Error("The end date must be on or after the start date.");
    await db().insert(schema.locationSeasons).values({ locationId, startDate, endDate, label: s(fd, "label").slice(0, 80) });
    revalidatePath("/admin/availability");
    revalidatePublic();
    return { ok: true, message: "Dates added." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteSeason(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.locationSeasons).where(eq(schema.locationSeasons.id, s(fd, "id")));
  revalidatePath("/admin/availability");
  revalidatePublic();
}

/** Replace all seasons with the UT Knoxville school-calendar dates. */
export async function resetSeasonsToSchoolCalendar(): Promise<ActionState> {
  await requireAdmin();
  try {
    const locs = await db().select().from(schema.locations);
    const rows = locs.flatMap((l) => {
      const place = placeForLocationName(l.name);
      return SCHOOL_SEASONS.filter((x) => x.place === place).map((x) => ({ locationId: l.id, startDate: x.startDate, endDate: x.endDate, label: x.label }));
    });
    if (!rows.length) throw new Error("No location is named Brentwood/Nashville or Knoxville.");
    await db().transaction(async (tx) => {
      await tx.delete(schema.locationSeasons);
      await tx.insert(schema.locationSeasons).values(rows);
    });
    revalidatePath("/admin/availability");
    revalidatePublic();
    return { ok: true, message: "Dates reset to the UT Knoxville calendar." };
  } catch (e) {
    return fail(e);
  }
}

export async function saveLocation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const data = z
      .object({
        name: z.string().min(2, "Name required"),
        area: z.string().min(2, "Area required"),
        timezone: z.enum(["America/Chicago", "America/New_York"], { message: "Choose Central or Eastern time" }),
        address: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse({ name: s(fd, "name"), area: s(fd, "area"), timezone: s(fd, "timezone"), address: s(fd, "address"), notes: s(fd, "notes") });
    const id = s(fd, "id");
    const values = { ...data, address: data.address || null, notes: data.notes || null, active: b(fd, "active") };
    if (id) await db().update(schema.locations).set(values).where(eq(schema.locations.id, id));
    else await db().insert(schema.locations).values({ ...values, sortOrder: 99 });
    revalidatePublic();
    revalidatePath("/admin/availability");
    return { ok: true, message: "Location saved." };
  } catch (e) {
    return fail(e);
  }
}

/* ----------------------------- Pricing ----------------------------- */

export async function saveProgram(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const data = z
      .object({
        name: z.string().min(2),
        tagline: z.string().optional(),
        description: z.string().optional(),
        price: z.coerce.number().min(0).max(1000),
        minPlayers: z.coerce.number().int().min(1).max(20),
        maxPlayers: z.coerce.number().int().min(1).max(20),
      })
      .refine((d) => d.maxPlayers >= d.minPlayers, "Max players must be ≥ min players")
      .parse({
        name: s(fd, "name"),
        tagline: s(fd, "tagline"),
        description: s(fd, "description"),
        price: s(fd, "price"),
        minPlayers: s(fd, "minPlayers"),
        maxPlayers: s(fd, "maxPlayers"),
      });
    const focus = s(fd, "focus")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    await db()
      .update(schema.trainingPrograms)
      .set({
        name: data.name,
        tagline: data.tagline || null,
        description: data.description || null,
        pricePerPlayerCents: Math.round(data.price * 100),
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        focus,
        active: b(fd, "active"),
        updatedAt: new Date(),
      })
      .where(eq(schema.trainingPrograms.id, s(fd, "id")));
    revalidatePublic();
    revalidatePath("/admin/pricing");
    return { ok: true, message: `${data.name} saved. Existing bookings keep the price they were requested at.` };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------------------- Settings ----------------------------- */

export async function saveProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const email = s(fd, "email");
    if (email) z.string().email("Enter a valid email").parse(email);
    const phoneDigits = s(fd, "phoneDisplay").replace(/\D/g, "");
    if (phoneDigits.length !== 10) throw new Error("Enter a 10-digit US phone number.");
    await setSetting("profile", {
      name: s(fd, "name"),
      title: s(fd, "title"),
      shortBio: s(fd, "shortBio"),
      bio: s(fd, "bio")
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
      email,
      phoneDisplay: `(${phoneDigits.slice(0, 3)}) ${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`,
      phoneE164: `+1${phoneDigits}`,
      instagram: s(fd, "instagram").replace(/^@/, ""),
      youtube: s(fd, "youtube"),
      serviceAreas: s(fd, "serviceAreas")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      heroImageUrl: s(fd, "heroImageUrl"),
      portraitImageUrl: s(fd, "portraitImageUrl"),
    });
    revalidatePublic();
    return { ok: true, message: "Profile saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function saveAnnouncement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const linkHref = s(fd, "linkHref");
  if (linkHref && !/^(\/(?!\/)|https:\/\/)/.test(linkHref)) return { ok: false, message: "Links must start with / (a page on this site) or https://" };
  await setSetting("announcement", { enabled: b(fd, "enabled"), message: s(fd, "message"), linkLabel: s(fd, "linkLabel"), linkHref });
  revalidatePublic();
  return { ok: true, message: "Announcement saved." };
}

export async function saveVenmo(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const username = s(fd, "username").replace(/^@/, "");
  if (username && !/^[A-Za-z0-9_-]{5,30}$/.test(username)) return { ok: false, message: "That doesn't look like a valid Venmo username." };
  await setSetting("venmo", { username, qrImageUrl: s(fd, "qrImageUrl"), isBusinessProfile: b(fd, "isBusinessProfile") });
  revalidatePublic();
  return { ok: true, message: "Venmo details saved." };
}

export async function saveMethod(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const titles = fd.getAll("pillarTitle").map(String);
  const descs = fd.getAll("pillarDescription").map(String);
  const pillars = titles.map((t, i) => ({ title: t.trim(), description: (descs[i] ?? "").trim() })).filter((p) => p.title);
  await setSetting("method", { approved: b(fd, "approved"), intro: s(fd, "intro"), pillars });
  revalidatePublic();
  return { ok: true, message: "AB1 Method saved." };
}

export async function savePolicies(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  await setSetting("policies", {
    privacyReviewed: b(fd, "privacyReviewed"),
    trainingLocationNote: s(fd, "trainingLocationNote"),
    waiverText: s(fd, "waiverText"),
    waiverReviewed: b(fd, "waiverReviewed"),
    waiverEnabled: b(fd, "waiverEnabled") && b(fd, "waiverReviewed"),
  });
  revalidatePublic();
  return { ok: true, message: "Policies saved." };
}

/* ------------------------- Portfolio content ------------------------ */

const achievementSchema = z.object({ text: z.string().min(1), status: z.enum(["verified", "founder_provided", "pending"]), sourceUrl: z.string().url().optional().or(z.literal("")) });
const statSchema = z.object({ label: z.string().min(1), value: z.string().min(1), context: z.string().optional(), sourceUrl: z.string().url().optional().or(z.literal("")), pending: z.boolean().optional() });
const linkSchema = z.object({ label: z.string().min(1), url: z.string().url() });

export async function saveCareerEntry(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const achievements = z.array(achievementSchema).parse(JSON.parse(s(fd, "achievements") || "[]")).map((a) => ({ ...a, sourceUrl: a.sourceUrl || undefined }));
    const stats = z.array(statSchema).parse(JSON.parse(s(fd, "stats") || "[]")).map((x) => ({ ...x, sourceUrl: x.sourceUrl || undefined }));
    const sources = z.array(linkSchema).parse(JSON.parse(s(fd, "sources") || "[]"));
    const verification = z.enum(["verified", "founder_provided", "pending"]).parse(s(fd, "verification"));
    const values = {
      organization: z.string().min(2, "Organization required").parse(s(fd, "organization")),
      team: s(fd, "team") || null,
      periodLabel: z.string().min(1, "Period required").parse(s(fd, "periodLabel")),
      country: s(fd, "country") || null,
      level: s(fd, "level") || null,
      position: s(fd, "position") || "Goalkeeper",
      summary: s(fd, "summary") || null,
      logoUrl: s(fd, "logoUrl") || null,
      sortOrder: Number(s(fd, "sortOrder") || 0),
      achievements,
      stats,
      sources,
      verification,
      published: b(fd, "published") && verification !== "pending",
      updatedAt: new Date(),
    };
    const id = s(fd, "id");
    if (id) await db().update(schema.careerEntries).set(values).where(eq(schema.careerEntries.id, id));
    else await db().insert(schema.careerEntries).values(values);
    revalidatePublic();
    revalidatePath("/admin/career");
    return { ok: true, message: verification === "pending" && b(fd, "published") ? "Saved — pending entries stay hidden until verified or confirmed." : "Career entry saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCareerEntry(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.careerEntries).where(eq(schema.careerEntries.id, s(fd, "id")));
  revalidatePublic();
  revalidatePath("/admin/career");
}

export async function saveCoachingEntry(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const verification = z.enum(["verified", "founder_provided", "pending"]).parse(s(fd, "verification"));
    const values = {
      organization: z.string().min(2, "Organization required").parse(s(fd, "organization")),
      role: z.string().min(2, "Role required").parse(s(fd, "role")),
      periodLabel: s(fd, "periodLabel") || null,
      summary: s(fd, "summary") || null,
      highlights: s(fd, "highlights")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      sortOrder: Number(s(fd, "sortOrder") || 0),
      verification,
      published: b(fd, "published") && verification !== "pending",
      updatedAt: new Date(),
    };
    const id = s(fd, "id");
    if (id) await db().update(schema.coachingEntries).set(values).where(eq(schema.coachingEntries.id, id));
    else await db().insert(schema.coachingEntries).values(values);
    revalidatePublic();
    revalidatePath("/admin/coaching");
    return { ok: true, message: "Coaching entry saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCoachingEntry(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.coachingEntries).where(eq(schema.coachingEntries.id, s(fd, "id")));
  revalidatePublic();
  revalidatePath("/admin/coaching");
}

function toEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    if (u.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed${u.pathname}`;
    if (u.hostname.includes("youtube.com") && u.pathname.startsWith("/shorts/")) return `https://www.youtube-nocookie.com/embed/${u.pathname.split("/")[2]}`;
    if (u.hostname.includes("vimeo.com")) return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}`;
    if (u.hostname.includes("hudl.com")) return url;
  } catch {}
  return null;
}

export async function saveMedia(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const kind = z.enum(["image", "video"]).parse(s(fd, "kind"));
    const category = z.enum(["playing_career", "highlights", "private_training", "camps", "international"]).parse(s(fd, "category"));
    const rights = z.enum(["founder_owned", "licensed", "permission_granted", "founder_approved", "pending"]).parse(s(fd, "rights"));
    let url = s(fd, "url") || null;
    let storagePath: string | null = null;
    const file = fd.get("file");
    if (file instanceof File && file.size > 0) {
      if (kind !== "image") throw new Error("Upload images only; add videos by YouTube/Vimeo/Hudl link.");
      const up = await saveUpload(file);
      url = up.url;
      storagePath = up.path;
    }
    const embedUrl = kind === "video" ? (url ? toEmbed(url) : null) : null;
    if (kind === "video" && !embedUrl) throw new Error("Enter a YouTube, Vimeo or Hudl link for videos.");
    if (kind === "image" && !url) throw new Error("Upload an image or enter an image URL.");
    const values = {
      title: z.string().min(2, "Title required").parse(s(fd, "title")),
      category,
      kind,
      url,
      embedUrl,
      alt: s(fd, "alt") || s(fd, "title"),
      credit: s(fd, "credit") || null,
      rights,
      published: b(fd, "published") && rights !== "pending",
      sortOrder: Number(s(fd, "sortOrder") || 0),
      careerEntryId: s(fd, "careerEntryId") ? z.string().uuid().parse(s(fd, "careerEntryId")) : null,
    };
    const id = s(fd, "id");
    if (id) await db().update(schema.mediaAssets).set({ ...values, ...(storagePath ? { storagePath } : {}) }).where(eq(schema.mediaAssets.id, id));
    else await db().insert(schema.mediaAssets).values({ ...values, storagePath });
    revalidatePublic();
    revalidatePath("/admin/media");
    revalidatePath("/career");
    return { ok: true, message: rights === "pending" && b(fd, "published") ? "Saved — media stays hidden until rights are confirmed." : "Media saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMedia(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, s(fd, "id")));
  revalidatePublic();
  revalidatePath("/admin/media");
}

export async function saveTestimonial(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const permission = b(fd, "permissionConfirmed");
    const values = {
      quote: z.string().min(10, "Quote is too short").parse(s(fd, "quote")),
      attribution: z.string().min(3, "Attribution required (e.g. “Parent of a U14 goalkeeper”)").parse(s(fd, "attribution")),
      permissionConfirmed: permission,
      published: b(fd, "published") && permission,
      sortOrder: Number(s(fd, "sortOrder") || 0),
    };
    const id = s(fd, "id");
    if (id) await db().update(schema.testimonials).set(values).where(eq(schema.testimonials.id, id));
    else await db().insert(schema.testimonials).values(values);
    revalidatePublic();
    revalidatePath("/admin/testimonials");
    return { ok: true, message: permission ? "Testimonial saved." : "Saved — it will stay hidden until written permission is confirmed." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTestimonial(fd: FormData) {
  await requireAdmin();
  await db().delete(schema.testimonials).where(eq(schema.testimonials.id, s(fd, "id")));
  revalidatePublic();
  revalidatePath("/admin/testimonials");
}

export async function setInquiryStatus(fd: FormData) {
  await requireAdmin();
  await db()
    .update(schema.inquiries)
    .set({ status: z.enum(["new", "replied", "archived"]).parse(s(fd, "status")) })
    .where(eq(schema.inquiries.id, s(fd, "id")));
  revalidatePath("/admin", "layout");
}

/* ----------------------------- Calendar ----------------------------- */

export async function calendarAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    switch (s(fd, "op")) {
      case "select":
        await selectCalendar(s(fd, "calendarId"));
        return { ok: true, message: "Calendar selected." };
      case "sync": {
        const watch = await ensureWatch().catch((e) => `watch: ${e instanceof Error ? e.message : e}`);
        const r = await reconcileCalendar();
        revalidatePath("/admin", "layout");
        return {
          ok: r.errors.length === 0,
          message: `Checked ${r.checked} upcoming session(s): ${r.conflicts} conflict(s), ${r.resolved} resolved.${r.errors.length ? ` Errors: ${r.errors.join("; ")}` : ""}`,
          warning: watch === "unavailable" ? "Push notifications need a public HTTPS URL — using scheduled reconciliation." : typeof watch === "string" && watch.startsWith("watch:") ? watch : undefined,
        };
      }
      case "disconnect":
        await disconnectCalendar();
        revalidatePath("/admin", "layout");
        return { ok: true, message: "Google Calendar disconnected and access revoked." };
      default:
        return { ok: false, message: "Unknown action" };
    }
  } catch (e) {
    return fail(e);
  }
}
