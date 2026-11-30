import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getAdmin } from "@/lib/auth/session";
import { completeOAuth } from "@/lib/google/calendar";
import { safeEqual } from "@/lib/crypto";
import { siteUrl } from "@/lib/request";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}/admin/calendar?${q}`);
  const admin = await getAdmin();
  if (!admin) return NextResponse.redirect(`${siteUrl()}/admin/login`);
  const jar = await cookies();
  const expected = jar.get("ab1_oauth_state")?.value;
  jar.delete({ name: "ab1_oauth_state", path: "/api/google/oauth" });
  const state = req.nextUrl.searchParams.get("state") ?? "";
  if (!expected || !safeEqual(expected, state)) return back("error=state_mismatch");
  const error = req.nextUrl.searchParams.get("error");
  if (error) return back(`error=${encodeURIComponent(error)}`);
  const code = req.nextUrl.searchParams.get("code");
  if (!code) return back("error=missing_code");
  try {
    await completeOAuth(code);
    return back("connected=1");
  } catch (e) {
    console.error("[google oauth]", e);
    return back(`error=${encodeURIComponent(e instanceof Error ? e.message.slice(0, 200) : "oauth_failed")}`);
  }
}
