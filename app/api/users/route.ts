import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, toPublic } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { passwordIssue } from "@/lib/password-policy";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { ROLES } from "@/lib/types";

const schema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]{3,32}$/)
      .optional(),
    password: z.string().max(72),
    role: z.enum(["operator", "hospital_management", "company", "admin"]),
    shiftAssignment: z.number().int().min(1).max(3).nullable(),
    station: z.string().trim().max(80).nullable(),
    hospitalName: z.string().trim().max(120).nullable(),
    active: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === "operator" && value.shiftAssignment !== 1 && value.shiftAssignment !== 2 && value.shiftAssignment !== 3) {
      ctx.addIssue({ code: "custom", path: ["shiftAssignment"], message: "SHIFT_REQUIRED" });
    }
    if (value.role === "hospital_management" && (!value.hospitalName || value.hospitalName.length < 2)) {
      ctx.addIssue({ code: "custom", path: ["hospitalName"], message: "HOSPITAL_REQUIRED" });
    }
    const issue = passwordIssue(value.password);
    if (issue) ctx.addIssue({ code: "custom", path: ["password"], message: issue });
  });

export async function GET() {
  try {
    const actor = await requireUser(["admin", "company"]);
    const users = await prisma.user.findMany({
      where: actor.role === "admin" ? undefined : { role: { not: "admin" } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ users: users.map(toPublic) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(["admin", "company"]);
    const body = schema.parse(await request.json());
    if (actor.role !== "admin" && body.role === "admin") throw new ApiError(403, "FORBIDDEN");
    if (!ROLES.includes(body.role)) throw new ApiError(400, "VALIDATION");
    const username = body.username ?? body.email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 32);
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new ApiError(400, "VALIDATION");
    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email.toLowerCase(),
        username,
        passwordHash: await hashPassword(body.password),
        role: body.role,
        active: body.active ?? true,
        shiftAssignment: body.role === "operator" ? body.shiftAssignment : null,
        station: body.station?.trim() ? body.station.trim() : null,
        hospitalName: body.role === "hospital_management" ? body.hospitalName : null,
      },
    });
    return NextResponse.json({ user: toPublic(user) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = String(error.meta?.target ?? "");
      return NextResponse.json({ error: target.includes("username") ? "USERNAME_TAKEN" : "EMAIL_TAKEN" }, { status: 409 });
    }
    if (error instanceof z.ZodError) {
      const custom = error.issues.find((issue) =>
        ["SHIFT_REQUIRED", "HOSPITAL_REQUIRED", "PASSWORD_REQUIRED", "PASSWORD_LONG"].includes(issue.message),
      );
      if (custom) return NextResponse.json({ error: custom.message }, { status: 400 });
    }
    return jsonError(error);
  }
}
