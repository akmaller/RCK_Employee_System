-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "applicationName" TEXT,
    "applicationDescription" TEXT,
    "logoUrl" TEXT,
    "iconUrl" TEXT,
    "footerText" TEXT,
    "salarySlipSignature" TEXT,
    "employeeCardBackgroundUrl" TEXT,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("id")
);

CREATE TRIGGER set_timestamp_AppSetting
AFTER UPDATE ON "AppSetting"
BEGIN
  UPDATE "AppSetting" SET "updatedAt" = CURRENT_TIMESTAMP WHERE rowid = NEW.rowid;
END;
