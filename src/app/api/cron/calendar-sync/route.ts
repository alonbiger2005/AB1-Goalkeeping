import { NextResponse, type NextRequest } from "next/server";
import { CalendarUnavailableError, calendarStatus, ensureWatch, reconcileCalendar } from "@/lib/google/calendar";
import { safeEqual } from "@/lib/crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Periodic fallback: renews the push channel before it expires and reconciles
 * bookings against Google Calendar. Protected by CRON_SECRET (Vercel Cron
 * sends `Authorization: Bearer <CRON_SECRET>`).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const status = await calendarStatus();
  if (!status.connected && status.status !== "error") return NextResponse.json({ skipped: status.status });
  try {
    const watch = await ensureWatch().catch((e) => `watch failed: ${e instanceof Error ? e.message : e}`);
    const report = await reconcileCalendar();
    return NextResponse.json({ watch, report });
  } catch (e) {
    const reason = e instanceof CalendarUnavailableError ? e.reason : "error";
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), reason }, { status: 502 });
  }
}
