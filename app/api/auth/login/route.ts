import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { COOKIE, signSession } from "@/lib/token";
import { toPublic } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user) throw new ApiError(401, "INVALID_LOGIN");
    if (!user.active) throw new ApiError(403, "ACCOUNT_INACTIVE");
    const match = await verifyPassword(body.password, user.passwordHash);
    if (!match) throw new ApiError(401, "INVALID_LOGIN");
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
