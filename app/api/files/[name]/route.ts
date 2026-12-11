import path from "path";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { canReadFile } from "@/lib/file-access";
import { readUpload } from "@/lib/uploads";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  try {
    const user = await requireUser();
    const { name } = await context.params;
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    const ext = path.extname(name).toLowerCase();
    const type = TYPES[ext];
    if (!type) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (!(await canReadFile(user, name))) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const bytes = await readUpload(name);
    if (!bytes) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const headers: Record<string, string> = {
      "Content-Type": type,
      "Content-Disposition": `inline; filename="${name}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    };
    if (ext !== ".pdf") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    return new NextResponse(new Uint8Array(bytes), { headers });
  } catch (error) {
    if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    return jsonError(error);
  }
}
