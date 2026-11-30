import { NextResponse, after, type NextRequest } from "next/server";
import { reconcileCalendar, verifyWebhook } from "@/lib/google/calendar";

export const dynamic = "force-dynamic";

/**
 * Google Calendar push notifications (events.watch). The notification only
 * says "something changed"; we then reconcile linked bookings and FLAG any
 * conflicts for the founder to review.
 */
export async function POST(req: NextRequest) {
  const ok = await verifyWebhook(req.headers.get("x-goog-channel-id"), req.headers.get("x-goog-channel-token"));
  if (!ok) return new NextResponse(null, { status: 401 });
  const state = req.headers.get("x-goog-resource-state");
  if (state !== "sync") {
    after(async () => {
      try {
        await reconcileCalendar();
      } catch (e) {
        console.error("[calendar webhook] reconcile failed", e);
      }
    });
  }
  return new NextResponse(null, { status: 200 });
}
