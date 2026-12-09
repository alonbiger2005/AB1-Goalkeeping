import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: redirect to the login page when the admin cookie is
 * missing. Real authorization happens server-side in requireAdmin().
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const open = pathname === "/admin/login" || pathname === "/admin/setup";
  if (pathname.startsWith("/admin") && !open && !request.cookies.has("ab1_admin")) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
