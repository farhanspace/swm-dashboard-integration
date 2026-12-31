import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, toPublic } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { passwordIssue } from "@/lib/password-policy";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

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
    password: z.string().max(72).optional().or(z.literal("")),
    role: z.enum(["operator", "hospital_management", "company", "admin"]),
    shiftAssignment: z.number().int().min(1).max(3).nullable(),
    station: z.string().trim().max(80).nullable(),
    hospitalName: z.string().trim().max(120).nullable(),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.role === "operator" && value.shiftAssignment !== 1 && value.shiftAssignment !== 2 && value.shiftAssignment !== 3) {
      ctx.addIssue({ code: "custom", path: ["shiftAssignment"], message: "SHIFT_REQUIRED" });
    }
    if (value.role === "hospital_management" && (!value.hospitalName || value.hospitalName.length < 2)) {
      ctx.addIssue({ code: "custom", path: ["hospitalName"], message: "HOSPITAL_REQUIRED" });
    }
    if (value.password) {
      const issue = passwordIssue(value.password);
      if (issue) ctx.addIssue({ code: "custom", path: ["password"], message: issue });
    }
  });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser(["admin", "company"]);
    const { id } = await context.params;
    const body = schema.parse(await request.json());
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, "NOT_FOUND");

    if (actor.role !== "admin") {
      if (current.role === "admin") throw new ApiError(403, "FORBIDDEN");
      if (body.role === "admin") throw new ApiError(403, "FORBIDDEN");
      if (actor.id === current.id && (body.role !== current.role || body.active !== current.active)) {
        throw new ApiError(403, "FORBIDDEN");
      }
    }

    if (actor.id === current.id && !body.active) throw new ApiError(400, "SELF_DEACTIVATE");

    const losesAdmin = current.role === "admin" && current.active && (body.role !== "admin" || !body.active);
    if (losesAdmin) {
      const others = await prisma.user.count({
        where: { role: "admin", active: true, NOT: { id: current.id } },
      });
      if (others === 0) throw new ApiError(400, "LAST_ADMIN");
    }

    const username = body.username ?? current.username;
    const roleChanged = body.role !== current.role;
    const activeChanged = body.active !== current.active;
    const passwordChanged = Boolean(body.password);
    const user = await prisma.user.update({
      where: { id },
      data: {
        name: body.name,
        email: body.email.toLowerCase(),
        username,
        role: body.role,
        active: body.active,
        shiftAssignment: body.role === "operator" ? body.shiftAssignment : null,
        station: body.station?.trim() ? body.station.trim() : null,
        hospitalName: body.role === "hospital_management" ? body.hospitalName : null,
        passwordHash: body.password ? await hashPassword(body.password) : current.passwordHash,
        sessionVersion:
          roleChanged || activeChanged || passwordChanged ? current.sessionVersion + 1 : current.sessionVersion,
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

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser(["admin", "company"]);
    const { id } = await context.params;
    if (actor.id === id) throw new ApiError(400, "SELF_DELETE");
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, "NOT_FOUND");
    if (actor.role !== "admin" && current.role === "admin") throw new ApiError(403, "FORBIDDEN");
    if (current.role === "admin" && current.active) {
      const others = await prisma.user.count({ where: { role: "admin", active: true, NOT: { id } } });
      if (others === 0) throw new ApiError(400, "LAST_ADMIN");
    }
    const [attendance, batches, summaries, checks, events, fills, machines, contracts] = await Promise.all([
      prisma.attendance.count({ where: { userId: id } }),
      prisma.fillingBatch.count({ where: { operatorId: id } }),
      prisma.shiftSummary.count({ where: { operatorId: id } }),
      prisma.machineCheck.count({ where: { operatorId: id } }),
      prisma.verificationEvent.count({ where: { userId: id } }),
      prisma.fillReport.count({ where: { operatorId: id } }),
      prisma.machineReport.count({ where: { operatorId: id } }),
      prisma.supplyContract.count({ where: { hospitalId: id } }),
    ]);
    if (attendance + batches + summaries + checks + events + fills + machines + contracts > 0) throw new ApiError(409, "HAS_RECORDS");
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
