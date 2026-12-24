import { NextResponse, type NextRequest } from "next/server";
import { DEMO_SESSION_COOKIE } from "@/lib/demo/cookies";

// First line of defense only: bounce visitors without a session cookie away from protected
// areas. Real authorization (role and ownership checks) happens on the server in every admin
// layout, page, server action and route handler.
export function middleware(request: NextRequest) {
  const demo = process.env.NODE_ENV === "development" && process.env.SUC_LOCAL_DEMO === "1";
  const hasSession = Boolean(request.cookies.get(demo ? DEMO_SESSION_COOKIE : "suc_session")?.value);
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
