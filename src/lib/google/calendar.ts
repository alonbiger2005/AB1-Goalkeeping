import "server-only";
import { and, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CalendarConnection } from "@/db/schema";
import { decryptSecret, encryptSecret, randomToken, sha256, safeEqual } from "@/lib/crypto";
import { siteUrl } from "@/lib/request";

/* ------------------------------------------------------------------ */
/* Configuration                                                        */
/* ------------------------------------------------------------------ */

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  // Create/update/delete the AB1 training events.
  "https://www.googleapis.com/auth/calendar.events",
  // FreeBusy + list calendars for selection. Event titles of private events
  // are never sent to the browser.
  "https://www.googleapis.com/auth/calendar.readonly",
  // Send booking emails from the coach's own Gmail address (send only; the site cannot read mail).
  GMAIL_SEND_SCOPE,
];

/** Scopes the site can't work without; Gmail sending is optional (Resend can be used instead). */
const REQUIRED_SCOPES = ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.readonly"];

const endpoints = () => ({
  authorize: process.env.GOOGLE_OAUTH_AUTHORIZE_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
  token: process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
  revoke: process.env.GOOGLE_REVOKE_URL ?? "https://oauth2.googleapis.com/revoke",
  api: process.env.GOOGLE_CALENDAR_API_BASE ?? "https://www.googleapis.com/calendar/v3",
});

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(): string {
  return process.env.GOOGLE_REDIRECT_URI || `${siteUrl()}/api/google/oauth/callback`;
}

/* ------------------------------------------------------------------ */
/* Errors                                                               */
/* ------------------------------------------------------------------ */

export class CalendarUnavailableError extends Error {
  constructor(
    message: string,
    public readonly reason: "not_configured" | "not_connected" | "needs_reauth" | "api_error",
  ) {
    super(message);
  }
}

export class GoogleApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`Google API error ${status}: ${body.slice(0, 300)}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* OAuth                                                                */
/* ------------------------------------------------------------------ */

export function buildAuthUrl(state: string, loginHint?: string): string {
  const u = new URL(endpoints().authorize);
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  u.searchParams.set("redirect_uri", redirectUri());
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  u.searchParams.set("access_type", "offline"); // refresh token
  u.searchParams.set("prompt", "consent"); // always return a refresh token
  u.searchParams.set("include_granted_scopes", "true");
  u.searchParams.set("state", state);
  if (loginHint) u.searchParams.set("login_hint", loginHint);
  return u.toString();
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  token_type: string;
};

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(endpoints().token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      ...params,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new GoogleApiError(res.status, text);
  return JSON.parse(text) as TokenResponse;
}

function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

/** Exchange the authorization code and store the (encrypted) tokens. */
export async function completeOAuth(code: string): Promise<CalendarConnection> {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  if (!t.refresh_token) {
    throw new Error("Google did not return a refresh token. Remove the app's access at myaccount.google.com/permissions and connect again.");
  }
  const granted = (t.scope ?? "").split(" ");
  const missing = REQUIRED_SCOPES.filter((s) => !granted.includes(s));
  if (t.scope && missing.length) {
    throw new Error(`Calendar permissions were not granted (${missing.join(", ")}). Please connect again and allow calendar access.`);
  }
  const values = {
    provider: "google",
    accountEmail: emailFromIdToken(t.id_token),
    calendarId: "primary",
    calendarSummary: null,
    refreshTokenEnc: encryptSecret(t.refresh_token),
    accessTokenEnc: encryptSecret(t.access_token),
    accessTokenExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
    scopes: t.scope ?? GOOGLE_SCOPES.join(" "),
    status: "connected",
    lastError: null,
    updatedAt: new Date(),
  };
  // Single connection per site: replace any previous one.
  const old = await getConnection();
  if (old) {
    await stopWatch(old).catch(() => undefined);
    await db().delete(schema.calendarConnections).where(eq(schema.calendarConnections.id, old.id));
  }
  const [row] = await db().insert(schema.calendarConnections).values(values).returning();
  // Resolve the primary calendar's display name and verify API access.
  try {
    const cal = await calendarFetch<{ id: string; summary: string; timeZone?: string }>(row, `/calendars/primary`);
    await db()
      .update(schema.calendarConnections)
      .set({ calendarSummary: cal.summary, lastSyncAt: new Date() })
      .where(eq(schema.calendarConnections.id, row.id));
  } catch (e) {
    await markError(row.id, e);
  }
  await ensureWatch().catch((e) => console.warn("[calendar] watch not started:", e instanceof Error ? e.message : e));
  return (await getConnection())!;
}

export async function getConnection(): Promise<CalendarConnection | null> {
  const rows = await db().select().from(schema.calendarConnections).limit(1);
  return rows[0] ?? null;
}

async function markError(id: string, e: unknown, status?: string) {
  await db()
    .update(schema.calendarConnections)
    .set({ lastError: e instanceof Error ? e.message.slice(0, 500) : String(e), ...(status ? { status } : {}), updatedAt: new Date() })
    .where(eq(schema.calendarConnections.id, id));
}

export async function getAccessToken(conn: CalendarConnection, forceRefresh = false): Promise<string> {
  if (!forceRefresh && conn.accessTokenEnc && conn.accessTokenExpiresAt && conn.accessTokenExpiresAt.getTime() > Date.now()) {
    return decryptSecret(conn.accessTokenEnc);
  }
  if (!conn.refreshTokenEnc) throw new CalendarUnavailableError("Calendar authorization missing", "needs_reauth");
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decryptSecret(conn.refreshTokenEnc) });
    const expires = new Date(Date.now() + (t.expires_in - 60) * 1000);
    await db()
      .update(schema.calendarConnections)
      .set({
        accessTokenEnc: encryptSecret(t.access_token),
        accessTokenExpiresAt: expires,
        ...(t.refresh_token ? { refreshTokenEnc: encryptSecret(t.refresh_token) } : {}),
        status: "connected",
        updatedAt: new Date(),
      })
      .where(eq(schema.calendarConnections.id, conn.id));
    conn.accessTokenEnc = encryptSecret(t.access_token);
    conn.accessTokenExpiresAt = expires;
    return t.access_token;
  } catch (e) {
    if (e instanceof GoogleApiError && (e.status === 400 || e.status === 401) && /invalid_grant|unauthorized_client/.test(e.body)) {
      // Refresh token revoked or expired → founder must reconnect.
      await markError(conn.id, new Error("Google authorization expired or was revoked. Please reconnect Google Calendar."), "needs_reauth");
      throw new CalendarUnavailableError("Google Calendar authorization expired — reconnect required", "needs_reauth");
    }
    throw e;
  }
}

/** Authenticated Calendar API request with retry on 401 (refresh once) and 429/5xx (exponential backoff). */
async function calendarFetch<T>(conn: CalendarConnection, path: string, init: RequestInit = {}, attempt = 1, refreshed = false): Promise<T> {
  const token = await getAccessToken(conn, refreshed);
  let res: Response;
  try {
    res = await fetch(`${endpoints().api}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
  } catch (e) {
    if (attempt < 3) {
      await sleep(250 * 2 ** attempt);
      return calendarFetch(conn, path, init, attempt + 1, refreshed);
    }
    throw new CalendarUnavailableError(`Network error contacting Google Calendar: ${e instanceof Error ? e.message : e}`, "api_error");
  }
  if (res.status === 401 && !refreshed) return calendarFetch(conn, path, init, attempt, true);
  if ((res.status === 429 || res.status >= 500 || (res.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(await res.clone().text()))) && attempt < 4) {
    await sleep(250 * 2 ** attempt);
    return calendarFetch(conn, path, init, attempt + 1, refreshed);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!res.ok) throw new GoogleApiError(res.status, text);
  return (text ? JSON.parse(text) : undefined) as T;
}

async function requireConnection(): Promise<CalendarConnection> {
  if (!googleConfigured()) throw new CalendarUnavailableError("Google Calendar is not configured on the server", "not_configured");
  const conn = await getConnection();
  if (!conn) throw new CalendarUnavailableError("Google Calendar is not connected", "not_connected");
  if (conn.status === "needs_reauth") throw new CalendarUnavailableError("Google Calendar needs to be reconnected", "needs_reauth");
  return conn;
}

export async function calendarStatus() {
  const configured = googleConfigured();
  const conn = configured ? await getConnection() : null;
  return {
    configured,
    connected: Boolean(conn && conn.status === "connected"),
    status: !configured ? "not_configured" : conn ? conn.status : "not_connected",
    accountEmail: conn?.accountEmail ?? null,
    calendarId: conn?.calendarId ?? null,
    calendarSummary: conn?.calendarSummary ?? null,
    lastSyncAt: conn?.lastSyncAt ?? null,
    lastError: conn?.lastError ?? null,
    watchExpiresAt: conn?.channelExpiresAt ?? null,
    gmailSending: Boolean(conn && (conn.scopes ?? "").split(" ").includes(GMAIL_SEND_SCOPE)),
  };
}

/* ------------------------------------------------------------------ */
/* Calendars                                                            */
/* ------------------------------------------------------------------ */

export async function listWritableCalendars(): Promise<{ id: string; summary: string; primary: boolean }[]> {
  const conn = await requireConnection();
  const data = await calendarFetch<{ items: { id: string; summary: string; primary?: boolean; accessRole: string }[] }>(
    conn,
    `/users/me/calendarList?minAccessRole=writer`,
  );
  return (data.items ?? []).map((c) => ({ id: c.id, summary: c.summary, primary: Boolean(c.primary) }));
}

export async function selectCalendar(calendarId: string) {
  const conn = await requireConnection();
  const cal = await calendarFetch<{ id: string; summary: string }>(conn, `/calendars/${encodeURIComponent(calendarId)}`);
  await stopWatch(conn).catch(() => undefined);
  await db()
    .update(schema.calendarConnections)
    .set({ calendarId: cal.id, calendarSummary: cal.summary, syncToken: null, updatedAt: new Date() })
    .where(eq(schema.calendarConnections.id, conn.id));
  await ensureWatch().catch(() => undefined);
}

export async function disconnectCalendar() {
  const conn = await getConnection();
  if (!conn) return;
  await stopWatch(conn).catch(() => undefined);
  if (conn.refreshTokenEnc) {
    await fetch(`${endpoints().revoke}?token=${encodeURIComponent(decryptSecret(conn.refreshTokenEnc))}`, { method: "POST" }).catch(() => undefined);
  }
  await db().delete(schema.calendarConnections).where(eq(schema.calendarConnections.id, conn.id));
}

/* ------------------------------------------------------------------ */
/* FreeBusy                                                             */
/* ------------------------------------------------------------------ */

export type Busy = { start: string; end: string };

/**
 * Busy blocks only (no titles/attendees/descriptions) for the selected
 * calendar plus the account's primary calendar.
 */
export async function getBusy(timeMin: Date, timeMax: Date): Promise<Busy[]> {
  const conn = await requireConnection();
  const ids = Array.from(new Set([conn.calendarId, "primary"]));
  try {
    const data = await calendarFetch<{ calendars: Record<string, { busy?: Busy[]; errors?: { reason: string }[] }> }>(conn, `/freeBusy`, {
      method: "POST",
      body: JSON.stringify({ timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), items: ids.map((id) => ({ id })) }),
    });
    const busy: Busy[] = [];
    for (const [id, cal] of Object.entries(data.calendars ?? {})) {
      if (cal.errors?.length) throw new GoogleApiError(502, `FreeBusy error for ${id}: ${cal.errors.map((e) => e.reason).join(",")}`);
      busy.push(...(cal.busy ?? []));
    }
    await db()
      .update(schema.calendarConnections)
      .set({ lastSyncAt: new Date(), lastError: null, status: "connected" })
      .where(eq(schema.calendarConnections.id, conn.id));
    return busy;
  } catch (e) {
    if (!(e instanceof CalendarUnavailableError && e.reason === "needs_reauth")) await markError(conn.id, e, "error");
    if (e instanceof CalendarUnavailableError) throw e;
    throw new CalendarUnavailableError(`Could not read Google Calendar availability: ${e instanceof Error ? e.message : e}`, "api_error");
  }
}

/* ------------------------------------------------------------------ */
/* Events                                                               */
/* ------------------------------------------------------------------ */

export type EventInput = {
  bookingId: string;
  reference: string;
  programName: string;
  playerCount: number;
  priceLabel: string;
  paymentLabel: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  athleteName: string;
  locationName: string;
  locationAddress?: string | null;
  timezone: string;
  startAt: Date;
  endAt: Date;
};

/** Deterministic Google event id (base32hex: 0-9 a-v) → retries are idempotent. */
export function eventIdForBooking(bookingId: string): string {
  return "ab1" + bookingId.replace(/-/g, "").toLowerCase();
}

function eventBody(e: EventInput) {
  return {
    summary: `AB1 Goalkeeping — ${e.programName}`,
    location: e.locationAddress || e.locationName,
    description: [
      `Booking reference: ${e.reference}`,
      `Program: ${e.programName}`,
      `Goalkeepers: ${e.playerCount}`,
      `Goalkeeper: ${e.athleteName}`,
      `Session price: ${e.priceLabel}`,
      `Payment: ${e.paymentLabel}`,
      ``,
      `Parent/guardian: ${e.guardianName}`,
      `Email: ${e.guardianEmail}`,
      `Phone: ${e.guardianPhone}`,
      ``,
      `Manage: ${siteUrl()}/admin/bookings/${e.bookingId}`,
    ].join("\n"),
    start: { dateTime: e.startAt.toISOString(), timeZone: e.timezone },
    end: { dateTime: e.endAt.toISOString(), timeZone: e.timezone },
    // Private, never shown to guests – used to link events back to bookings.
    extendedProperties: { private: { ab1BookingId: e.bookingId, ab1Reference: e.reference } },
    reminders: { useDefault: true },
    transparency: "opaque",
  };
}

type GEvent = {
  id: string;
  status: "confirmed" | "tentative" | "cancelled";
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  transparency?: "opaque" | "transparent";
  extendedProperties?: { private?: Record<string, string> };
};

export async function createBookingEvent(e: EventInput): Promise<{ eventId: string; calendarId: string }> {
  const conn = await requireConnection();
  const cal = encodeURIComponent(conn.calendarId);
  const id = eventIdForBooking(e.bookingId);
  try {
    const ev = await calendarFetch<GEvent>(conn, `/calendars/${cal}/events?sendUpdates=none`, {
      method: "POST",
      body: JSON.stringify({ id, ...eventBody(e) }),
    });
    return { eventId: ev.id, calendarId: conn.calendarId };
  } catch (err) {
    // 409 = event with this id already exists (a previous attempt succeeded) → update it instead.
    if (err instanceof GoogleApiError && err.status === 409) {
      const ev = await calendarFetch<GEvent>(conn, `/calendars/${cal}/events/${id}?sendUpdates=none`, {
        method: "PUT",
        body: JSON.stringify({ ...eventBody(e), status: "confirmed" }),
      });
      return { eventId: ev.id, calendarId: conn.calendarId };
    }
    throw err;
  }
}

export async function updateBookingEvent(calendarId: string, eventId: string, e: EventInput) {
  const conn = await requireConnection();
  await calendarFetch<GEvent>(conn, `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "PUT",
    body: JSON.stringify({ ...eventBody(e), status: "confirmed" }),
  });
}

export async function deleteBookingEvent(calendarId: string, eventId: string) {
  const conn = await requireConnection();
  try {
    await calendarFetch(conn, `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
      method: "DELETE",
    });
  } catch (e) {
    if (e instanceof GoogleApiError && (e.status === 404 || e.status === 410)) return; // already gone
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Push notifications (events.watch) + reconciliation                   */
/* ------------------------------------------------------------------ */

function webhookUrl(): string | null {
  const url = process.env.GOOGLE_WEBHOOK_URL || `${siteUrl()}/api/google/webhook`;
  return url.startsWith("https://") ? url : null; // Google requires public HTTPS
}

/** Start (or renew within 24h of expiry) the events.watch channel. */
export async function ensureWatch(): Promise<"started" | "renewed" | "ok" | "unavailable"> {
  const conn = await requireConnection();
  const address = webhookUrl();
  if (!address) return "unavailable";
  const soon = Date.now() + 24 * 3600 * 1000;
  if (conn.channelId && conn.channelExpiresAt && conn.channelExpiresAt.getTime() > soon) return "ok";
  const hadChannel = Boolean(conn.channelId);
  if (hadChannel) await stopWatch(conn).catch(() => undefined);
  const channelId = crypto.randomUUID();
  const token = randomToken(24);
  const res = await calendarFetch<{ id: string; resourceId: string; expiration?: string }>(
    conn,
    `/calendars/${encodeURIComponent(conn.calendarId)}/events/watch`,
    { method: "POST", body: JSON.stringify({ id: channelId, type: "web_hook", address, token, params: { ttl: String(7 * 24 * 3600) } }) },
  );
  await db()
    .update(schema.calendarConnections)
    .set({
      channelId: res.id,
      channelResourceId: res.resourceId,
      channelTokenHash: sha256(token),
      channelExpiresAt: res.expiration ? new Date(Number(res.expiration)) : new Date(Date.now() + 7 * 24 * 3600 * 1000),
      updatedAt: new Date(),
    })
    .where(eq(schema.calendarConnections.id, conn.id));
  return hadChannel ? "renewed" : "started";
}

async function stopWatch(conn: CalendarConnection) {
  if (!conn.channelId || !conn.channelResourceId) return;
  try {
    await calendarFetch(conn, `/channels/stop`, { method: "POST", body: JSON.stringify({ id: conn.channelId, resourceId: conn.channelResourceId }) });
  } finally {
    await db()
      .update(schema.calendarConnections)
      .set({ channelId: null, channelResourceId: null, channelTokenHash: null, channelExpiresAt: null })
      .where(eq(schema.calendarConnections.id, conn.id));
  }
}

/** Validate an incoming Google push notification against the stored channel. */
export async function verifyWebhook(channelId: string | null, token: string | null): Promise<boolean> {
  if (!channelId || !token) return false;
  const conn = await getConnection();
  if (!conn?.channelId || !conn.channelTokenHash) return false;
  return safeEqual(conn.channelId, channelId) && safeEqual(conn.channelTokenHash, sha256(token));
}

export type ReconcileReport = { checked: number; conflicts: number; resolved: number; errors: string[] };

/**
 * Compare every upcoming confirmed booking with its Google Calendar event.
 * External changes are FLAGGED for review — the founder's calendar is never
 * silently overwritten and bookings are never silently cancelled.
 */
export async function reconcileCalendar(now = new Date()): Promise<ReconcileReport> {
  const conn = await requireConnection();
  const report: ReconcileReport = { checked: 0, conflicts: 0, resolved: 0, errors: [] };
  const upcoming = await db()
    .select()
    .from(schema.bookings)
    .where(and(eq(schema.bookings.status, "confirmed"), gte(schema.bookings.endAt, now), isNotNull(schema.bookings.calendarEventId)));
  if (!upcoming.length) {
    await db().update(schema.calendarConnections).set({ lastSyncAt: new Date() }).where(eq(schema.calendarConnections.id, conn.id));
    return report;
  }
  const minStart = new Date(Math.min(...upcoming.map((b) => b.startAt.getTime())));
  const maxEnd = new Date(Math.max(...upcoming.map((b) => b.endAt.getTime())));

  // Other (non-AB1-booking) events in the window, used to detect new overlaps.
  let others: GEvent[] = [];
  try {
    let pageToken: string | undefined;
    do {
      const q = new URLSearchParams({
        timeMin: minStart.toISOString(),
        timeMax: maxEnd.toISOString(),
        singleEvents: "true",
        showDeleted: "false",
        maxResults: "250",
        ...(pageToken ? { pageToken } : {}),
      });
      const page = await calendarFetch<{ items: GEvent[]; nextPageToken?: string }>(conn, `/calendars/${encodeURIComponent(conn.calendarId)}/events?${q}`);
      others.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
  } catch (e) {
    report.errors.push(`events.list: ${e instanceof Error ? e.message : e}`);
  }
  const ourIds = new Set(upcoming.map((b) => b.calendarEventId));
  others = others.filter((e) => !ourIds.has(e.id) && e.status !== "cancelled" && e.transparency !== "transparent" && e.start?.dateTime);

  for (const b of upcoming) {
    report.checked++;
    let problem: string | null = null;
    try {
      const ev = await calendarFetch<GEvent>(conn, `/calendars/${encodeURIComponent(b.calendarId ?? conn.calendarId)}/events/${encodeURIComponent(b.calendarEventId!)}`);
      if (ev.status === "cancelled") problem = "The Google Calendar event was deleted or cancelled outside the website.";
      else {
        const s = ev.start?.dateTime ? new Date(ev.start.dateTime).getTime() : NaN;
        const en = ev.end?.dateTime ? new Date(ev.end.dateTime).getTime() : NaN;
        if (s !== b.startAt.getTime() || en !== b.endAt.getTime()) {
          problem = `The Google Calendar event was moved to ${ev.start?.dateTime ?? ev.start?.date} – ${ev.end?.dateTime ?? ev.end?.date}.`;
        }
      }
    } catch (e) {
      if (e instanceof GoogleApiError && (e.status === 404 || e.status === 410)) problem = "The Google Calendar event no longer exists.";
      else {
        report.errors.push(`${b.reference}: ${e instanceof Error ? e.message : e}`);
        continue;
      }
    }
    if (!problem) {
      const overlap = others.find((o) => new Date(o.start!.dateTime!).getTime() < b.endAt.getTime() && new Date(o.end!.dateTime!).getTime() > b.startAt.getTime());
      if (overlap) problem = "Another event on your Google Calendar now overlaps this session.";
    }
    if (problem && (b.syncStatus !== "conflict" || b.syncMessage !== problem)) {
      report.conflicts++;
      await db().update(schema.bookings).set({ syncStatus: "conflict", syncMessage: problem, updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
      await db().insert(schema.bookingEvents).values({ bookingId: b.id, type: "calendar_conflict", message: problem, actor: "calendar-sync" });
    } else if (problem) {
      report.conflicts++;
    } else if (b.syncStatus === "conflict" || b.syncStatus === "error") {
      report.resolved++;
      await db().update(schema.bookings).set({ syncStatus: "synced", syncMessage: null, updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
      await db().insert(schema.bookingEvents).values({ bookingId: b.id, type: "calendar_resolved", message: "Calendar event matches the booking again.", actor: "calendar-sync" });
    }
  }
  await db()
    .update(schema.calendarConnections)
    .set({ lastSyncAt: new Date(), lastError: report.errors[0] ?? null, status: report.errors.length ? "error" : "connected" })
    .where(eq(schema.calendarConnections.id, conn.id));
  return report;
}

/** Bookings whose calendar operation failed and can be retried. */
export async function bookingsNeedingCalendarRetry() {
  return db()
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(inArray(schema.bookings.status, ["confirmed"]), eq(schema.bookings.syncStatus, "error")));
}
