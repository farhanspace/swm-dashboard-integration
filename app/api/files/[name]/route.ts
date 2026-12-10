import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { findUpload } from "@/lib/uploads";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  try {
    await requireUser();
    const { name } = await context.params;
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    const ext = path.extname(name).toLowerCase();
    const type = TYPES[ext];
    if (!type) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const full = findUpload(name);
    if (!full) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const bytes = await fs.readFile(full);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `inline; filename="${name}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    return jsonError(error);
  }
}
