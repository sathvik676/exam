import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken, TOKEN_COOKIE } from "./lib/jwt";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;
  const isApi = pathname.startsWith("/api/");

  if (pathname === "/") {
    const target = !session
      ? "/login"
      : session.role === "FACULTY"
        ? "/faculty/dashboard"
        : "/dashboard";
    return NextResponse.redirect(new URL(target, req.url));
  }

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const needsFaculty =
    pathname.startsWith("/faculty") || pathname.startsWith("/api/faculty");
  const needsStudent =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/exam") ||
    pathname.startsWith("/results") ||
    pathname.startsWith("/api/student") ||
    pathname.startsWith("/api/exams");

  if (needsFaculty && session.role !== "FACULTY") {
    return isApi
      ? NextResponse.json({ error: "Faculty access required." }, { status: 403 })
      : NextResponse.redirect(new URL("/dashboard", req.url));
  }

  if (needsStudent && session.role !== "STUDENT") {
    return isApi
      ? NextResponse.json({ error: "Student access required." }, { status: 403 })
      : NextResponse.redirect(new URL("/faculty/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/exam/:path*",
    "/results/:path*",
    "/faculty/:path*",
    "/api/student/:path*",
    "/api/exams/:path*",
    "/api/faculty/:path*",
    "/api/auth/me",
    "/api/auth/logout",
    "/api/auth/change-password",
  ],
};
