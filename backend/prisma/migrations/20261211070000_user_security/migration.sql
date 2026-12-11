ALTER TABLE "User" ADD COLUMN "email" TEXT;
ALTER TABLE "User" ADD COLUMN "authVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "twoFactorSecret" TEXT;
ALTER TABLE "User" ADD COLUMN "twoFactorPendingSecret" TEXT;
ALTER TABLE "User" ADD COLUMN "twoFactorPendingExpiresAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "twoFactorLastCounter" INTEGER NOT NULL DEFAULT -1;
ALTER TABLE "User" ADD COLUMN "twoFactorRecoveryHashes" TEXT;
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
