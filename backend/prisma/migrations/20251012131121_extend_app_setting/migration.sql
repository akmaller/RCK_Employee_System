-- AlterTable
ALTER TABLE "AppSetting" ADD COLUMN "employeeCardBackgroundBackUrl" TEXT;
ALTER TABLE "AppSetting" ADD COLUMN "employeeCardOrientation" TEXT DEFAULT 'LANDSCAPE';
ALTER TABLE "AppSetting" ADD COLUMN "employeeCardVisibleFields" TEXT;
