/**
 * Integration tests: real service code + real PostgreSQL + a protocol-faithful
 * mock of Google OAuth/Calendar and Resend (tests/mocks/google-mock.ts).
 *
 * Requires a disposable test database: TEST_DATABASE_URL
 * (default postgresql://ab1:ab1dev@localhost:5432/ab1_test). It is wiped.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { eq, ne } from "drizzle-orm";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type http from "node:http";
import { startGoogleMock, type MockState } from "../mocks/google-mock";

const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://ab1:ab1dev@localhost:5432/ab1_test";
const CHI = "America/Chicago";
const NY = "America/New_York";

let mock: { server: http.Server; url: string; state: MockState };
let svc: typeof import("@/lib/bookings/service");
let cal: typeof import("@/lib/google/calendar");
let settings: typeof import("@/lib/settings");
let dbm: typeof import("@/db");
let brentwood: string;
let maryville: string;
let individual: string;
let smallGroup: string;
let group: string;

/** A weekday ~6 days out (Mon–Fri), as a local date string. */
const targetDate = DateTime.now().setZone(CHI).plus({ days: 6 }).toISODate()!;
const at = (time: string, zone = CHI, date = targetDate) => DateTime.fromISO(`${date}T${time}`, { zone }).toUTC().toISO()!;

async function control(path: string, payload?: unknown) {
  const r = await fetch(`${mock.url}/__control/${path}`, { method: payload ? "POST" : "GET", body: payload ? JSON.stringify(payload) : undefined });
  return r.json();
}

const baseRequest = (over: Record<string, unknown> = {}) =>
  svc.bookingRequestSchema.parse({
    guardianName: "Pat Parent",
    guardianEmail: `parent${Math.random().toString(36).slice(2, 7)}@example.com`,
    guardianPhone: "(615) 555-0100",
    athleteName: "Sam",
    ageGroup: "U13–U14",
    experienceLevel: "Competitive club",
    programId: individual,
    playerCount: 1,
    locationId: brentwood,
    startAt: at("16:00"),
    goals: "",
    policyAccepted: true,
    ...over,
  });

beforeAll(async () => {
  mock = await startGoogleMock(0);
  Object.assign(process.env, {
    DATABASE_URL: TEST_DB,
    SESSION_SECRET: "integration-test-session-secret-0123456789",
    TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
    SITE_URL: "https://ab1.test",
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "test-secret",
    GOOGLE_OAUTH_AUTHORIZE_URL: `${mock.url}/o/oauth2/v2/auth`,
    GOOGLE_TOKEN_URL: `${mock.url}/token`,
    GOOGLE_REVOKE_URL: `${mock.url}/revoke`,
    GOOGLE_CALENDAR_API_BASE: `${mock.url}/calendar/v3`,
    GOOGLE_GMAIL_API_BASE: `${mock.url}/gmail/v1`,
    RESEND_API_KEY: "re_test_key",
    RESEND_API_BASE: mock.url,
    EMAIL_FROM: "AB1 Goalkeeping <bookings@ab1.test>",
    EMAIL_REPLY_TO: "coach@example.com",
    ADMIN_NOTIFY_EMAIL: "coach@example.com",
    CONTACT_EMAIL: "coach@example.com",
  });

  // Fresh schema
  const pool = new Pool({ connectionString: TEST_DB });
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;");
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await pool.end();
  const { seed } = await import("../../scripts/seed");
  await seed(TEST_DB);

  dbm = await import("@/db");
  svc = await import("@/lib/bookings/service");
  cal = await import("@/lib/google/calendar");
  settings = await import("@/lib/settings");

  // These tests exercise weekly hours on fixed dates; the school-calendar seasons are tested separately.
  await dbm.db().delete(dbm.schema.locationSeasons);
  const locs = await dbm.db().select().from(dbm.schema.locations);
  brentwood = locs.find((l) => l.timezone === CHI)!.id;
  maryville = locs.find((l) => l.timezone === NY)!.id;
  const progs = await dbm.db().select().from(dbm.schema.trainingPrograms);
  individual = progs.find((p) => p.slug === "individual")!.id;
  smallGroup = progs.find((p) => p.slug === "small-group")!.id;
  group = progs.find((p) => p.slug === "group")!.id;

  await settings.setSetting("booking", {
    bookingsEnabled: true,
    sessionDurationMinutes: 60,
    bufferMinutes: 15,
    minNoticeHours: 24,
    maxAdvanceDays: 45,
    maxSessionsPerDay: 6,
    slotIntervalMinutes: 30,
    calendarRequired: true,
    autoConfirm: false, // approval flow first; instant booking is tested below
  });
  const rules = [];
  for (const locationId of [brentwood, maryville]) for (let d = 1; d <= 7; d++) rules.push({ locationId, weekday: d, startTime: "15:00", endTime: "20:00" });
  await dbm.db().insert(dbm.schema.availabilityRules).values(rules);
});

afterAll(async () => {
  mock?.server.close();
  await dbm?.getPool().end();
});

describe("Google Calendar connection", () => {
  it("has no connection before OAuth: public availability is unavailable (calendar required)", async () => {
    const r = await svc.getPublicAvailability(brentwood, targetDate, 1);
    expect(r.state).toBe("calendar_unavailable");
  });

  it("completes OAuth, stores tokens encrypted, resolves account + calendar, starts push channel", async () => {
    // Simulate the browser leg: authorize endpoint redirects back with code+state.
    const authUrl = cal.buildAuthUrl("state123", "coach@example.com");
    const res = await fetch(authUrl, { redirect: "manual" });
    const back = new URL(res.headers.get("location")!);
    expect(back.pathname).toBe("/api/google/oauth/callback");
    expect(back.searchParams.get("state")).toBe("state123");
    expect(new URL(authUrl).searchParams.get("access_type")).toBe("offline");

    const conn = await cal.completeOAuth(back.searchParams.get("code")!);
    expect(conn.status).toBe("connected");
    expect(conn.accountEmail).toBe("coach@example.com");
    expect(conn.calendarSummary).toBe("coach@example.com");
    expect(conn.refreshTokenEnc).toMatch(/^v1\./);
    const raw = JSON.stringify(conn);
    expect(raw).not.toMatch(/rt_[0-9a-f-]{36}/); // refresh token never stored in plaintext
    expect(conn.channelId).toBeTruthy();
    expect([...mock.state.channels.values()][0].address).toBe("https://ab1.test/api/google/webhook");
  });

  it("verifies webhook notifications by channel id + token", async () => {
    const conn = (await cal.getConnection())!;
    const ch = mock.state.channels.get(conn.channelId!)!;
    expect(await cal.verifyWebhook(conn.channelId, ch.token!)).toBe(true);
    expect(await cal.verifyWebhook(conn.channelId, "wrong")).toBe(false);
    expect(await cal.verifyWebhook("other", ch.token!)).toBe(false);
  });
});

describe("Availability", () => {
  it("removes slots that conflict with existing calendar events and never leaks event details", async () => {
    // A college class 4:30–5:45 PM Central on the target day
    await control("external-event", { summary: "ECON 201 — private", start: at("16:30"), end: at("17:45") });
    const r = await svc.getPublicAvailability(brentwood, targetDate, 1);
    expect(r.state).toBe("ok");
    const times = r.slots.map((s) => s.localTime);
    // 60-min sessions + 15-min buffer: 3:00 and 3:30 overlap the padded class? 3:00–4:00 (+15 → 4:15) OK; 3:30–4:30 (+15) overlaps.
    expect(times).toContain("3:00 PM");
    expect(times).not.toContain("3:30 PM");
    expect(times).not.toContain("4:00 PM");
    expect(times).not.toContain("5:00 PM");
    expect(times).toContain("6:00 PM");
    expect(JSON.stringify(r)).not.toContain("ECON");
  });

  it("shows Eastern-time slots for the Knoxville location", async () => {
    const r = await svc.getPublicAvailability(maryville, targetDate, 1);
    expect(r.state).toBe("ok");
    if (r.state !== "ok") return;
    expect(r.timezone).toBe(NY);
    expect(r.slots[0].localTime).toBe("3:00 PM");
    expect(r.slots[0].start).toBe(at("15:00", NY));
  });

  it("offers a location's hours only on the dates Alon is there (seasons)", async () => {
    const next = DateTime.fromISO(targetDate).plus({ days: 1 }).toISODate()!;
    const [row] = await dbm.db().insert(dbm.schema.locationSeasons).values({ locationId: maryville, startDate: next, endDate: next, label: "Test" }).returning();
    try {
      const r = await svc.getPublicAvailability(maryville, targetDate, 1);
      expect(r.state === "ok" && r.slots.length).toBe(0); // Knoxville has seasons, and targetDate isn't in one
      const b = await svc.getPublicAvailability(brentwood, targetDate, 1);
      expect(b.state === "ok" && b.slots.length).toBeGreaterThan(0); // Brentwood has no seasons → every week
    } finally {
      await dbm.db().delete(dbm.schema.locationSeasons).where(eq(dbm.schema.locationSeasons.id, row.id));
    }
  });
});

describe("Booking lifecycle", () => {
  let bookingId: string;

  it("creates a PENDING request, emails coach + parent", async () => {
    const before = mock.state.emails.length;
    const b = await svc.createBookingRequest(baseRequest({ startAt: at("15:00") }));
    bookingId = b.id;
    expect(b.status).toBe("pending");
    expect(b.totalCents).toBe(7000);
    expect(b.reference).toMatch(/^AB1-[A-Z2-9]{6}$/);
    const sent = mock.state.emails.slice(before);
    const recipients = sent.map((e) => e.to[0]);
    expect(recipients).toHaveLength(2);
    expect(recipients).toContain("coach@example.com");
    expect(recipients.some((r) => r.startsWith("parent"))).toBe(true);
    const parent = sent.find((e) => e.subject.includes("not yet confirmed"))!;
    expect(parent.text).toContain("NOT confirmed");
    expect(parent.text).toContain("Venmo");
    expect(parent.from).toBe("AB1 Goalkeeping <bookings@ab1.test>");
    expect(parent.reply_to).toBe("coach@example.com");
  });

  it("calculates group pricing on the server (3 players = $165)", async () => {
    const b = await svc.createBookingRequest(baseRequest({ programId: smallGroup, playerCount: 3, locationId: maryville, startAt: at("19:00", NY) }));
    expect(b.totalCents).toBe(16500);
    await svc.declineBooking(b.id, "test", null);
  });

  it("rejects a player count outside the program", async () => {
    await expect(svc.createBookingRequest(baseRequest({ playerCount: 2, startAt: at("18:30") }))).rejects.toThrow(/Individual Training is for 1 goalkeeper/);
  });

  it("prevents double booking of a held slot (sequential and concurrent)", async () => {
    await expect(svc.createBookingRequest(baseRequest({ startAt: at("15:00") }))).rejects.toThrow(/no longer available/);
    const results = await Promise.allSettled([
      svc.createBookingRequest(baseRequest({ startAt: at("19:00") })),
      svc.createBookingRequest(baseRequest({ startAt: at("19:00") })),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const winner = results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<{ id: string }>;
    await svc.cancelBooking(winner.value.id, "test", null, false);
  });

  it("does NOT confirm when the calendar event cannot be created, then a safe retry succeeds", async () => {
    await control("fail", { pattern: "^POST /calendar/v3/calendars/[^/]+/events$", status: 500, remaining: 10 });
    const r = await svc.approveBooking(bookingId, "test");
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/NOT confirmed/);
    let b = (await svc.getBookingDetail(bookingId)).booking;
    expect(b.status).toBe("pending");
    expect(b.syncStatus).toBe("error");
    mock.state.failures.length = 0;
    const retry = await svc.retryCalendarSync(bookingId, "test");
    expect(retry.ok).toBe(true);
    b = (await svc.getBookingDetail(bookingId)).booking;
    expect(b.status).toBe("confirmed");
  });

  it("confirmed booking has a correct Google event, payment due after training, confirmation email", async () => {
    const b = (await svc.getBookingDetail(bookingId)).booking;
    expect(b.paymentStatus).toBe("unpaid");
    expect(b.syncStatus).toBe("synced");
    expect(b.calendarEventId).toBe(cal.eventIdForBooking(b.id));
    const ev = mock.state.events.get(b.calendarEventId!)!;
    expect(ev.summary).toBe("AB1 Goalkeeping — Individual Training");
    expect(ev.start).toEqual({ dateTime: at("15:00"), timeZone: CHI });
    expect(ev.description).toContain(b.reference);
    expect(ev.description).toContain("Payment: Due after training (Venmo / Zelle)");
    expect(ev.extendedProperties?.private?.ab1BookingId).toBe(b.id);
    const confirm = mock.state.emails.find((e) => e.subject.startsWith("Confirmed:"))!;
    expect(confirm.text).toContain("Central Time");
    expect(confirm.text).toContain("$70");
  });

  it("treats Central and Eastern bookings as one schedule (4 PM ET = 3 PM CT is taken)", async () => {
    await expect(svc.createBookingRequest(baseRequest({ locationId: maryville, startAt: at("16:00", NY) }))).rejects.toThrow(/no longer available/);
  });

  it("retries transient Google errors (503 once) transparently", async () => {
    const b2 = await svc.createBookingRequest(baseRequest({ locationId: maryville, startAt: at("19:00", NY) }));
    await control("fail", { pattern: "^POST /calendar/v3/calendars/[^/]+/events$", status: 503, remaining: 1 });
    const r = await svc.approveBooking(b2.id, "test");
    expect(r.ok).toBe(true);
    const ev = mock.state.events.get(cal.eventIdForBooking(b2.id))!;
    expect(ev.start).toEqual({ dateTime: at("19:00", NY), timeZone: NY });
    const email = mock.state.emails.filter((e) => e.subject.startsWith("Confirmed:")).at(-1)!;
    expect(email.text).toContain("Eastern Time");
    expect(email.text).toContain("7:00 PM");
    await svc.cancelBooking(b2.id, "test", null, false);
  });

  it("rechecks availability on approval (a new calendar conflict blocks confirmation)", async () => {
    const b3 = await svc.createBookingRequest(baseRequest({ startAt: at("18:00") }));
    await control("external-event", { summary: "Dentist", start: at("18:15"), end: at("18:45") });
    const r = await svc.approveBooking(b3.id, "test");
    expect(r.ok).toBe(false);
    expect((await svc.getBookingDetail(b3.id)).booking.status).toBe("pending");
    await svc.declineBooking(b3.id, "test", "Conflict");
  });

  it("reschedules: updates the Google event and notifies the parent", async () => {
    const r = await svc.rescheduleBooking(bookingId, "test", at("15:00", CHI, DateTime.fromISO(targetDate).plus({ days: 1 }).toISODate()!));
    expect(r.ok).toBe(true);
    const b = (await svc.getBookingDetail(bookingId)).booking;
    const ev = mock.state.events.get(b.calendarEventId!)!;
    expect(ev.start.dateTime).toBe(b.startAt.toISOString());
    expect(mock.state.emails.at(-1)!.subject).toMatch(/^Rescheduled:/);
  });

  it("flags (does not overwrite) external changes made directly in Google Calendar", async () => {
    const b = (await svc.getBookingDetail(bookingId)).booking;
    const moved = new Date(b.startAt.getTime() + 3600_000).toISOString();
    await control("patch-event", { id: b.calendarEventId, start: moved, end: new Date(b.endAt.getTime() + 3600_000).toISOString() });
    const report = await cal.reconcileCalendar();
    expect(report.conflicts).toBe(1);
    let after = (await svc.getBookingDetail(bookingId)).booking;
    expect(after.syncStatus).toBe("conflict");
    expect(after.syncMessage).toMatch(/moved/);
    expect(after.startAt.toISOString()).toBe(b.startAt.toISOString()); // booking untouched
    expect(mock.state.events.get(b.calendarEventId!)!.start.dateTime).toBe(moved); // calendar untouched

    // Founder chooses to restore the event to the booking time.
    const fix = await svc.retryCalendarSync(bookingId, "test");
    expect(fix.ok).toBe(true);
    after = (await svc.getBookingDetail(bookingId)).booking;
    expect(after.syncStatus).toBe("synced");
    expect(mock.state.events.get(b.calendarEventId!)!.start.dateTime).toBe(b.startAt.toISOString());
  });

  it("flags an event deleted outside the website", async () => {
    const b = (await svc.getBookingDetail(bookingId)).booking;
    await control("patch-event", { id: b.calendarEventId, status: "cancelled" });
    await cal.reconcileCalendar();
    const after = (await svc.getBookingDetail(bookingId)).booking;
    expect(after.status).toBe("confirmed"); // never silently cancelled
    expect(after.syncStatus).toBe("conflict");
    await svc.retryCalendarSync(bookingId, "test"); // recreate
    expect(mock.state.events.get(b.calendarEventId!)!.status).toBe("confirmed");
  });

  it("refreshes an expired access token automatically", async () => {
    await control("expire-access");
    const conn = (await cal.getConnection())!;
    await dbm.db().update(dbm.schema.calendarConnections).set({ accessTokenExpiresAt: new Date(Date.now() + 3600_000) }).where(eq(dbm.schema.calendarConnections.id, conn.id));
    const r = await svc.getPublicAvailability(brentwood, targetDate, 2);
    expect(r.state).toBe("ok");
    expect(mock.state.calls.filter((c) => c.path === "/token").length).toBeGreaterThan(1);
  });

  it("records Venmo payments manually", async () => {
    const r = await svc.recordPayment(bookingId, "test", "paid", "venmo", "txn 123");
    expect(r.ok).toBe(true);
    expect((await svc.getBookingDetail(bookingId)).booking.paymentStatus).toBe("paid");
  });

  it("cancels: removes the calendar event and notifies the parent", async () => {
    const b = (await svc.getBookingDetail(bookingId)).booking;
    const r = await svc.cancelBooking(bookingId, "test", "Weather", true);
    expect(r.ok).toBe(true);
    expect(mock.state.events.get(b.calendarEventId!)!.status).toBe("cancelled");
    const after = (await svc.getBookingDetail(bookingId)).booking;
    expect(after.status).toBe("cancelled");
    expect(after.calendarEventId).toBeNull();
    expect(mock.state.emails.at(-1)!.subject).toMatch(/^Cancelled:/);
  });
});

describe("Proposals", () => {
  it("coach proposes a new time; parent accepts via signed link; back to pending", async () => {
    const b = await svc.createBookingRequest(baseRequest({ startAt: at("17:00", CHI, DateTime.fromISO(targetDate).plus({ days: 2 }).toISODate()!) }));
    const newTime = at("18:00", CHI, DateTime.fromISO(targetDate).plus({ days: 2 }).toISODate()!);
    const p = await svc.proposeTime(b.id, "test", newTime, "Can we do 6?");
    expect(p.ok).toBe(true);
    expect(mock.state.emails.at(-1)!.subject).toMatch(/New time proposed/);
    const bad = await svc.respondToProposal(b.reference, "forged-token", true);
    expect(bad.ok).toBe(false);
    const ok = await svc.respondToProposal(b.reference, svc.manageToken(b.id), true);
    expect(ok.ok).toBe(true);
    const after = (await svc.getBookingDetail(b.id)).booking;
    expect(after.status).toBe("pending");
    expect(after.startAt.toISOString()).toBe(newTime);
  });
});

describe("Parent cancellation", () => {
  const day = DateTime.fromISO(targetDate).plus({ days: 7 }).toISODate()!;
  const open16 = async () => {
    const r = await svc.getPublicAvailability(brentwood, day, 1, individual);
    return r.slots.some((x) => x.start === at("16:00", CHI, day));
  };

  it("parent cancels from their link: spot freed, calendar event removed, coach + parent emailed", async () => {
    const b = await svc.createBookingRequest(baseRequest({ guardianName: "Jamie Rivera", startAt: at("16:00", CHI, day) }));
    expect((await svc.approveBooking(b.id, "test")).ok).toBe(true);
    const confirmed = (await svc.getBookingDetail(b.id)).booking;
    expect(await open16()).toBe(false); // the individual session holds the slot
    const confirmEmail = mock.state.emails.filter((e) => e.subject.startsWith("Confirmed:")).at(-1)!;
    expect(confirmEmail.text).toContain("View or cancel your booking:");

    expect((await svc.cancelBookingByParent(b.reference, "forged-token")).ok).toBe(false);
    const before = mock.state.emails.length;
    const r = await svc.cancelBookingByParent(b.reference, svc.manageToken(b.id));
    expect(r.ok).toBe(true);

    const after = (await svc.getBookingDetail(b.id)).booking;
    expect(after.status).toBe("cancelled");
    expect(mock.state.events.get(confirmed.calendarEventId!)!.status).toBe("cancelled");
    expect(await open16()).toBe(true); // the spot is bookable again

    const sent = mock.state.emails.slice(before);
    expect(sent).toHaveLength(2);
    const coach = sent.find((e) => e.to[0] === "coach@example.com")!;
    expect(coach.subject).toMatch(/^Cancelled: Jamie Rivera — Individual Training/);
    expect(coach.text).toMatch(/^\w+, Jamie Rivera canceled Individual Training for /);
    expect(coach.text).toContain("removed from your Google Calendar");
    const parent = sent.find((e) => e.to[0] !== "coach@example.com")!;
    expect(parent.text).toContain("You cancelled the Individual Training session");

    expect((await svc.cancelBookingByParent(b.reference, svc.manageToken(b.id))).message).toMatch(/already cancelled/);
  });

  it("can't cancel online once the session has started", async () => {
    const b = await svc.createBookingRequest(baseRequest({ startAt: at("18:00", CHI, day) }));
    const r = await svc.cancelBookingByParent(b.reference, svc.manageToken(b.id), new Date(b.startAt.getTime() + 60_000));
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/already started/);
    await svc.cancelBooking(b.id, "test", null, false);
  });
});

describe("Authorization problems", () => {
  it("revoked authorization → needs_reauth, no public slots, approval blocked", async () => {
    const pending = await svc.createBookingRequest(baseRequest({ startAt: at("19:00", CHI, DateTime.fromISO(targetDate).plus({ days: 3 }).toISODate()!) }));
    await control("revoke");
    const conn = (await cal.getConnection())!;
    await dbm.db().update(dbm.schema.calendarConnections).set({ accessTokenExpiresAt: new Date(0) }).where(eq(dbm.schema.calendarConnections.id, conn.id));
    const r = await svc.getPublicAvailability(brentwood, targetDate, 1);
    expect(r.state).toBe("calendar_unavailable");
    expect((await cal.calendarStatus()).status).toBe("needs_reauth");
    const a = await svc.approveBooking(pending.id, "test");
    expect(a.ok).toBe(false);
    expect((await svc.getBookingDetail(pending.id)).booking.status).toBe("pending");
  });

  it("disconnected calendar: optional mode falls back to coach rules and confirms without an event", async () => {
    await cal.disconnectCalendar();
    expect((await cal.calendarStatus()).status).toBe("not_connected");
    const required = await svc.getPublicAvailability(brentwood, targetDate, 1);
    expect(required.state).toBe("calendar_unavailable");

    await settings.setSetting("booking", { calendarRequired: false });
    const optional = await svc.getPublicAvailability(brentwood, targetDate, 1);
    expect(optional.state).toBe("ok");
    if (optional.state === "ok") expect(optional.calendarMode).toBe("rules_only");
    const b = await svc.createBookingRequest(baseRequest({ startAt: at("19:00", CHI, DateTime.fromISO(targetDate).plus({ days: 4 }).toISODate()!) }));
    const a = await svc.approveBooking(b.id, "test");
    expect(a.ok).toBe(true);
    expect((await svc.getBookingDetail(b.id)).booking.syncStatus).toBe("not_connected");
  });

  it("database exclusion constraint blocks overlapping confirmed sessions even if app checks are bypassed", async () => {
    const [b] = await dbm.db().select().from(dbm.schema.bookings).where(eq(dbm.schema.bookings.status, "confirmed")).limit(1);
    await expect(
      dbm.db().update(dbm.schema.bookings).set({ status: "confirmed", startAt: b.startAt, endAt: b.endAt }).where(ne(dbm.schema.bookings.id, b.id)),
    ).rejects.toThrow();
  });
});

describe("Instant booking + group sessions", () => {
  // A fresh day with nothing booked yet.
  const day = DateTime.fromISO(targetDate).plus({ days: 8 }).toISODate()!;
  const t = (time: string) => at(time, CHI, day);

  beforeAll(async () => {
    await settings.setSetting("booking", { autoConfirm: true, calendarRequired: true });
    // Earlier tests may have disconnected / revoked the mock calendar: reconnect.
    const status = await cal.calendarStatus();
    if (!status.connected) {
      await control("reset"); // clears the simulated revocation
      const r = await fetch(cal.buildAuthUrl("state-instant"), { redirect: "manual" });
      const code = new URL(r.headers.get("location")!).searchParams.get("code")!;
      await cal.completeOAuth(code);
    }
  });

  it("confirms instantly: Google event created, coach + parent emailed (with Add to Google Calendar)", async () => {
    const before = mock.state.emails.length;
    const b = await svc.createBookingRequest(baseRequest({ guardianName: "Jordan Lee", startAt: t("15:00") }));
    expect(b.status).toBe("confirmed");
    expect(b.syncStatus).toBe("synced");
    expect(mock.state.events.get(b.calendarEventId!)).toBeTruthy();
    const sent = mock.state.emails.slice(before);
    const coach = sent.find((e) => e.to[0] === "coach@example.com")!;
    expect(coach.subject).toMatch(/^New booking: Jordan Lee — Individual Training/);
    expect(coach.text).toMatch(/^Alon, Jordan Lee booked Individual Training for .+ at 3:00 PM \(Central Time\)\./);
    const parent = sent.find((e) => e.subject.startsWith("Confirmed:"))!;
    expect(parent.to[0]).toMatch(/^parent/);
    expect(parent.text).toContain("https://calendar.google.com/calendar/render?action=TEMPLATE");
    expect(parent.text).toContain("Venmo / Zelle");
  });

  it("an individual session takes the whole slot", async () => {
    await expect(svc.createBookingRequest(baseRequest({ programId: smallGroup, startAt: t("15:00") }))).rejects.toThrow(/no longer available/);
    const avail = await svc.getPublicAvailability(brentwood, day, 1, smallGroup);
    expect(avail.state).toBe("ok");
    expect(avail.slots.map((s) => s.start)).not.toContain(t("15:00"));
  });

  it("small group: 1 + 2 goalkeepers share one session; it then closes and other programs can't use it", async () => {
    const first = await svc.createBookingRequest(baseRequest({ programId: smallGroup, playerCount: 1, startAt: t("17:00") }));
    expect(first.status).toBe("confirmed");
    expect(first.totalCents).toBe(5500);
    let avail = await svc.getPublicAvailability(brentwood, day, 1, smallGroup);
    expect(avail.slots.find((s) => s.start === t("17:00"))?.seatsLeft).toBe(2);
    // Other programs never see that time.
    for (const p of [individual, group]) {
      const other = await svc.getPublicAvailability(brentwood, day, 1, p);
      expect(other.slots.map((s) => s.start)).not.toContain(t("17:00"));
    }
    await expect(svc.createBookingRequest(baseRequest({ programId: individual, startAt: t("17:00") }))).rejects.toThrow(/no longer available/);
    await expect(svc.createBookingRequest(baseRequest({ programId: smallGroup, playerCount: 3, startAt: t("17:00") }))).rejects.toThrow(/enough spots/);
    const second = await svc.createBookingRequest(baseRequest({ programId: smallGroup, playerCount: 2, startAt: t("17:00") }));
    expect(second.status).toBe("confirmed");
    expect(second.sessionKey).toBe(first.sessionKey);
    avail = await svc.getPublicAvailability(brentwood, day, 1, smallGroup);
    expect(avail.slots.map((s) => s.start)).not.toContain(t("17:00"));
    await expect(svc.createBookingRequest(baseRequest({ programId: smallGroup, startAt: t("17:00") }))).rejects.toThrow(/enough spots|no longer available/);
  });

  it("concurrent joins never overbook a group session", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => svc.createBookingRequest(baseRequest({ programId: group, playerCount: 2, startAt: t("19:00") }))),
    );
    // Group holds 5 → two bookings of 2 fit, the rest are refused.
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
  });

  it("the database allows a shared group session but still blocks other overlaps", async () => {
    const rows = await dbm.db().select().from(dbm.schema.bookings).where(eq(dbm.schema.bookings.startAt, new Date(t("17:00"))));
    expect(rows.filter((r) => r.status === "confirmed")).toHaveLength(2);
    const [ind] = await dbm.db().select().from(dbm.schema.bookings).where(eq(dbm.schema.bookings.startAt, new Date(t("15:00"))));
    await expect(dbm.db().update(dbm.schema.bookings).set({ startAt: new Date(t("17:00")), endAt: new Date(t("18:00")) }).where(eq(dbm.schema.bookings.id, ind.id))).rejects.toThrow();
  });
});

describe("Participation waiver", () => {
  it("is required only once reviewed + enabled, and the acceptance is recorded", async () => {
    const day = DateTime.fromISO(targetDate).plus({ days: 5 }).toISODate()!;
    await settings.setSetting("policies", { waiverText: "Draft waiver text.", waiverReviewed: true, waiverEnabled: true });
    await expect(svc.createBookingRequest(baseRequest({ startAt: at("15:00", CHI, day) }))).rejects.toThrow(/waiver/);
    const b = await svc.createBookingRequest(baseRequest({ startAt: at("15:00", CHI, day), waiverAccepted: true }));
    expect(b.waiverAcceptedAt).toBeInstanceOf(Date);
    await settings.setSetting("policies", { waiverEnabled: false });
    const b2 = await svc.createBookingRequest(baseRequest({ startAt: at("17:00", CHI, day) }));
    expect(b2.waiverAcceptedAt).toBeNull();
  });
});

describe("Emails from the coach's own Gmail", () => {
  const day = DateTime.fromISO(targetDate).plus({ days: 11 }).toISODate()!;
  const reconnect = async () => {
    const r = await fetch(cal.buildAuthUrl("state-gmail"), { redirect: "manual" });
    await cal.completeOAuth(new URL(r.headers.get("location")!).searchParams.get("code")!);
  };

  it("asks Google for send-only Gmail permission alongside Calendar", () => {
    const scopes = new URL(cal.buildAuthUrl("s")).searchParams.get("scope")!.split(" ");
    expect(scopes).toContain("https://www.googleapis.com/auth/gmail.send");
    expect(scopes.some((x) => /gmail\.(readonly|modify)|mail\.google\.com/.test(x))).toBe(false);
  });

  it("when Gmail sending is allowed, booking emails go out from the coach's Gmail (not Resend)", async () => {
    mock.state.gmailScope = true;
    await reconnect();
    const mail = await import("@/lib/email/send");
    expect(await mail.emailProvider()).toEqual({ kind: "gmail", from: "coach@example.com" });
    const resendBefore = mock.state.emails.length;
    const gmailBefore = mock.state.gmail.length;
    const b = await svc.createBookingRequest(baseRequest({ guardianName: "Dana Cohen", startAt: at("15:00", CHI, day) }));
    expect(b.status).toBe("confirmed");
    expect(mock.state.emails.length).toBe(resendBefore);
    const sent = mock.state.gmail.slice(gmailBefore);
    expect(sent).toHaveLength(2);
    for (const m of sent) expect(m.from).toBe("Alon Biger <coach@example.com>");
    const coach = sent.find((m) => m.to === "coach@example.com")!;
    expect(coach.subject).toMatch(/^New booking: Dana Cohen — Individual Training/); // non-ASCII dash survives encoding
    expect(coach.text).toMatch(/^Alon, Dana Cohen booked Individual Training/);
    const parent = sent.find((m) => m.subject.startsWith("Confirmed:"))!;
    expect(parent.to).toMatch(/^parent/);
    expect(parent.text).toContain("https://calendar.google.com/calendar/render?action=TEMPLATE");
    expect(parent.html).toContain("Venmo / Zelle");
    const log = await dbm.db().select().from(dbm.schema.emailLog).where(eq(dbm.schema.emailLog.bookingId, b.id));
    expect(log.every((r) => r.status === "sent" && r.providerId?.startsWith("gmail:"))).toBe(true);
  });

  it("falls back to Resend when Gmail permission was not granted", async () => {
    mock.state.gmailScope = false;
    await reconnect();
    const mail = await import("@/lib/email/send");
    expect((await mail.emailProvider())?.kind).toBe("resend");
    const before = mock.state.gmail.length;
    const r = await mail.sendEmail({ to: "someone@example.com", subject: "Test", html: "<p>x</p>", text: "x", template: "test" });
    expect(r.status).toBe("sent");
    expect(mock.state.gmail.length).toBe(before);
  });
});
