-- AlterTable
ALTER TABLE "SalarySlip"
  ADD COLUMN "includeBpjsHealth" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SalarySlip"
  ADD COLUMN "includeBpjsLabor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SalarySlip"
  ADD COLUMN "includeTax" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SalarySlip"
  ADD COLUMN "bpjsHealthContribution" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SalarySlip"
  ADD COLUMN "bpjsLaborContribution" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SalarySlip"
  ADD COLUMN "pph21Withholding" INTEGER NOT NULL DEFAULT 0;
