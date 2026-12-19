import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { contractKey, contractMonth } from "@/lib/contract-month";
import { todayJakarta } from "@/lib/dates";
import { removeUpload } from "@/lib/uploads";

function toDto(row: {
  hospitalId: string;
  month: string;
  title: string;
  body: string;
  signatureFile: string | null;
  sourcePdf: string | null;
  signedPdf: string | null;
  signedAt: Date | null;
  hospital: { name: string; hospitalName: string | null };
}) {
  return {
    hospitalId: row.hospitalId,
    month: row.month,
    hospitalName: row.hospital.hospitalName || row.hospital.name,
    signerName: row.hospital.name,
    title: row.title,
    body: row.body,
    signedAt: row.signedAt?.toISOString() ?? null,
    signatureUrl: row.signatureFile ? `/api/files/${row.signatureFile}` : null,
    sourceUrl: row.sourcePdf ? `/api/files/${row.sourcePdf}` : null,
    signedPdfUrl: row.signedPdf ? `/api/files/${row.signedPdf}` : null,
  };
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(["hospital_management", "company", "admin"]);
    const month = contractMonth.parse(new URL(request.url).searchParams.get("month") ?? todayJakarta().slice(0, 7));
    if (user.role === "hospital_management") {
      const row = await prisma.supplyContract.findUnique({
        where: contractKey(user.id, month),
        include: { hospital: true },
      });
      return NextResponse.json({ month, contract: row ? toDto(row) : null });
    }
    const [hospitals, contracts] = await Promise.all([
      prisma.user.findMany({
        where: { role: "hospital_management", active: true },
        orderBy: { name: "asc" },
      }),
      prisma.supplyContract.findMany({ where: { month }, include: { hospital: true }, orderBy: { updatedAt: "desc" } }),
    ]);
    return NextResponse.json({
      month,
      hospitals: hospitals.map((row) => ({
        id: row.id,
        name: row.name,
        hospitalName: row.hospitalName || row.name,
      })),
      contracts: contracts.map(toDto),
    });
  } catch (error) {
    return jsonError(error);
  }
}

const writeSchema = z.object({
  hospitalId: z.string().min(1),
  month: contractMonth,
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(12000),
});

export async function PUT(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = writeSchema.parse(await request.json());
    const hospital = await prisma.user.findUnique({ where: { id: body.hospitalId } });
    if (!hospital || hospital.role !== "hospital_management") throw new ApiError(404, "NOT_FOUND");
    const where = contractKey(hospital.id, body.month);
    const existing = await prisma.supplyContract.findUnique({ where });
    const textChanged = !existing || existing.title !== body.title || existing.body !== body.body;
    const row = await prisma.supplyContract.upsert({
      where,
      create: body,
      update: {
        title: body.title,
        body: body.body,
        ...(textChanged ? { signatureFile: null, signedPdf: null, signedAt: null, signedById: null } : {}),
      },
      include: { hospital: true },
    });
    if (textChanged && existing?.signatureFile) await removeUpload(existing.signatureFile);
    if (textChanged && existing?.signedPdf) await removeUpload(existing.signedPdf);
    return NextResponse.json({ contract: toDto(row), clearedSignature: textChanged && Boolean(existing?.signatureFile) });
  } catch (error) {
    return jsonError(error);
  }
}
