import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type D1Binding = ConstructorParameters<typeof PrismaD1>[0];

const globalForPrisma = globalThis as unknown as { swmPrisma?: PrismaClient };
const d1Clients = new WeakMap<object, PrismaClient>();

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
      try {
        if (fs.existsSync(candidate)) return candidate;
      } catch {
        return null;
      }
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
  return sqliteUrl(bundled);
}

function resolveDatabaseUrl() {
  if (process.env.NODE_ENV !== "production") return process.env.DATABASE_URL ?? undefined;
  return productionDatabaseUrl() ?? process.env.DATABASE_URL ?? undefined;
}

function localClient() {
  if (globalForPrisma.swmPrisma) return globalForPrisma.swmPrisma;
  const databaseUrl = resolveDatabaseUrl();
  const client = new PrismaClient(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined);
  globalForPrisma.swmPrisma = client;
  return client;
}

function cloudflareD1(): { db: D1Binding; scope: object } | null {
  try {
    const context = getCloudflareContext();
    const db = (context.env as { DB?: D1Binding }).DB;
    if (!db) return null;
    return { db, scope: context.ctx ?? context };
  } catch {
    return null;
  }
}

function currentClient() {
  // Local `next dev` uses the SQLite dev database. Cloudflare D1 is used by
  // the deployed Worker (production builds run with NODE_ENV=production).
  if (process.env.NODE_ENV !== "production") return localClient();
  const binding = cloudflareD1();
  if (!binding) return localClient();
  const cached = d1Clients.get(binding.scope);
  if (cached) return cached;
  const client = new PrismaClient({ adapter: new PrismaD1(binding.db) });
  d1Clients.set(binding.scope, client);
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = currentClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
