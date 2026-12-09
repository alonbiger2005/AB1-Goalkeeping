/**
 * Weekly-hours grid helpers: a week is 7 days × 48 half-hour cells (00:00–24:00).
 * Used by the drag-to-paint calendar in Admin → Availability.
 */
export const CELL_MINUTES = 30;
export const CELLS_PER_DAY = (24 * 60) / CELL_MINUTES;

export type WeeklyBlock = { weekday: number; startTime: string; endTime: string };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
/** "HH:MM"; 1440 → "24:00" is not valid for storage, so the last cell ends at 23:59. */
export const cellTime = (cell: number) => {
  const mins = Math.min(cell * CELL_MINUTES, 24 * 60 - 1);
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
};

/** grid[weekday-1][cell] = available. Partial cells round outward. */
export function blocksToGrid(blocks: WeeklyBlock[]): boolean[][] {
  const grid = Array.from({ length: 7 }, () => Array<boolean>(CELLS_PER_DAY).fill(false));
  for (const b of blocks) {
    if (b.weekday < 1 || b.weekday > 7) continue;
    const from = Math.floor(toMin(b.startTime) / CELL_MINUTES);
    const to = Math.min(CELLS_PER_DAY, Math.ceil(toMin(b.endTime) / CELL_MINUTES));
    for (let c = from; c < to; c++) grid[b.weekday - 1][c] = true;
  }
  return grid;
}

/** Merge painted cells into time blocks, one per contiguous run. */
export function gridToBlocks(grid: boolean[][]): WeeklyBlock[] {
  const out: WeeklyBlock[] = [];
  grid.forEach((cells, d) => {
    let start = -1;
    for (let c = 0; c <= CELLS_PER_DAY; c++) {
      const on = c < CELLS_PER_DAY && cells[c];
      if (on && start < 0) start = c;
      if (!on && start >= 0) {
        out.push({ weekday: d + 1, startTime: cellTime(start), endTime: cellTime(c) });
        start = -1;
      }
    }
  });
  return out;
}

/** "4:00 PM" style label for a cell boundary. */
export function cellLabel(cell: number): string {
  const mins = cell * CELL_MINUTES;
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${ampm}` : `${h12} ${ampm}`;
}
