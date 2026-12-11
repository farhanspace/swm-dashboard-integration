import { prisma } from "./prisma";
import { ApiError } from "./errors";

const WINDOW_MS = 15 * 60 * 1000;

export async function assertLoginAllowed(checks: { bucket: string; limit: number }[]) {
  const since = new Date(Date.now() - WINDOW_MS);
  const counts = await Promise.all(
    checks.map((check) => prisma.loginAttempt.count({ where: { bucket: check.bucket, createdAt: { gte: since } } })),
  );
  if (counts.some((count, index) => count >= checks[index].limit)) throw new ApiError(429, "TOO_MANY_ATTEMPTS");
}

export async function recordLoginFailure(buckets: string[]) {
  const since = new Date(Date.now() - WINDOW_MS);
  await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: since } } });
  await prisma.loginAttempt.createMany({ data: buckets.map((bucket) => ({ bucket })) });
}

export async function clearLoginFailures(buckets: string[]) {
  await prisma.loginAttempt.deleteMany({ where: { bucket: { in: buckets } } });
}
