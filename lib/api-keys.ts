import { createHash, randomBytes } from "crypto";
import { prisma } from "./prisma";
import { ApiError } from "./errors";

const PREFIX = "swm_";
const LAST_USED_THROTTLE_MS = 60_000;

export function hashApiKey(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function generateApiKeySecret() {
  return `${PREFIX}${randomBytes(24).toString("base64url")}`;
}

export async function createApiKey(name: string, createdById: string) {
  const trimmed = name.trim().slice(0, 80);
  if (trimmed.length < 2) throw new ApiError(400, "FIELDS_REQUIRED");
  const raw = generateApiKeySecret();
  const row = await prisma.apiKey.create({
    data: {
      name: trimmed,
      keyPrefix: raw.slice(0, 12),
      keyHash: hashApiKey(raw),
      createdById,
    },
  });
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    createdAt: row.createdAt.toISOString(),
    token: raw,
  };
}

export async function listApiKeys() {
  const rows = await prisma.apiKey.findMany({
    where: { revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
  }));
}

export async function revokeApiKey(id: string) {
  const row = await prisma.apiKey.findUnique({ where: { id } });
  if (!row || row.revokedAt) throw new ApiError(404, "NOT_FOUND");
  await prisma.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });
  return { ok: true };
}

export function readApiKeyHeader(request: Request) {
  const header = request.headers.get("authorization") || request.headers.get("x-api-key") || "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return header.trim();
}

export async function requireApiKey(request: Request) {
  const raw = readApiKeyHeader(request);
  if (!raw.startsWith(PREFIX) || raw.length < 20) throw new ApiError(401, "UNAUTHORIZED");
  const row = await prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(raw) } });
  if (!row || row.revokedAt) throw new ApiError(401, "UNAUTHORIZED");
  const lastUsed = row.lastUsedAt?.getTime() ?? 0;
  if (!lastUsed || Date.now() - lastUsed > LAST_USED_THROTTLE_MS) {
    await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  return row;
}
