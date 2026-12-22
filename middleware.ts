import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE, readSession } from "./lib/token";
import { checkGate } from "./lib/gate";

const PUBLIC = new Set(["/login", "/blocked", "/api/auth/login", "/api/auth/logout", "/api/auth/clear", "/api/health", "/icon", "/icon.svg", "/favicon.ico"]);
const GATE_EXEMPT_EXACT = new Set(["/blocked", "/api/health", "/api/auth/login", "/api/auth/logout", "/api/auth/clear"]);
const STATIC_ASSET = /\.(?:svg|png|jpe?g|gif|webp|ico|css|js|map|txt|woff2?)$/i;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function gateExempt(pathname: string) {
  if (pathname.startsWith("/_next")) return true;
  if (pathname.startsWith("/icon") || pathname.startsWith("/favicon")) return true;
  if (GATE_EXEMPT_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/api/v1/")) return true;
  return STATIC_ASSET.test(pathname);
}

function csrfRejected(request: NextRequest) {
  if (!UNSAFE_METHODS.has(request.method)) return false;
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api") || pathname.startsWith("/api/v1/")) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site && site.toLowerCase() === "cross-site") return true;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) return true;
    } catch {
      return true;
    }
  }
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!gateExempt(pathname)) {
    const gate = await checkGate();
    if (gate.blocked) {
      if (pathname.startsWith("/api")) {
        return NextResponse.json({ error: "blocked" }, { status: 403, headers: { "Cache-Control": "no-store" } });
      }
      const status = request.method === "GET" || request.method === "HEAD" ? 307 : 303;
      const response = NextResponse.redirect(new URL("/blocked", request.url), status);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
  }

  if (csrfRejected(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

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
