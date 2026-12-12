import fs from "fs";
import os from "os";
import path from "path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { swmPrisma?: PrismaClient };

function sqliteUrl(filePath: string) {
  return `file:${filePath.replaceAll("\\", "/")}`;
}

function walkForDb(dir: string, depth: number): string | null {
  if (depth > 6) return null;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name === "dev.db") return path.join(dir, entry.name);
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const found = walkForDb(path.join(dir, entry.name), depth + 1);
    if (found) return found;
  }
  return null;
}

function findBundledDb() {
  const roots = [process.cwd(), process.env.LAMBDA_TASK_ROOT, "/var/task"].filter((root): root is string => Boolean(root));
  for (const root of roots) {
    for (const relative of ["prisma/dev.db", "dev.db"]) {
      const candidate = path.join(root, relative);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  for (const root of roots) {
    const found = walkForDb(root, 0);
    if (found) return found;
  }
  return null;
}

function productionDatabaseUrl() {
  const bundled = findBundledDb();
  if (!bundled) return null;
  const target = path.join(os.tmpdir(), "swm-dev.db");
  try {
    if (!fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(bundled).size) {
      fs.copyFileSync(bundled, target);
    }
    return sqliteUrl(target);
  } catch {
    return sqliteUrl(bundled);
  }
}

function resolveDatabaseUrl() {
  if (process.env.NODE_ENV !== "production") return process.env.DATABASE_URL ?? undefined;
  return productionDatabaseUrl() ?? process.env.DATABASE_URL ?? undefined;
}

const databaseUrl = resolveDatabaseUrl();

export const prisma =
  globalForPrisma.swmPrisma ??
  new PrismaClient(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.swmPrisma = prisma;
