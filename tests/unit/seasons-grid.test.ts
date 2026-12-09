import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { checkSlot, computeSlots, inSeason, type AvailabilityInput } from "@/lib/scheduling/availability";
import { blocksToGrid, gridToBlocks } from "@/lib/scheduling/grid";
import { placeForLocationName, SCHOOL_SEASONS } from "@/lib/scheduling/school-calendar";

const base = (over: Partial<AvailabilityInput> = {}): AvailabilityInput => ({
  timezone: "America/Chicago",
  rules: [{ weekday: 2, startTime: "15:00", endTime: "17:00" }], // Tuesdays 3–5 PM
  overrides: [],
  settings: { bookingsEnabled: true, sessionDurationMinutes: 60, bufferMinutes: 0, minNoticeHours: 0, maxAdvanceDays: 90, maxSessionsPerDay: 10, slotIntervalMinutes: 60 },
  bookings: [],
  calendarBusy: [],
  now: new Date("2026-12-01T12:00:00Z"),
  fromDate: "2026-12-08",
  days: 14, // Tuesdays Dec 8 and Dec 15
  ...over,
});

describe("seasons: where the coach is", () => {
  it("no seasons → weekly hours apply every week", () => {
    expect(new Set(computeSlots(base()).map((s) => s.localDate))).toEqual(new Set(["2026-12-08", "2026-12-15"]));
  });

  it("weekly hours apply only inside the location's seasons", () => {
    const slots = computeSlots(base({ seasons: [{ startDate: "2026-12-10", endDate: "2027-01-18" }] }));
    expect(new Set(slots.map((s) => s.localDate))).toEqual(new Set(["2026-12-15"]));
    const outside = DateTime.fromISO("2026-12-08T15:00", { zone: "America/Chicago" }).toUTC().toISO()!;
    expect(checkSlot(base({ seasons: [{ startDate: "2026-12-10", endDate: "2027-01-18" }] }), outside)).toBe("outside_hours");
  });

  it("an 'extra time' override still opens a date outside the seasons", () => {
    const slots = computeSlots(
      base({ seasons: [{ startDate: "2027-01-01", endDate: "2027-01-31" }], overrides: [{ date: "2026-12-09", kind: "extra", startTime: "10:00", endTime: "11:00" }] }),
    );
    expect(slots.map((s) => s.localDate)).toEqual(["2026-12-09"]);
  });

  it("season boundaries are inclusive", () => {
    const s = [{ startDate: "2027-03-06", endDate: "2027-03-14" }];
    expect(inSeason("2027-03-06", s)).toBe(true);
    expect(inSeason("2027-03-14", s)).toBe(true);
    expect(inSeason("2027-03-15", s)).toBe(false);
  });

  it("UT Knoxville calendar: Knoxville and Brentwood seasons never overlap and leave no gaps", () => {
    const sorted = [...SCHOOL_SEASONS].sort((a, b) => a.startDate.localeCompare(b.startDate));
    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = DateTime.fromISO(sorted[i - 1].endDate);
      expect(DateTime.fromISO(sorted[i].startDate).toISODate()).toBe(prevEnd.plus({ days: 1 }).toISODate());
      expect(sorted[i].place).not.toBe(sorted[i - 1].place);
    }
    // Spring 2027: classes begin Tue Jan 19 (Knoxville); spring break Mar 8–12 (Brentwood).
    expect(sorted.find((x) => inSeason("2027-01-19", [x]))?.place).toBe("knoxville");
    expect(sorted.find((x) => inSeason("2027-03-10", [x]))?.place).toBe("brentwood");
    expect(sorted.find((x) => inSeason("2027-07-04", [x]))?.place).toBe("brentwood");
  });

  it("maps location names to school-calendar places", () => {
    expect(placeForLocationName("Knoxville")).toBe("knoxville");
    expect(placeForLocationName("Brentwood / Nashville")).toBe("brentwood");
    expect(placeForLocationName("Chattanooga")).toBeNull();
  });
});

describe("weekly hours grid", () => {
  it("round-trips blocks through the 30-minute grid", () => {
    const blocks = [
      { weekday: 1, startTime: "16:00", endTime: "19:00" },
      { weekday: 6, startTime: "09:00", endTime: "12:30" },
      { weekday: 6, startTime: "14:00", endTime: "15:00" },
    ];
    expect(gridToBlocks(blocksToGrid(blocks))).toEqual(blocks);
  });

  it("merges adjacent painted cells and rounds partial cells outward", () => {
    const grid = blocksToGrid([
      { weekday: 3, startTime: "08:15", endTime: "09:00" },
      { weekday: 3, startTime: "09:00", endTime: "10:10" },
    ]);
    expect(gridToBlocks(grid)).toEqual([{ weekday: 3, startTime: "08:00", endTime: "10:30" }]);
  });

  it("a block painted to midnight ends at 23:59", () => {
    const grid = blocksToGrid([]);
    grid[6][47] = true;
    expect(gridToBlocks(grid)).toEqual([{ weekday: 7, startTime: "23:30", endTime: "23:59" }]);
    expect(gridToBlocks(blocksToGrid(gridToBlocks(grid)))).toEqual(gridToBlocks(grid));
  });
});
