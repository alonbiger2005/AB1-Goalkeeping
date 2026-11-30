import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdmin } from "@/lib/auth/session";
import { buildAuthUrl, googleConfigured } from "@/lib/google/calendar";
import { randomToken } from "@/lib/crypto";
import { siteUrl } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Admin-only: begin Google OAuth (CSRF-protected with a state cookie). */
export async function GET() {
  const admin = await getAdmin();
  if (!admin) return NextResponse.redirect(`${siteUrl()}/admin/login`);
  if (!googleConfigured()) return NextResponse.redirect(`${siteUrl()}/admin/calendar?error=not_configured`);
  const state = randomToken(24);
  (await cookies()).set("ab1_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google/oauth",
    maxAge: 600,
  });
  return NextResponse.redirect(buildAuthUrl(state, admin.email));
}
