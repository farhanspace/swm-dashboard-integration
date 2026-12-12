import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";
import { passwordIssue } from "../lib/password-policy";

async function main() {
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.BOOTSTRAP_ADMIN_NAME ?? "Admin").trim() || "Admin";

  if (!password) {
    console.log("BOOTSTRAP_ADMIN_PASSWORD is not set. No admin was created.");
    return;
  }

  const issue = passwordIssue(password);
  if (issue || !email.includes("@")) {
    console.error("Set BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 10 characters with letters and numbers.");
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      const username = email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 32);
      await prisma.user.create({
        data: {
          email,
          name,
          username: username.length >= 3 ? username : "admin",
          passwordHash: await hashPassword(password),
          role: "admin",
          active: true,
        },
      });
      console.log(`Created bootstrap admin ${email}`);
    } else {
      console.log("Bootstrap admin already exists.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
