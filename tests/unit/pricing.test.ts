import { describe, expect, it } from "vitest";
import { DEFAULT_PROGRAMS, formatUSD, programForPlayerCount, quote, PricingError } from "@/lib/pricing";

const programs = DEFAULT_PROGRAMS.map((p, i) => ({ ...p, id: String(i), active: true }));

describe("pricing", () => {
  it.each([
    [1, 7000],
    [2, 11000],
    [3, 16500],
    [4, 20000],
    [5, 25000],
  ])("%i player(s) cost %i cents in total", (players, total) => {
    const program = programForPlayerCount(programs, players)!;
    expect(quote(program, players).totalCents).toBe(total);
  });

  it("rejects counts outside the program range", () => {
    expect(() => quote(programs[0], 2)).toThrow(PricingError);
    expect(() => quote(programs[2], 6)).toThrow(PricingError);
    expect(programForPlayerCount(programs, 6)).toBeUndefined();
  });

  it("formats whole dollars without cents", () => {
    expect(formatUSD(7000)).toBe("$70");
    expect(formatUSD(5550)).toBe("$55.50");
  });
});
