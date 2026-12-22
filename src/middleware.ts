import { NextResponse, type NextRequest } from "next/server";

// First line of defense only: bounce visitors without a session cookie away from protected
// areas. Real authorization (role and ownership checks) happens on the server in every admin
// layout, page, server action and route handler.
export function middleware(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get("suc_session")?.value);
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
