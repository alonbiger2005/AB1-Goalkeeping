import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { checkSlot, computeSlots, excludeInterval, localDateTime, type AvailabilityInput } from "@/lib/scheduling/availability";

const CHI = "America/Chicago";
const NY = "America/New_York";

const base = (over: Partial<AvailabilityInput> = {}): AvailabilityInput => ({
  timezone: CHI,
  rules: [{ weekday: 2, startTime: "15:00", endTime: "19:00" }], // Tuesdays 3–7 PM
  overrides: [],
  settings: {
    bookingsEnabled: true,
    sessionDurationMinutes: 60,
    bufferMinutes: 0,
    minNoticeHours: 24,
    maxAdvanceDays: 60,
    maxSessionsPerDay: 10,
    slotIntervalMinutes: 60,
  },
  bookings: [],
  calendarBusy: [],
  now: new Date("2026-12-01T12:00:00Z"),
  fromDate: "2026-12-08", // a Tuesday
  days: 1,
  ...over,
});

describe("availability engine", () => {
  it("offers hourly slots inside weekly hours in Central time", () => {
    const slots = computeSlots(base());
    expect(slots.map((s) => s.localTime)).toEqual(["3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM"]);
    // 3 PM CST (UTC-6) is 21:00 UTC
    expect(slots[0].start).toBe("2026-12-08T21:00:00.000Z");
  });

  it("interprets the same rule in Eastern time for an Eastern location", () => {
    const slots = computeSlots(base({ timezone: NY }));
    expect(slots[0].start).toBe("2026-12-08T20:00:00.000Z"); // 3 PM EST = 20:00 UTC
    expect(slots[0].timezone).toBe(NY);
  });

  it("removes slots that overlap Google Calendar busy time (e.g. a class)", () => {
    // Busy 4:30–5:15 PM Central
    const busy = [{ start: "2026-12-08T22:30:00Z", end: "2026-12-08T23:15:00Z" }];
    const slots = computeSlots(base({ calendarBusy: busy }));
    expect(slots.map((s) => s.localTime)).toEqual(["3:00 PM", "6:00 PM"]);
  });

  it("applies the between-session buffer", () => {
    const booking = [{ start: "2026-12-08T21:00:00Z", end: "2026-12-08T22:00:00Z" }]; // 3–4 PM
    const noBuffer = computeSlots(base({ bookings: booking }));
    expect(noBuffer.map((s) => s.localTime)).toEqual(["4:00 PM", "5:00 PM", "6:00 PM"]);
    const s = base({ bookings: booking });
    s.settings.bufferMinutes = 15;
    expect(computeSlots(s).map((x) => x.localTime)).toEqual(["5:00 PM", "6:00 PM"]);
  });

  it("respects max sessions per day", () => {
    const s = base({ bookings: [{ start: "2026-12-08T21:00:00Z", end: "2026-12-08T22:00:00Z" }] });
    s.settings.maxSessionsPerDay = 1;
    expect(computeSlots(s)).toEqual([]);
  });

  it("respects minimum notice and maximum advance window", () => {
    const soon = base({ now: new Date("2026-12-07T22:30:00Z") }); // 24h notice → earliest 12/8 22:30Z
    expect(computeSlots(soon).map((s) => s.localTime)).toEqual(["5:00 PM", "6:00 PM"]);
    const far = base();
    far.settings.maxAdvanceDays = 3;
    expect(computeSlots(far)).toEqual([]);
  });

  it("supports whole-day blocks, partial blocks and extra availability", () => {
    expect(computeSlots(base({ overrides: [{ date: "2026-12-08", kind: "block", startTime: null, endTime: null }] }))).toEqual([]);
    const partial = computeSlots(base({ overrides: [{ date: "2026-12-08", kind: "block", startTime: "16:00", endTime: "18:00" }] }));
    expect(partial.map((s) => s.localTime)).toEqual(["3:00 PM", "6:00 PM"]);
    const extra = computeSlots(base({ fromDate: "2026-12-09", overrides: [{ date: "2026-12-09", kind: "extra", startTime: "09:00", endTime: "11:00" }] }));
    expect(extra.map((s) => s.localTime)).toEqual(["9:00 AM", "10:00 AM"]);
  });

  it("returns nothing when bookings are disabled or duration is not configured", () => {
    const off = base();
    off.settings.bookingsEnabled = false;
    expect(computeSlots(off)).toEqual([]);
    const noDur = base();
    noDur.settings.sessionDurationMinutes = null;
    expect(computeSlots(noDur)).toEqual([]);
  });

  it("handles the spring-forward DST transition (Mar 8 2026, Central)", () => {
    // Sunday Mar 8 2026: 2:00–3:00 AM does not exist in Central time.
    expect(localDateTime("2026-03-08", "02:30", CHI)).toBeNull();
    const input = base({
      rules: [{ weekday: 7, startTime: "01:00", endTime: "05:00" }],
      fromDate: "2026-03-08",
      now: new Date("2026-03-01T00:00:00Z"),
    });
    const slots = computeSlots(input);
    // 1:00 AM CST = 07:00Z; next hour step lands at 3:00 AM CDT = 08:00Z (real elapsed hour)
    expect(slots.map((s) => s.start)).toEqual(["2026-03-08T07:00:00.000Z", "2026-03-08T08:00:00.000Z", "2026-03-08T09:00:00.000Z"]);
    expect(slots.map((s) => s.localTime)).toEqual(["1:00 AM", "3:00 AM", "4:00 AM"]);
  });

  it("keeps wall-clock times across the fall-back transition (Nov 1 2026)", () => {
    // Weekly Sunday 4 PM rule before and after DST ends gives different UTC offsets.
    const rules = [{ weekday: 7, startTime: "16:00", endTime: "17:00" }];
    const before = computeSlots(base({ rules, fromDate: "2026-10-25", now: new Date("2026-10-01T00:00:00Z") }));
    const after = computeSlots(base({ rules, fromDate: "2026-11-01", now: new Date("2026-10-01T00:00:00Z") }));
    expect(before[0].start).toBe("2026-10-25T21:00:00.000Z"); // CDT, UTC-5
    expect(after[0].start).toBe("2026-11-01T22:00:00.000Z"); // CST, UTC-6
    expect(before[0].localTime).toBe(after[0].localTime);
  });

  it("checkSlot validates one requested start and explains rejections", () => {
    const input = base();
    expect(checkSlot(input, "2026-12-08T21:00:00.000Z")).toBeNull();
    expect(checkSlot(input, "2026-12-08T15:00:00.000Z")).toBe("outside_hours");
    expect(checkSlot({ ...input, calendarBusy: [{ start: "2026-12-08T21:00:00Z", end: "2026-12-08T22:00:00Z" }] }, "2026-12-08T21:00:00.000Z")).toBe("conflict");
    expect(checkSlot({ ...input, now: new Date("2026-12-08T12:00:00Z") }, "2026-12-08T21:00:00.000Z")).toBe("too_soon");
  });

  it("excludeInterval removes a booking's own event from busy time", () => {
    const own = { start: "2026-12-08T21:00:00Z", end: "2026-12-08T22:00:00Z" };
    const busy = [{ start: "2026-12-08T20:30:00Z", end: "2026-12-08T22:00:00Z" }];
    const res = excludeInterval(busy, own).map((b) => [new Date(b.start).toISOString(), new Date(b.end).toISOString()]);
    expect(res).toEqual([["2026-12-08T20:30:00.000Z", "2026-12-08T21:00:00.000Z"]]);
  });

  describe("group capacity", () => {
    const SG = { id: "small-group", capacity: 3 };
    const IND = { id: "individual", capacity: 1 };
    const fourPm = { start: "2026-12-08T22:00:00Z", end: "2026-12-08T23:00:00Z" };

    it("an individual session takes the whole slot for every program", () => {
      const held = [{ ...fourPm, programId: IND.id, seats: 1 }];
      for (const program of [IND, SG]) {
        expect(computeSlots(base({ bookings: held, program })).map((s) => s.localTime)).toEqual(["3:00 PM", "5:00 PM", "6:00 PM"]);
      }
    });

    it("a small-group booking leaves the remaining spots open for the same program only", () => {
      const held = [{ ...fourPm, programId: SG.id, seats: 1 }];
      const sg = computeSlots(base({ bookings: held, program: SG }));
      expect(sg.find((s) => s.localTime === "4:00 PM")?.seatsLeft).toBe(2);
      expect(sg.find((s) => s.localTime === "3:00 PM")?.seatsLeft).toBe(3);
      // Individual and group (other program) cannot use that time.
      expect(computeSlots(base({ bookings: held, program: IND })).map((s) => s.localTime)).not.toContain("4:00 PM");
      expect(computeSlots(base({ bookings: held, program: { id: "group", capacity: 5 } })).map((s) => s.localTime)).not.toContain("4:00 PM");
    });

    it("closes a group session once it is full and checks seats per booking", () => {
      const two = [
        { ...fourPm, programId: SG.id, seats: 1 },
        { ...fourPm, programId: SG.id, seats: 1 },
      ];
      const input = base({ bookings: two, program: SG });
      expect(checkSlot(input, fourPm.start, 1)).toBeNull();
      expect(checkSlot(input, fourPm.start, 2)).toBe("session_full");
      const full = base({ bookings: [...two, { ...fourPm, programId: SG.id, seats: 1 }], program: SG });
      expect(computeSlots(full).map((s) => s.localTime)).not.toContain("4:00 PM");
      expect(checkSlot(full, fourPm.start)).toBe("session_full");
    });

    it("a group session at 4:00 blocks an overlapping 4:30 start, even for the same program", () => {
      const s = base({ bookings: [{ ...fourPm, programId: SG.id, seats: 1 }], program: SG });
      s.settings.slotIntervalMinutes = 30;
      const times = computeSlots(s).map((x) => x.localTime);
      expect(times).toContain("4:00 PM");
      expect(times).not.toContain("4:30 PM");
      expect(times).not.toContain("3:30 PM");
    });

    it("joining ignores the session's own calendar event but not other busy time", () => {
      const held = [{ ...fourPm, programId: SG.id, seats: 1 }];
      expect(computeSlots(base({ bookings: held, program: SG, calendarBusy: [fourPm] })).map((s) => s.localTime)).toContain("4:00 PM");
      const clash = [{ start: "2026-12-08T22:00:00Z", end: "2026-12-08T23:30:00Z" }];
      expect(computeSlots(base({ bookings: held, program: SG, calendarBusy: clash })).map((s) => s.localTime)).not.toContain("4:00 PM");
    });

    it("joining an existing session does not count against max sessions per day", () => {
      const s = base({ bookings: [{ ...fourPm, programId: SG.id, seats: 1 }], program: SG });
      s.settings.maxSessionsPerDay = 1;
      expect(computeSlots(s).map((x) => x.localTime)).toEqual(["4:00 PM"]);
    });
  });

  it("never mixes zones: a Chicago slot displayed for an Eastern location shifts one hour", () => {
    const iso = computeSlots(base())[0].start;
    expect(DateTime.fromISO(iso).setZone(NY).toFormat("h:mm a")).toBe("4:00 PM");
  });
});
