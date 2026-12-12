import { NextRequest, NextResponse } from "next/server";

const DASHBOARD_PREFIXES = ["/admin", "/dealership", "/customer", "/operator"] as const;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const matchedPrefix = DASHBOARD_PREFIXES.find(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!matchedPrefix) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get("fp_access_token")?.value;
  const refreshToken = request.cookies.get("fp_refresh_token")?.value;
  const role = request.cookies.get("fp_role")?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const expectedRole = matchedPrefix.slice(1);
  if (role && role !== expectedRole) {
    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/dealership/:path*",
    "/customer/:path*",
    "/operator/:path*",
  ],
};
