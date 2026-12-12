import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE, readSession } from "./lib/token";

const PUBLIC = new Set(["/login", "/api/auth/login", "/api/auth/logout", "/api/auth/clear", "/api/health", "/icon", "/icon.svg", "/favicon.ico"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next")) return NextResponse.next();
  if (PUBLIC.has(pathname)) return NextResponse.next();
  // External monitoring clients authenticate with an API key inside the route.
  if (pathname.startsWith("/api/v1/")) return NextResponse.next();

  const token = request.cookies.get(COOKIE)?.value;
  if (!token) {
    if (pathname.startsWith("/api")) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const claims = await readSession(token);
    if (!claims) throw new Error("bad session");
  } catch {
    const response = pathname.startsWith("/api")
      ? NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", request.url));
    response.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    return response;
  }

  const headers = new Headers(request.headers);
  headers.set("x-swm-path", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
