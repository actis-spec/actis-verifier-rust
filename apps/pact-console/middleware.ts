import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAuthorized } from "./lib/auth";

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Allow unauthenticated
  if (path === "/" || path === "/login") {
    return NextResponse.next();
  }

  // Require auth for /bundles, /share, /api/* (except /api/login)
  const needsAuth =
    path.startsWith("/bundles") ||
    path.startsWith("/share") ||
    (path.startsWith("/api") && path !== "/api/login");

  if (!needsAuth) {
    return NextResponse.next();
  }

  if (!isAuthorized(request)) {
    if (path.startsWith("/api")) {
      return NextResponse.json(
        { error: "UNAUTHORIZED", message: "Missing or invalid org_token cookie" },
        { status: 401 }
      );
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("from", path);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/bundles/:path*", "/share/:path*", "/api/:path*", "/login", "/"],
};
