import { NextResponse, type NextRequest } from "next/server";
import { STAFF_COOKIE_NAME, verifyStaffToken } from "@/lib/auth/staff-auth";

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};

const BOOTH_ALLOWED_API_PATHS = new Set([
  "/api/admin/auth/me",
  "/api/admin/auth/logout",
  "/api/admin/verify/sessions",
  "/api/admin/verify/lookup",
  "/api/admin/verify/redeem",
]);

function isBoothAllowedPage(pathname: string): boolean {
  return pathname === "/admin/verify" || pathname.startsWith("/admin/verify/");
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Always allow staff login/logout endpoints
  if (pathname === "/api/admin/auth/login" || pathname === "/api/admin/auth/logout") {
    return NextResponse.next();
  }

  const token = request.cookies.get(STAFF_COOKIE_NAME)?.value;
  const session = await verifyStaffToken(token);

  // If already signed in, redirect /admin/login straight to their workspace
  if (pathname === "/admin/login") {
    if (session) {
      const target = session.role === "admin" ? "/admin" : "/admin/verify";
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  // Unauthenticated access
  if (!session) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Staff login required",
          },
        },
        { status: 401 }
      );
    }

    const loginUrl = new URL("/admin/login", request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath && nextPath !== "/admin") {
      loginUrl.searchParams.set("next", nextPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Restricted 'booth' role boundaries
  if (session.role === "booth") {
    if (pathname.startsWith("/api/admin")) {
      if (BOOTH_ALLOWED_API_PATHS.has(pathname)) {
        return NextResponse.next();
      }
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Admin privileges required",
          },
        },
        { status: 403 }
      );
    }

    if (isBoothAllowedPage(pathname)) {
      return NextResponse.next();
    }

    return NextResponse.redirect(new URL("/admin/verify", request.url));
  }

  // Full 'admin' role
  return NextResponse.next();
}
