import { randomBytes } from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { writableUploadDir } from "@/lib/uploads";

export const runtime = "nodejs";

const MAX = 8 * 1024 * 1024;

function sniff(buffer: Buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ".jpg";
  if (buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return ".png";
  if (buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return ".webp";
  return null;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") throw new ApiError(400, "VALIDATION");
    if (file.size <= 0 || file.size > MAX) throw new ApiError(400, "FILE_SIZE");
    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = sniff(bytes);
    if (!ext) throw new ApiError(400, "FILE_TYPE");
    const stored = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
    const dir = writableUploadDir();
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, stored), bytes);
    return NextResponse.json({
      url: `/api/files/${stored}`,
      fileName: stored,
      originalName: file.name.slice(0, 180),
      uploadedAt: new Date().toISOString(),
      uploadedBy: user.name,
    });
  } catch (error) {
    return jsonError(error);
  }
}
