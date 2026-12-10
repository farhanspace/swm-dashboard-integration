import { randomBytes } from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const schema = z.object({
  png: z.string().min(32).max(2_000_000),
});

function readPng(dataUrl: string) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) throw new ApiError(400, "FILE_TYPE");
  const bytes = Buffer.from(match[1], "base64");
  const png =
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  if (!png || bytes.length < 400 || bytes.length > 1_500_000) throw new ApiError(400, "FILE_TYPE");
  return bytes;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["hospital_management"]);
    const body = schema.parse(await request.json());
    const contract = await prisma.supplyContract.findUnique({ where: { hospitalId: user.id } });
    if (!contract) throw new ApiError(404, "NO_CONTRACT");
    const bytes = readPng(body.png);
    const dir = path.join(process.cwd(), "storage", "uploads");
    await fs.mkdir(dir, { recursive: true });
    const stored = `sign-${Date.now()}-${randomBytes(4).toString("hex")}.png`;
    await fs.writeFile(path.join(dir, stored), bytes);
    if (contract.signatureFile) {
      await fs.unlink(path.join(dir, contract.signatureFile)).catch(() => undefined);
    }
    const row = await prisma.supplyContract.update({
      where: { id: contract.id },
      data: { signatureFile: stored, signedAt: new Date(), signedById: user.id },
      include: { hospital: true },
    });
    return NextResponse.json({
      signedAt: row.signedAt?.toISOString() ?? null,
      signatureUrl: `/api/files/${stored}`,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE() {
  try {
    const user = await requireUser(["hospital_management"]);
    const contract = await prisma.supplyContract.findUnique({ where: { hospitalId: user.id } });
    if (!contract) throw new ApiError(404, "NO_CONTRACT");
    if (contract.signatureFile) {
      await fs.unlink(path.join(process.cwd(), "storage", "uploads", contract.signatureFile)).catch(() => undefined);
    }
    await prisma.supplyContract.update({
      where: { id: contract.id },
      data: { signatureFile: null, signedAt: null, signedById: null },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
