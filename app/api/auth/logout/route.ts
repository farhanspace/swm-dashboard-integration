import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { COOKIE, readSession } from "@/lib/token";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE)?.value;
    if (token) {
      try {
        const claims = await readSession(token);
        if (claims?.sub) {
          await prisma.user.updateMany({
            where: { id: claims.sub, sessionVersion: claims.sv },
            data: { sessionVersion: { increment: 1 } },
          });
        }
      } catch {
        // Invalid or expired token: still clear the cookie below.
      }
    }
  } catch {
    // Never block logout on revocation errors.
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
