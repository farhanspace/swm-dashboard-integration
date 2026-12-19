import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";
import { DEMO_ACCOUNTS, DEMO_API_KEY, DEMO_PASSWORD } from "../lib/demo";
import { hashPassword } from "../lib/password";

function defaultMonitorBaseUrl() {
  const fromEnv = (process.env.MONITOR_SWM_URL || process.env.URL || process.env.DEPLOY_PRIME_URL || "").replace(/\/+$/, "");
  return fromEnv || "https://swm-fill-log.swm-fill-log.workers.dev";
}

async function main() {
  if (process.env.NEXT_PUBLIC_DEMO_LOGIN === "false") {
    console.log("Demo login is off. Skipping trial accounts.");
    return;
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    let companyId: string | null = null;
    for (const account of DEMO_ACCOUNTS) {
      const user = await prisma.user.upsert({
        where: { email: account.email },
        update: {
          name: account.name,
          username: account.username,
          role: account.role,
          active: true,
          shiftAssignment: account.shift ?? null,
          hospitalName: account.role === "hospital_management" ? "RSUD Harapan Sentosa" : null,
          station: account.role === "operator" || account.role === "company" ? "Manifold O2 · Jalur 2" : null,
          passwordHash,
        },
        create: {
          email: account.email,
          name: account.name,
          username: account.username,
          role: account.role,
          active: true,
          shiftAssignment: account.shift ?? null,
          hospitalName: account.role === "hospital_management" ? "RSUD Harapan Sentosa" : null,
          station: account.role === "operator" || account.role === "company" ? "Manifold O2 · Jalur 2" : null,
          passwordHash,
        },
      });
      if (account.role === "company") companyId = user.id;
    }
    console.log(`Ensured ${DEMO_ACCOUNTS.length} trial accounts.`);

    if (companyId) {
      const keyHash = createHash("sha256").update(DEMO_API_KEY).digest("hex");
      await prisma.apiKey.upsert({
        where: { keyHash },
        update: { name: "Trial monitoring", revokedAt: null, createdById: companyId },
        create: {
          name: "Trial monitoring",
          keyPrefix: DEMO_API_KEY.slice(0, 12),
          keyHash,
          createdById: companyId,
        },
      });
      console.log("Ensured trial monitoring API key.");
    }

    const baseUrl = defaultMonitorBaseUrl();
    const existingClient = await prisma.monitoredClient.findFirst({ where: { name: "SWM" } });
    if (!existingClient) {
      await prisma.monitoredClient.create({
        data: {
          name: "SWM",
          baseUrl,
          apiKey: DEMO_API_KEY,
          active: true,
        },
      });
      console.log(`Ensured monitored client SWM → ${baseUrl}`);
    } else {
      await prisma.monitoredClient.update({
        where: { id: existingClient.id },
        data: { apiKey: DEMO_API_KEY, active: true },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
