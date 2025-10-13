-- AlterTable
ALTER TABLE "Employee" ADD COLUMN "photoUrl" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AppSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'singleton',
    "applicationName" TEXT,
    "applicationDescription" TEXT,
    "logoUrl" TEXT,
    "iconUrl" TEXT,
    "footerText" TEXT,
    "salarySlipSignature" TEXT,
    "employeeCardBackgroundUrl" TEXT,
    "employeeCardBackgroundBackUrl" TEXT,
    "employeeCardOrientation" TEXT NOT NULL DEFAULT 'LANDSCAPE',
    "employeeCardVisibleFields" JSONB,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_AppSetting" ("applicationDescription", "applicationName", "createdAt", "employeeCardBackgroundBackUrl", "employeeCardBackgroundUrl", "employeeCardOrientation", "employeeCardVisibleFields", "footerText", "iconUrl", "id", "logoUrl", "salarySlipSignature", "updatedAt") SELECT "applicationDescription", "applicationName", "createdAt", "employeeCardBackgroundBackUrl", "employeeCardBackgroundUrl", coalesce("employeeCardOrientation", 'LANDSCAPE') AS "employeeCardOrientation", "employeeCardVisibleFields", "footerText", "iconUrl", "id", "logoUrl", "salarySlipSignature", "updatedAt" FROM "AppSetting";
DROP TABLE "AppSetting";
ALTER TABLE "new_AppSetting" RENAME TO "AppSetting";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
