/**
 * Pricing is stored per program (per-player rate + player limits) in the
 * database and editable in the admin dashboard. These helpers are pure so
 * they can run on both server and client and be unit tested.
 */
export type PricedProgram = {
  id: string;
  slug: string;
  name: string;
  pricePerPlayerCents: number;
  minPlayers: number;
  maxPlayers: number;
  active?: boolean;
};

export type PriceQuote = {
  programId: string;
  programName: string;
  playerCount: number;
  pricePerPlayerCents: number;
  totalCents: number;
};

export class PricingError extends Error {}

/** Find the active program whose player range contains `playerCount`. */
export function programForPlayerCount<T extends PricedProgram>(programs: T[], playerCount: number): T | undefined {
  return programs
    .filter((p) => p.active !== false)
    .find((p) => playerCount >= p.minPlayers && playerCount <= p.maxPlayers);
}

export function quote(program: PricedProgram, playerCount: number): PriceQuote {
  if (!Number.isInteger(playerCount) || playerCount < 1) throw new PricingError("Player count must be a whole number of at least 1.");
  if (playerCount < program.minPlayers || playerCount > program.maxPlayers) {
    throw new PricingError(
      `${program.name} is for ${playerRange(program)}. Please choose a different program for ${playerCount} player${playerCount === 1 ? "" : "s"}.`,
    );
  }
  return {
    programId: program.id,
    programName: program.name,
    playerCount,
    pricePerPlayerCents: program.pricePerPlayerCents,
    totalCents: program.pricePerPlayerCents * playerCount,
  };
}

/**
 * Quote one booking's spots in a session. Group programs are booked by the
 * spot: a family books 1..max goalkeepers and other families can join the same
 * session until it reaches the program's max (seat capacity is enforced by the
 * availability engine). An individual program holds exactly one goalkeeper.
 */
export function quoteSeats(program: PricedProgram, seats: number): PriceQuote {
  if (!Number.isInteger(seats) || seats < 1) throw new PricingError("Player count must be a whole number of at least 1.");
  if (seats > program.maxPlayers) {
    throw new PricingError(
      program.maxPlayers === 1
        ? `${program.name} is for 1 goalkeeper. Please choose a group program for ${seats} goalkeepers.`
        : `${program.name} is for up to ${program.maxPlayers} goalkeepers per session.`,
    );
  }
  return {
    programId: program.id,
    programName: program.name,
    playerCount: seats,
    pricePerPlayerCents: program.pricePerPlayerCents,
    totalCents: program.pricePerPlayerCents * seats,
  };
}

export function playerRange(p: Pick<PricedProgram, "minPlayers" | "maxPlayers">): string {
  if (p.minPlayers === p.maxPlayers) return `${p.minPlayers} goalkeeper${p.minPlayers === 1 ? "" : "s"}`;
  return `${p.minPlayers}–${p.maxPlayers} goalkeepers`;
}

export function formatUSD(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

/** Default rates supplied by the founder (seeded once; editable afterwards). */
export const DEFAULT_PROGRAMS = [
  {
    slug: "individual",
    name: "Individual Training",
    tagline: "One goalkeeper. Full attention.",
    description:
      "One-on-one sessions built entirely around a single goalkeeper — personalized attention, individual technical correction and a development plan matched to their level and goals.",
    focus: ["Personalized technical correction", "Position-specific decision making", "Individual development goals"],
    pricePerPlayerCents: 7000,
    minPlayers: 1,
    maxPlayers: 1,
    sortOrder: 1,
  },
  {
    slug: "small-group",
    name: "Small-Group Training",
    tagline: "Two to three goalkeepers.",
    description:
      "Small groups keep repetitions high while adding the competitive edge of training alongside other keepers — ideal for teammates or friends at a similar level.",
    focus: ["High repetition in pairs and trios", "Competitive shot-stopping games", "Communication between keepers"],
    pricePerPlayerCents: 5500,
    minPlayers: 2,
    maxPlayers: 3,
    sortOrder: 2,
  },
  {
    slug: "group",
    name: "Group Training",
    tagline: "Four to five goalkeepers.",
    description:
      "Group sessions combine structured technical work with game-realistic scenarios, giving goalkeepers more variety, competition and match-like decision making.",
    focus: ["Game-realistic scenarios", "Crosses and set-piece situations", "Distribution under pressure"],
    pricePerPlayerCents: 5000,
    minPlayers: 4,
    maxPlayers: 5,
    sortOrder: 3,
  },
] as const;
