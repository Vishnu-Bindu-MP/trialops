import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSessionValue } from "@/lib/session";

// Central login guard (Next.js 16 "proxy", formerly "middleware").
// Runs before EVERY page and download. No valid signed session cookie -> back to /login.
// Pages still do their own full check too (active user, session version, role):
// two layers = defence in depth.

// Pages anyone may open without logging in
const PUBLIC_PATHS = ["/login"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublic = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );
  if (isPublic) return NextResponse.next();

  // Checks the signature and expiry (a tampered or old cookie fails here)
  const session = readSessionValue(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  return NextResponse.redirect(loginUrl);
}

// Skip Next.js internal files and images (they are not pages)
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};