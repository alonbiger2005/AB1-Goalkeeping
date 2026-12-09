/**
 * Pure, time-zone aware availability engine.
 *
 * A slot is offered only when it satisfies ALL of:
 *   1. the coach's weekly hours for that location (or an "extra" date override),
 *   2. no "block" override for that date/time,
 *   3. minimum booking notice and maximum advance window,
 *   4. maximum sessions per day,
 *   5. no overlap (including the between-session buffer) with existing
 *      bookings or with Google Calendar busy time — EXCEPT joining an
 *      existing group session: a group program's slot can be shared by
 *      several bookings of the SAME program at the SAME time, up to the
 *      program's capacity (max goalkeepers). An individual session always
 *      takes the whole slot.
 *
 * All rule times ("HH:MM") and dates ("YYYY-MM-DD") are interpreted in the
 * location's IANA time zone (America/Chicago or America/New_York), using
 * Luxon so daylight-saving transitions are handled correctly. Instants are
 * exchanged as UTC ISO strings / epoch millis.
 */
import { DateTime, Interval } from "luxon";

export type Rule = { weekday: number; startTime: string; endTime: string; active?: boolean };
export type Override = {
  date: string; // YYYY-MM-DD (local to the location)
  kind: "block" | "extra";
  startTime: string | null;
  endTime: string | null;
};
export type BusyInterval = { start: string | Date; end: string | Date };
/**
 * A date range (inclusive, local to the location) when the coach is in that
 * location — e.g. Knoxville during the school year, Brentwood during breaks.
 * When a location has seasons, its weekly hours apply only inside them.
 */
export type Season = { startDate: string; endDate: string };
/** A website booking holding time. programId/seats enable group-session sharing. */
export type HeldBooking = BusyInterval & { programId?: string | null; seats?: number };
/** The program being booked: capacity = max goalkeepers in one session (1 = individual). */
export type SlotProgram = { id: string; capacity: number };

export type BookingRules = {
  bookingsEnabled: boolean;
  sessionDurationMinutes: number | null; // must be configured by the founder
  bufferMinutes: number;
  minNoticeHours: number;
  maxAdvanceDays: number;
  maxSessionsPerDay: number;
  slotIntervalMinutes: number;
};

export type Slot = {
  start: string; // UTC ISO
  end: string; // UTC ISO
  localDate: string; // YYYY-MM-DD in location zone
  localTime: string; // e.g. "4:30 PM"
  timezone: string;
  /** Goalkeepers the session holds (program max). */
  capacity: number;
  /** Spots still open in this session. */
  seatsLeft: number;
};

export type AvailabilityInput = {
  timezone: string;
  rules: Rule[];
  overrides: Override[];
  /** Empty or omitted → the weekly hours apply on every date. */
  seasons?: Season[];
  settings: BookingRules;
  /** Existing bookings that hold time (pending, proposed, confirmed, completed), any location. */
  bookings: HeldBooking[];
  /** Program being booked. Omitted → treated as an exclusive (individual) session. */
  program?: SlotProgram | null;
  /** Busy blocks returned by Google Calendar FreeBusy. */
  calendarBusy: BusyInterval[];
  now: Date;
  fromDate: string; // YYYY-MM-DD inclusive, location zone
  days: number;
};

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseHHMM(v: string): { hour: number; minute: number } {
  const m = HHMM.exec(v);
  if (!m) throw new Error(`Invalid time "${v}" (expected HH:MM)`);
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

/**
 * Build a zoned DateTime for a local date + "HH:MM". Returns null for local
 * times that do not exist (spring-forward gap) so they are never offered.
 */
export function localDateTime(date: string, hhmm: string, zone: string): DateTime | null {
  const { hour, minute } = parseHHMM(hhmm);
  const dt = DateTime.fromISO(date, { zone }).set({ hour, minute, second: 0, millisecond: 0 });
  if (!dt.isValid || dt.hour !== hour || dt.minute !== minute) return null;
  return dt;
}

function toInterval(b: BusyInterval): Interval {
  const s = DateTime.fromJSDate(new Date(b.start));
  const e = DateTime.fromJSDate(new Date(b.end));
  return Interval.fromDateTimes(s, e);
}

type Window = { start: DateTime; end: DateTime };

function subtract(windows: Window[], block: Window): Window[] {
  const out: Window[] = [];
  for (const w of windows) {
    if (block.end <= w.start || block.start >= w.end) {
      out.push(w);
      continue;
    }
    if (block.start > w.start) out.push({ start: w.start, end: block.start });
    if (block.end < w.end) out.push({ start: block.end, end: w.end });
  }
  return out;
}

/** Is the coach in this location on `date`? (No seasons → always.) */
export function inSeason(date: string, seasons: Season[] | undefined): boolean {
  if (!seasons || seasons.length === 0) return true;
  return seasons.some((s) => date >= s.startDate && date <= s.endDate);
}

/** Windows of coach-defined availability for one local date. */
export function windowsForDate(date: string, zone: string, rules: Rule[], overrides: Override[], seasons?: Season[]): Window[] {
  const day = DateTime.fromISO(date, { zone });
  const weekday = day.weekday; // 1..7
  let windows: Window[] = [];
  const push = (startT: string, endT: string) => {
    const s = localDateTime(date, startT, zone) ?? localDateTime(date, nextValidTime(date, startT, zone), zone);
    const e = localDateTime(date, endT, zone) ?? localDateTime(date, nextValidTime(date, endT, zone), zone);
    if (s && e && e > s) windows.push({ start: s, end: e });
  };
  if (inSeason(date, seasons)) for (const r of rules) if (r.active !== false && r.weekday === weekday) push(r.startTime, r.endTime);
  const todays = overrides.filter((o) => o.date === date);
  for (const o of todays) if (o.kind === "extra" && o.startTime && o.endTime) push(o.startTime, o.endTime);
  for (const o of todays) {
    if (o.kind !== "block") continue;
    if (!o.startTime || !o.endTime) return []; // whole-day block
    const s = localDateTime(date, o.startTime, zone);
    const e = localDateTime(date, o.endTime, zone);
    if (s && e) windows = subtract(windows, { start: s, end: e });
  }
  return windows.sort((a, b) => a.start.toMillis() - b.start.toMillis());
}

/** For a time in the DST gap, the first valid local time after it. */
function nextValidTime(date: string, hhmm: string, zone: string): string {
  const { hour, minute } = parseHHMM(hhmm);
  for (let add = 1; add <= 120; add++) {
    const total = hour * 60 + minute + add;
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    const t = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    if (localDateTime(date, t, zone)) return t;
  }
  return hhmm;
}

function overlapsAny(candidate: Interval, busy: Interval[]): boolean {
  return busy.some((b) => b.isValid && candidate.overlaps(b));
}

export type SlotRejection =
  | "bookings_disabled"
  | "duration_not_configured"
  | "outside_hours"
  | "too_soon"
  | "too_far"
  | "day_full"
  | "session_full"
  | "conflict";

const ms = (v: string | Date) => new Date(v).getTime();

/**
 * How a candidate session [start, end) relates to the website bookings that
 * already hold time (each padded by the buffer):
 *  - "free":  nothing overlaps → a new session can start here.
 *  - "join":  the only overlaps are bookings of the SAME group program at the
 *             SAME start/end → the caller may join while seats remain.
 *  - "blocked": anything else (an individual session, another program, or a
 *             different start time overlaps).
 */
export function sessionFit(
  held: HeldBooking[],
  startMs: number,
  endMs: number,
  program: SlotProgram | null | undefined,
  bufferMinutes = 0,
): { kind: "free" } | { kind: "join"; taken: number } | { kind: "blocked" } {
  const pad = bufferMinutes * 60_000;
  const overlapping = held.filter((b) => ms(b.start) < endMs + pad && ms(b.end) > startMs - pad);
  if (!overlapping.length) return { kind: "free" };
  const sameSession = overlapping.every(
    (b) => program && program.capacity > 1 && b.programId === program.id && ms(b.start) === startMs && ms(b.end) === endMs,
  );
  if (!sameSession) return { kind: "blocked" };
  return { kind: "join", taken: overlapping.reduce((n, b) => n + (b.seats ?? 1), 0) };
}

/** Number of distinct sessions (start times) held on a local day. */
function sessionsOn(held: HeldBooking[], dayInterval: Interval): number {
  const starts = new Set<number>();
  for (const b of held) {
    const s = DateTime.fromMillis(ms(b.start));
    if (dayInterval.contains(s)) starts.add(s.toMillis());
  }
  return starts.size;
}

/** Compute bookable slots for a date range. */
export function computeSlots(input: AvailabilityInput): Slot[] {
  const { settings, timezone: zone } = input;
  if (!settings.bookingsEnabled || !settings.sessionDurationMinutes) return [];
  const duration = settings.sessionDurationMinutes;
  const step = Math.max(5, settings.slotIntervalMinutes || 30);
  const now = DateTime.fromJSDate(input.now);
  const earliest = now.plus({ hours: settings.minNoticeHours });
  const latest = now.plus({ days: settings.maxAdvanceDays });
  const program = input.program ?? null;
  const capacity = Math.max(1, program?.capacity ?? 1);
  const calendarBusy = input.calendarBusy.map(toInterval);
  const out: Slot[] = [];
  const first = DateTime.fromISO(input.fromDate, { zone });

  for (let i = 0; i < input.days; i++) {
    const day = first.plus({ days: i });
    const date = day.toISODate()!;
    const dayStart = day.startOf("day");
    const dayInterval = Interval.fromDateTimes(dayStart, dayStart.plus({ days: 1 }));
    const dayFull = sessionsOn(input.bookings, dayInterval) >= settings.maxSessionsPerDay;

    for (const w of windowsForDate(date, zone, input.rules, input.overrides, input.seasons)) {
      // Grid starts, plus the start of any existing session of this group program
      // inside the window (so an off-grid group session can still be joined).
      const starts = new Map<number, DateTime>();
      for (let s = w.start; s.plus({ minutes: duration }) <= w.end; s = s.plus({ minutes: step })) starts.set(s.toMillis(), s);
      if (capacity > 1) {
        for (const b of input.bookings) {
          if (b.programId !== program?.id) continue;
          const s = DateTime.fromMillis(ms(b.start)).setZone(zone);
          if (s >= w.start && s.plus({ minutes: duration }) <= w.end) starts.set(s.toMillis(), s);
        }
      }
      for (const s of [...starts.values()].sort((a, b) => a.toMillis() - b.toMillis())) {
        const e = s.plus({ minutes: duration });
        if (s < earliest || s > latest) continue;
        const fit = sessionFit(input.bookings, s.toMillis(), e.toMillis(), program, settings.bufferMinutes);
        if (fit.kind === "blocked") continue;
        if (fit.kind === "free" && dayFull) continue;
        const taken = fit.kind === "join" ? fit.taken : 0;
        if (taken >= capacity) continue;
        // Calendar busy time. When joining, the session's own calendar events are
        // part of the busy time: ignore busy blocks lying entirely inside [s, e).
        // FreeBusy merges overlapping events, so a block reaching outside the
        // session may hide a real clash and still blocks (conservative).
        const padded = Interval.fromDateTimes(s.minus({ minutes: settings.bufferMinutes }), e.plus({ minutes: settings.bufferMinutes }));
        const busy = fit.kind === "join" ? calendarBusy.filter((b) => !(b.start! >= s && b.end! <= e)) : calendarBusy;
        if (overlapsAny(padded, busy)) continue;
        out.push({
          start: s.toUTC().toISO()!,
          end: e.toUTC().toISO()!,
          localDate: date,
          localTime: s.toFormat("h:mm a"),
          timezone: zone,
          capacity,
          seatsLeft: capacity - taken,
        });
      }
    }
  }
  return out;
}

/**
 * Validate one specific requested start time (used at submission and again at
 * approval). `seats` = goalkeepers in this booking. Returns null when bookable,
 * otherwise the reason.
 */
export function checkSlot(input: Omit<AvailabilityInput, "fromDate" | "days">, startIso: string, seats = 1): SlotRejection | null {
  const { settings, timezone: zone } = input;
  if (!settings.bookingsEnabled) return "bookings_disabled";
  if (!settings.sessionDurationMinutes) return "duration_not_configured";
  const start = DateTime.fromISO(startIso, { zone });
  if (!start.isValid) return "outside_hours";
  const date = start.toISODate()!;
  const all = computeSlots({ ...input, fromDate: date, days: 1 });
  const match = all.find((s) => DateTime.fromISO(s.start).toMillis() === start.toMillis());
  if (match) return match.seatsLeft >= seats ? null : "session_full";

  // Explain why (for clear admin/public messages).
  const now = DateTime.fromJSDate(input.now);
  if (start < now.plus({ hours: settings.minNoticeHours })) return "too_soon";
  if (start > now.plus({ days: settings.maxAdvanceDays })) return "too_far";
  const end = start.plus({ minutes: settings.sessionDurationMinutes });
  const inWindow = windowsForDate(date, zone, input.rules, input.overrides, input.seasons).some((w) => start >= w.start && end <= w.end);
  if (!inWindow) return "outside_hours";
  const fit = sessionFit(input.bookings, start.toMillis(), end.toMillis(), input.program, settings.bufferMinutes);
  if (fit.kind === "join" && fit.taken >= (input.program?.capacity ?? 1)) return "session_full";
  const dayInterval = Interval.fromDateTimes(start.startOf("day"), start.startOf("day").plus({ days: 1 }));
  if (fit.kind === "free" && sessionsOn(input.bookings, dayInterval) >= settings.maxSessionsPerDay) return "day_full";
  return "conflict";
}

export const REJECTION_MESSAGES: Record<SlotRejection, string> = {
  bookings_disabled: "Online booking is temporarily paused.",
  duration_not_configured: "Session length has not been configured yet.",
  outside_hours: "That time is outside the available training hours.",
  too_soon: "That time is too soon — please allow more notice.",
  too_far: "That date is too far in advance.",
  day_full: "That day is fully booked.",
  session_full: "Sorry — that session doesn't have enough spots left.",
  conflict: "That time is no longer available.",
};

/** Remove a booking's own interval from busy blocks (used when re-validating a reschedule). */
export function excludeInterval(busy: BusyInterval[], own: BusyInterval): BusyInterval[] {
  const ownI = toInterval(own);
  const out: BusyInterval[] = [];
  for (const b of busy) {
    const bi = toInterval(b);
    if (!bi.overlaps(ownI)) {
      out.push(b);
      continue;
    }
    for (const piece of bi.difference(ownI)) {
      if (piece.start && piece.end && piece.length() > 0) out.push({ start: piece.start.toJSDate(), end: piece.end.toJSDate() });
    }
  }
  return out;
}

export function formatInZone(iso: string | Date, zone: string, fmt = "cccc, LLLL d, yyyy 'at' h:mm a ZZZZ"): string {
  const dt = typeof iso === "string" ? DateTime.fromISO(iso) : DateTime.fromJSDate(iso);
  return dt.setZone(zone).toFormat(fmt);
}

export function zoneLabel(zone: string): string {
  if (zone === "America/Chicago") return "Central Time";
  if (zone === "America/New_York") return "Eastern Time";
  return zone;
}
