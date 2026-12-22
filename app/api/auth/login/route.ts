import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { COOKIE, signSession } from "@/lib/token";
import { toPublic } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from "@/lib/login-limit";

const schema = z.object({
  email: z.string().trim().max(200).optional().default(""),
  username: z.string().trim().max(120).optional().default(""),
  password: z.string().max(200).optional().default(""),
});

function clientAddress(request: Request) {
  const connectingIp = request.headers.get("cf-connecting-ip")?.trim();
  return (connectingIp || "unknown").slice(0, 64);
}

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const raw = (body.username || body.email).trim().toLowerCase();
    const buckets = [`ip:${clientAddress(request)}`, `name:${raw || "blank"}`];
    await assertLoginAllowed([
      { bucket: buckets[0], limit: 40 },
      { bucket: buckets[1], limit: 8 },
    ]);
    let email = raw.includes("@") ? raw : "";
    if (!email && raw) {
      const named = await prisma.user.findUnique({ where: { username: raw } });
      email = named?.email ?? "";
    }
    if (!email.includes("@")) {
      await recordLoginFailure(buckets);
      throw new ApiError(401, "INVALID_LOGIN");
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await recordLoginFailure(buckets);
      throw new ApiError(401, "INVALID_LOGIN");
    }
    if (!user.active) throw new ApiError(403, "ACCOUNT_INACTIVE");
    if (!body.password) {
      await recordLoginFailure(buckets);
      throw new ApiError(401, "INVALID_LOGIN");
    }
    const match = await verifyPassword(body.password, user.passwordHash);
    if (!match) {
      await recordLoginFailure(buckets);
      throw new ApiError(401, "INVALID_LOGIN");
    }
    await clearLoginFailures(buckets);
    const token = await signSession({ sub: user.id, role: user.role, sv: user.sessionVersion });
    const response = NextResponse.json({ user: toPublic(user) });
    response.cookies.set(COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 14,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
