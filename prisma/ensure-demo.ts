import { PrismaClient } from "@prisma/client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../lib/demo";
import { hashPassword } from "../lib/password";

async function main() {
  if (process.env.NEXT_PUBLIC_DEMO_LOGIN === "false") {
    console.log("Demo login is off. Skipping trial accounts.");
    return;
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    for (const account of DEMO_ACCOUNTS) {
      await prisma.user.upsert({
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
    }
    console.log(`Ensured ${DEMO_ACCOUNTS.length} trial accounts.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
