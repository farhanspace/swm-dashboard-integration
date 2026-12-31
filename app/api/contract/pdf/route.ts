import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { contractKey, contractMonth } from "@/lib/contract-month";
import { compressPdf } from "@/lib/compress-pdf";
import { removeUpload, writeUpload } from "@/lib/uploads";

export const runtime = "nodejs";

function isPdf(bytes: Uint8Array) {
  return bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const form = await request.formData();
    const hospitalId = String(form.get("hospitalId") ?? "");
    const month = contractMonth.parse(form.get("month"));
    const title = String(form.get("title") ?? "").trim();
    const file = form.get("file");
    if (!hospitalId || title.length < 1 || title.length > 160) throw new ApiError(400, "VALIDATION");
    const hospital = await prisma.user.findUnique({ where: { id: hospitalId } });
    if (!hospital || hospital.role !== "hospital_management") throw new ApiError(404, "NOT_FOUND");
    const where = contractKey(hospitalId, month);
    const existing = await prisma.supplyContract.findUnique({ where });
    const upload = file && typeof file !== "string" && "arrayBuffer" in file ? file : null;
    if (!upload && !existing?.sourcePdf) throw new ApiError(400, "PDF_REQUIRED");
    let sourcePdf = existing?.sourcePdf ?? null;
    let clearSign = false;
    if (upload) {
      const bytes = Buffer.from(await upload.arrayBuffer());
      if (!isPdf(bytes)) throw new ApiError(400, "PDF_TYPE");
      if (bytes.length > 8_000_000) throw new ApiError(400, "PDF_SIZE");
      const stored = await compressPdf(bytes);
      sourcePdf = `contract-${Date.now()}-${randomBytes(4).toString("hex")}.pdf`;
      await writeUpload(sourcePdf, stored, user.id);
      clearSign = true;
    }
    const row = await prisma.supplyContract.upsert({
      where,
      create: {
        hospitalId,
        month,
        title,
        body: "Kontrak dikirim sebagai PDF.",
        sourcePdf,
      },
      update: {
        title,
        ...(clearSign ? { sourcePdf, signatureFile: null, signedPdf: null, signedAt: null, signedById: null } : {}),
      },
    });
    if (sourcePdf) {
      const others = await prisma.user.findMany({
        where: { role: "hospital_management", active: true, id: { not: hospitalId } },
      });
      for (const other of others) {
        const otherKey = contractKey(other.id, month);
        const otherRow = await prisma.supplyContract.findUnique({ where: otherKey });
        await prisma.supplyContract.upsert({
          where: otherKey,
          create: {
            hospitalId: other.id,
            month,
            title,
            body: "Kontrak dikirim sebagai PDF.",
            sourcePdf,
          },
          update: {
            title,
            sourcePdf,
            ...(clearSign || otherRow?.sourcePdf !== sourcePdf
              ? { signatureFile: null, signedPdf: null, signedAt: null, signedById: null }
              : {}),
          },
        });
        if (otherRow?.signatureFile && (clearSign || otherRow.sourcePdf !== sourcePdf)) await removeUpload(otherRow.signatureFile);
        if (otherRow?.signedPdf && (clearSign || otherRow.sourcePdf !== sourcePdf)) await removeUpload(otherRow.signedPdf);
        if (otherRow?.sourcePdf && otherRow.sourcePdf !== sourcePdf) {
          const stillUsed = await prisma.supplyContract.count({ where: { sourcePdf: otherRow.sourcePdf } });
          if (stillUsed === 0) await removeUpload(otherRow.sourcePdf);
        }
      }
    }
    if (clearSign && existing?.sourcePdf) {
      const stillUsed = await prisma.supplyContract.count({ where: { sourcePdf: existing.sourcePdf } });
      if (stillUsed === 0) await removeUpload(existing.sourcePdf);
    }
    if (clearSign && existing?.signatureFile) await removeUpload(existing.signatureFile);
    if (clearSign && existing?.signedPdf) await removeUpload(existing.signedPdf);
    return NextResponse.json({
      hospitalId: row.hospitalId,
      month: row.month,
      title: row.title,
      sourceUrl: row.sourcePdf ? `/api/files/${row.sourcePdf}` : null,
      signedPdfUrl: row.signedPdf ? `/api/files/${row.signedPdf}` : null,
      signedAt: row.signedAt?.toISOString() ?? null,
    });
  } catch (error) {
    return jsonError(error);
  }
}
