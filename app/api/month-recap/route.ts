import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { contractMonth } from "@/lib/contract-month";
import { todayJakarta } from "@/lib/dates";
import { buildMonthRecapPdf } from "@/lib/month-recap";
import { removeUpload, writeUpload } from "@/lib/uploads";

export const runtime = "nodejs";

const schema = z.object({
  month: contractMonth,
  action: z.enum(["generate", "send"]),
});

function dto(row: { recapPdf: string | null; recapSentAt: Date | null } | null, role: string) {
  const sent = Boolean(row?.recapSentAt && row.recapPdf);
  const visible = role === "hospital_management" ? sent : Boolean(row?.recapPdf);
  return {
    recapUrl: visible && row?.recapPdf ? `/api/files/${row.recapPdf}` : null,
    recapSentAt: row?.recapSentAt?.toISOString() ?? null,
    canSend: role !== "hospital_management" && Boolean(row?.recapPdf) && !sent,
  };
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(["hospital_management", "company", "admin"]);
    const month = contractMonth.parse(new URL(request.url).searchParams.get("month") ?? todayJakarta().slice(0, 7));
    const row = await prisma.monthValidation.findUnique({ where: { month } });
    return NextResponse.json({ month, ...dto(row, user.role) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const body = schema.parse(await request.json());
    const existing = await prisma.monthValidation.findUnique({ where: { month: body.month } });
    if (body.action === "send") {
      if (!existing?.recapPdf) throw new ApiError(404, "PDF_REQUIRED");
      const row = await prisma.monthValidation.update({
        where: { month: body.month },
        data: { recapSentAt: existing.recapSentAt ?? new Date() },
      });
      return NextResponse.json({ month: body.month, ...dto(row, user.role) });
    }
    const bytes = await buildMonthRecapPdf(body.month);
    const name = `recap-${body.month}-${Date.now()}-${randomBytes(4).toString("hex")}.pdf`;
    await writeUpload(name, bytes, user.id);
    const row = await prisma.monthValidation.upsert({
      where: { month: body.month },
      create: { month: body.month, recapPdf: name, recapSentAt: null },
      update: { recapPdf: name, recapSentAt: null },
    });
    if (existing?.recapPdf && existing.recapPdf !== name) await removeUpload(existing.recapPdf);
    return NextResponse.json({ month: body.month, ...dto(row, user.role) });
  } catch (error) {
    return jsonError(error);
  }
}
