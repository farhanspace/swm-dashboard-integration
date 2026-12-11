import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { readUpload, removeUpload, writeUpload } from "@/lib/uploads";
import { stampSignature } from "@/lib/contract-pdf";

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
    if (!contract.sourcePdf) throw new ApiError(404, "PDF_REQUIRED");
    const source = await readUpload(contract.sourcePdf);
    if (!source) throw new ApiError(404, "PDF_REQUIRED");
    const bytes = readPng(body.png);
    const stamped = await stampSignature(source, bytes, user.name, new Date().toISOString().slice(0, 10));
    const stored = `sign-${Date.now()}-${randomBytes(4).toString("hex")}.png`;
    const signedName = `signed-${Date.now()}-${randomBytes(4).toString("hex")}.pdf`;
    await writeUpload(stored, bytes, user.id);
    await writeUpload(signedName, Buffer.from(stamped), user.id);
    if (contract.signatureFile) await removeUpload(contract.signatureFile);
    if (contract.signedPdf) await removeUpload(contract.signedPdf);
    const row = await prisma.supplyContract.update({
      where: { id: contract.id },
      data: { signatureFile: stored, signedPdf: signedName, signedAt: new Date(), signedById: user.id },
      include: { hospital: true },
    });
    return NextResponse.json({
      signedAt: row.signedAt?.toISOString() ?? null,
      signatureUrl: `/api/files/${stored}`,
      signedPdfUrl: `/api/files/${signedName}`,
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
    if (contract.signatureFile) await removeUpload(contract.signatureFile);
    if (contract.signedPdf) await removeUpload(contract.signedPdf);
    await prisma.supplyContract.update({
      where: { id: contract.id },
      data: { signatureFile: null, signedPdf: null, signedAt: null, signedById: null },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
