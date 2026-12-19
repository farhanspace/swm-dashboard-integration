import { NextResponse } from "next/server";
import { reportSheet } from "@/lib/report-sheets";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { parseDateRange } from "@/lib/date-range";
import { workbookBuffer } from "@/lib/excel";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const url = new URL(request.url);
    const { from, to } = parseDateRange(url.searchParams.get("from"), url.searchParams.get("to"));
    const lang = url.searchParams.get("lang") === "en" ? "en" : "id";
    const sheet = await reportSheet("operations", from, to, lang);
    const bytes = await workbookBuffer(sheet.name, sheet.headers, sheet.rows);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan-pengisian-${from}-${to}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
