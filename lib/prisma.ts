import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { swmPrisma?: PrismaClient };

function serverlessDatabaseUrl() {
  const bundled = path.join(process.cwd(), "prisma", "dev.db");
  const target = "/tmp/swm-dev.db";
  if (fs.existsSync(bundled) && !fs.existsSync(target)) fs.copyFileSync(bundled, target);
  return fs.existsSync(target) ? `file:${target}` : "file:./prisma/dev.db";
}

const serverless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const prisma =
  globalForPrisma.swmPrisma ??
  new PrismaClient(serverless ? { datasources: { db: { url: serverlessDatabaseUrl() } } } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.swmPrisma = prisma;
