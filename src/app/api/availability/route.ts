import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BookingError, getPublicAvailability } from "@/lib/bookings/service";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const q = z.object({
  locationId: z.string().uuid(),
  programId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.coerce.number().int().min(1).max(31).default(14),
});

/** Public: returns ONLY open slots (start/end/local labels) — never calendar event details. */
export async function GET(req: NextRequest) {
  const parsed = q.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  if (!(await rateLimit(`avail:${ip}`, 240, 3600))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  try {
    const result = await getPublicAvailability(parsed.data.locationId, parsed.data.from, parsed.data.days, parsed.data.programId);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[availability]", e);
    return NextResponse.json({ error: "Availability is temporarily unavailable." }, { status: 500 });
  }
}
