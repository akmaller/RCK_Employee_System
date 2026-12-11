// Additive SQLite migration for existing aaPanel databases, without replaying historical migrations.
require("dotenv").config({ quiet: true });
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
async function main() {
  if (
    process.env.DATABASE_PROVIDER &&
    process.env.DATABASE_PROVIDER !== "sqlite"
  )
    throw new Error("This migration supports SQLite only");
  await prisma.$transaction(async (tx) => {
    const columns = await tx.$queryRawUnsafe('PRAGMA table_info("User")');
    if (!columns.length)
      throw new Error("User table missing; initialize the database first");
    const additions = {
      email: "TEXT",
      authVersion: "INTEGER NOT NULL DEFAULT 0",
      twoFactorEnabled: "BOOLEAN NOT NULL DEFAULT false",
      twoFactorSecret: "TEXT",
      twoFactorPendingSecret: "TEXT",
      twoFactorPendingExpiresAt: "DATETIME",
      twoFactorLastCounter: "INTEGER NOT NULL DEFAULT -1",
      twoFactorRecoveryHashes: "TEXT",
    };
    for (const [name, type] of Object.entries(additions)) {
      if (!columns.some((c) => c.name === name))
        await tx.$executeRawUnsafe(
          `ALTER TABLE "User" ADD COLUMN "${name}" ${type}`,
        );
    }
    await tx.$executeRawUnsafe(
      'CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")',
    );
    const settings = await tx.$queryRawUnsafe(
      'PRAGMA table_info("AppSetting")',
    );
    for (const name of [
      "employmentCertificateSignerName",
      "employmentCertificateSignerPosition",
    ]) {
      if (!settings.some((c) => c.name === name))
        await tx.$executeRawUnsafe(
          `ALTER TABLE "AppSetting" ADD COLUMN "${name}" TEXT`,
        );
    }
  });
  console.log("User security migration applied (existing records preserved).");
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
