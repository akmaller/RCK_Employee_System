import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import { generateCode } from "../utils/codeGenerator";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import { Prisma } from "@prisma/client";

const router = Router();
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

const slipComponentSchema = z.object({
  label: z.string().min(1),
  amount: z.number(),
  type: z.enum(["ALLOWANCE", "BONUS", "DEDUCTION", "OVERTIME", "OTHER"]).default("OTHER"),
});

const salarySlipSchema = z.object({
  employeeId: z.string(),
  periodStart: z.string(),
  periodEnd: z.string(),
  baseSalary: z.number().nonnegative(),
  allowances: z.number().nonnegative().default(0),
  overtimePay: z.number().nonnegative().default(0),
  bonuses: z.number().nonnegative().default(0),
  deductions: z.number().nonnegative().default(0),
  includeBpjsHealth: z.boolean().optional().default(false),
  includeBpjsLabor: z.boolean().optional().default(false),
  includeTax: z.boolean().optional().default(true),
  notes: z.string().optional(),
  components: z.array(slipComponentSchema).optional(),
});

const autoGenerateSalarySlipsSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Month harus menggunakan format YYYY-MM"),
  employeeIds: z.array(z.string()).optional(),
  overwriteExisting: z.boolean().optional().default(false),
});

const componentArraySchema = z.array(slipComponentSchema);

const BPJS_HEALTH_CAP = 12_000_000;
const BPJS_HEALTH_RATE = 0.01;
const BPJS_JKK_RATE = 0.0089; // Jaminan Kecelakaan Kerja (JKK) employee contribution
const BPJS_JKM_RATE = 0.003; // Jaminan Kematian (JKM) employee contribution
const JOB_EXPENSE_RATE = 0.05;
const JOB_EXPENSE_MAX = 500_000;
const PTKP_SINGLE = 54_000_000;

const calculateProgressiveTax = (pkp: number): number => {
  if (pkp <= 0) return 0;
  const brackets = [
    { limit: 60_000_000, rate: 0.05 },
    { limit: 250_000_000, rate: 0.15 },
    { limit: 500_000_000, rate: 0.25 },
    { limit: 5_000_000_000, rate: 0.3 },
  ];

  let remaining = pkp;
  let tax = 0;

  brackets.forEach(({ limit, rate }) => {
    if (remaining <= 0) return;
    const taxable = Math.min(remaining, limit);
    tax += taxable * rate;
    remaining -= taxable;
  });

  if (remaining > 0) {
    tax += remaining * 0.35;
  }

  return tax;
};

const summarizeComponents = (components: Array<z.infer<typeof slipComponentSchema>>) => {
  return components.reduce(
    (acc, component) => {
      if (component.type === "DEDUCTION") {
        acc.deductions += component.amount;
      } else {
        acc.additions += component.amount;
      }
      return acc;
    },
    { additions: 0, deductions: 0 },
  );
};

const toDateOnly = (value: Date): string =>
  value.toISOString().split("T")[0];

type SalarySlipInput = z.infer<typeof salarySlipSchema>;
type SlipComponent = z.infer<typeof slipComponentSchema>;

interface SalarySlipTemplate {
  deductions: number;
  includeBpjsHealth: boolean;
  includeBpjsLabor: boolean;
  includeTax: boolean;
  components: SlipComponent[];
}

const buildSalarySlipCreateData = (
  input: SalarySlipInput,
  options?: { slipNumber?: string },
) => {
  const allowances = input.allowances ?? 0;
  const overtimePay = input.overtimePay ?? 0;
  const bonuses = input.bonuses ?? 0;
  const manualDeductions = input.deductions ?? 0;
  const includeBpjsHealth = input.includeBpjsHealth ?? false;
  const includeBpjsLabor = input.includeBpjsLabor ?? false;
  const includeTax = input.includeTax ?? true;
  const components = input.components ?? [];
  const notes = typeof input.notes === "string" ? input.notes : null;

  const { additions, deductions: componentDeductions } =
    summarizeComponents(components);

  const grossIncome =
    input.baseSalary + allowances + overtimePay + bonuses + additions;

  const bpjsHealthContribution = includeBpjsHealth
    ? Math.round(Math.min(input.baseSalary, BPJS_HEALTH_CAP) * BPJS_HEALTH_RATE)
    : 0;

  const bpjsLaborContribution = includeBpjsLabor
    ? Math.round(input.baseSalary * (BPJS_JKK_RATE + BPJS_JKM_RATE))
    : 0;

  const jobExpense = Math.min(grossIncome * JOB_EXPENSE_RATE, JOB_EXPENSE_MAX);
  const monthlyTaxableIncome = Math.max(0, grossIncome - jobExpense);
  const annualTaxableIncome = monthlyTaxableIncome * 12;
  const pkp = Math.max(0, annualTaxableIncome - PTKP_SINGLE);
  const pphAnnual = includeTax ? calculateProgressiveTax(pkp) : 0;
  const pph21Withholding = includeTax ? Math.round(pphAnnual / 12) : 0;

  const totalDeductions =
    manualDeductions +
    componentDeductions +
    bpjsHealthContribution +
    bpjsLaborContribution +
    pph21Withholding;

  const netSalary = Math.max(0, Math.round(grossIncome - totalDeductions));

  const additionalInfo =
    components.length > 0 ? JSON.stringify(components) : null;

  return {
    data: {
      slipNumber: options?.slipNumber ?? generateCode("SLP"),
      employeeId: input.employeeId,
      periodStart: new Date(input.periodStart),
      periodEnd: new Date(input.periodEnd),
      baseSalary: input.baseSalary,
      allowances,
      overtimePay,
      bonuses,
      deductions: manualDeductions,
      netSalary,
      additionalInfo,
      notes,
      includeBpjsHealth,
      includeBpjsLabor,
      includeTax,
      bpjsHealthContribution,
      bpjsLaborContribution,
      pph21Withholding,
    },
  };
};

const parseNumberField = (
  value: string | undefined,
  field: string,
  defaultValue = 0,
) => {
  if (value === undefined || value === "") {
    return defaultValue;
  }
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Kolom ${field} harus berupa angka`);
  }
  return parsed;
};

const parseBooleanField = (
  value: string | undefined,
  field: string,
  fallback: boolean,
) => {
  if (value === undefined || value === "") return fallback;
  const normalized = value.toString().trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) return true;
  if (["false", "0", "no", "n"].includes(normalized)) return false;
  throw new Error(`Kolom ${field} harus bernilai true atau false`);
};

const parseDateField = (value: string | undefined, field: string) => {
  if (!value) {
    throw new Error(`Kolom ${field} wajib diisi`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Kolom ${field} tidak valid, gunakan format YYYY-MM-DD`);
  }
  return date.toISOString();
};

const resolveMonthRange = (month: string) => {
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthNum = Number(monthStr);

  if (
    Number.isNaN(year) ||
    Number.isNaN(monthNum) ||
    monthNum < 1 ||
    monthNum > 12
  ) {
    throw new Error("Month harus menggunakan format YYYY-MM yang valid");
  }

  return {
    start: new Date(year, monthNum - 1, 1),
    end: new Date(year, monthNum, 0, 23, 59, 59, 999),
  };
};

router.use(authenticate());

const parseComponents = (value: string | null): SlipComponent[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    const validated = componentArraySchema.safeParse(parsed);
    if (!validated.success) {
      return [];
    }
    return validated.data;
  } catch {
    return [];
  }
};

const buildSlipTemplate = (
  slip?: {
    deductions: number;
    includeBpjsHealth: boolean;
    includeBpjsLabor: boolean;
    includeTax: boolean;
    additionalInfo: string | null;
  } | null,
): SalarySlipTemplate => {
  if (!slip) {
    return {
      deductions: 0,
      includeBpjsHealth: false,
      includeBpjsLabor: false,
      includeTax: true,
      components: [],
    };
  }

  return {
    deductions: slip.deductions,
    includeBpjsHealth: slip.includeBpjsHealth,
    includeBpjsLabor: slip.includeBpjsLabor,
    includeTax: slip.includeTax,
    components: parseComponents(slip.additionalInfo).filter(
      (component) => component.type === "DEDUCTION",
    ),
  };
};

router.get("/", async (req, res) => {
  const { employeeId, month } = req.query as { employeeId?: string; month?: string };

  const where: Record<string, unknown> = {};
  if (employeeId) {
    where.employeeId = employeeId;
  }

  if (month) {
    const [yearStr, monthStr] = month.split("-");
    if (yearStr && monthStr) {
      const year = Number(yearStr);
      const monthNum = Number(monthStr);
      if (!Number.isNaN(year) && !Number.isNaN(monthNum)) {
        const start = new Date(year, monthNum - 1, 1);
        const end = new Date(year, monthNum, 0, 23, 59, 59, 999);
        where.periodStart = { gte: start };
        where.periodEnd = { lte: end };
      }
    }
  }

  const slips = await prisma.salarySlip.findMany({
    where,
    orderBy: { periodStart: "desc" },
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
          nationalId: true,
          position: {
            select: { title: true },
          },
        },
      },
    },
  });

  return res.json(
    slips.map((slip: (typeof slips)[number]) => ({
      ...slip,
      additionalInfo: parseComponents(slip.additionalInfo),
    })),
  );
});

router.post("/", async (req, res) => {
  const parsed = salarySlipSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }
  const { data: createData } = buildSalarySlipCreateData(parsed.data);
  const created = await prisma.salarySlip.create({
    data: createData,
    include: {
      employee: {
        select: { id: true, fullName: true },
      },
    },
  });

  return res.status(201).json(created);
});

router.post("/generate", async (req, res) => {
  const parsed = autoGenerateSalarySlipsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  let periodStart: Date;
  let periodEnd: Date;
  try {
    const range = resolveMonthRange(parsed.data.month);
    periodStart = range.start;
    periodEnd = range.end;
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }

  const employees = await prisma.employee.findMany({
    where: parsed.data.employeeIds?.length
      ? { id: { in: parsed.data.employeeIds } }
      : {},
    select: {
      id: true,
      fullName: true,
    },
    orderBy: { fullName: "asc" },
  });

  if (employees.length === 0) {
    return res.json({
      month: parsed.data.month,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      totalEmployees: 0,
      generated: 0,
      overwritten: 0,
      skippedExisting: 0,
      skippedNoContract: 0,
      details: [],
    });
  }

  const employeeIds = employees.map((employee) => employee.id);

  const activeContracts = await prisma.contract.findMany({
    where: {
      employeeId: { in: employeeIds },
      salary: { gt: 0 },
      startDate: { lte: periodEnd },
      endDate: { gte: periodStart },
    },
    select: {
      id: true,
      employeeId: true,
      salary: true,
      startDate: true,
      endDate: true,
    },
    orderBy: [
      { employeeId: "asc" },
      { startDate: "desc" },
      { createdAt: "desc" },
    ],
  });

  const latestContractByEmployee = new Map<string, (typeof activeContracts)[number]>();
  activeContracts.forEach((contract) => {
    if (!latestContractByEmployee.has(contract.employeeId)) {
      latestContractByEmployee.set(contract.employeeId, contract);
    }
  });

  const existingSlips = await prisma.salarySlip.findMany({
    where: {
      employeeId: { in: employeeIds },
      AND: [
        { periodStart: { lte: periodEnd } },
        { periodEnd: { gte: periodStart } },
      ],
    },
    select: {
      id: true,
      employeeId: true,
      slipNumber: true,
      createdAt: true,
    },
    orderBy: [
      { employeeId: "asc" },
      { createdAt: "desc" },
    ],
  });

  const existingSlipsByEmployee = existingSlips.reduce<
    Map<string, (typeof existingSlips)[number][]>
  >((acc, slip) => {
    const slips = acc.get(slip.employeeId) ?? [];
    slips.push(slip);
    acc.set(slip.employeeId, slips);
    return acc;
  }, new Map());

  const previousSlips = await prisma.salarySlip.findMany({
    where: {
      employeeId: { in: employeeIds },
      periodEnd: { lt: periodStart },
    },
    select: {
      employeeId: true,
      deductions: true,
      includeBpjsHealth: true,
      includeBpjsLabor: true,
      includeTax: true,
      additionalInfo: true,
    },
    orderBy: [
      { employeeId: "asc" },
      { periodEnd: "desc" },
      { createdAt: "desc" },
    ],
  });

  const latestTemplateByEmployee = new Map<
    string,
    (typeof previousSlips)[number]
  >();
  previousSlips.forEach((slip) => {
    if (!latestTemplateByEmployee.has(slip.employeeId)) {
      latestTemplateByEmployee.set(slip.employeeId, slip);
    }
  });

  const details: Array<{
    employeeId: string;
    employeeName: string;
    status: "generated" | "overwritten" | "skipped";
    reason?: string;
    slipId?: string;
    slipNumber?: string;
  }> = [];

  let generated = 0;
  let overwritten = 0;
  let skippedExisting = 0;
  let skippedNoContract = 0;

  for (const employee of employees) {
    const employeeExistingSlips = existingSlipsByEmployee.get(employee.id) ?? [];
    const [latestExistingSlip, ...duplicateSlips] = employeeExistingSlips;

    if (latestExistingSlip && !parsed.data.overwriteExisting) {
      skippedExisting += 1;
      details.push({
        employeeId: employee.id,
        employeeName: employee.fullName,
        status: "skipped",
        reason: `Slip bulan ${parsed.data.month} sudah ada`,
        slipId: latestExistingSlip.id,
        slipNumber: latestExistingSlip.slipNumber,
      });
      continue;
    }

    const contract = latestContractByEmployee.get(employee.id);
    if (!contract) {
      skippedNoContract += 1;
      details.push({
        employeeId: employee.id,
        employeeName: employee.fullName,
        status: "skipped",
        reason: "Tidak ada kontrak aktif dengan gaji valid pada bulan ini",
      });
      continue;
    }

    const template = buildSlipTemplate(
      latestTemplateByEmployee.get(employee.id),
    );
    const { data: createData } = buildSalarySlipCreateData({
      employeeId: employee.id,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      baseSalary: contract.salary,
      allowances: 0,
      overtimePay: 0,
      bonuses: 0,
      deductions: template.deductions,
      includeBpjsHealth: template.includeBpjsHealth,
      includeBpjsLabor: template.includeBpjsLabor,
      includeTax: template.includeTax,
      components: template.components,
    });

    if (latestExistingSlip && parsed.data.overwriteExisting) {
      const overwrittenSlip = await prisma.$transaction(async (tx) => {
        if (duplicateSlips.length > 0) {
          await tx.salarySlip.deleteMany({
            where: { id: { in: duplicateSlips.map((slip) => slip.id) } },
          });
        }

        return tx.salarySlip.update({
          where: { id: latestExistingSlip.id },
          data: {
            ...createData,
            slipNumber: latestExistingSlip.slipNumber,
          },
        });
      });

      overwritten += 1;
      details.push({
        employeeId: employee.id,
        employeeName: employee.fullName,
        status: "overwritten",
        reason:
          duplicateSlips.length > 0
            ? `Overwrite slip yang ada dan membersihkan ${duplicateSlips.length} duplikat`
            : "Overwrite slip yang ada",
        slipId: overwrittenSlip.id,
        slipNumber: overwrittenSlip.slipNumber,
      });
      continue;
    }

    const created = await prisma.salarySlip.create({
      data: createData,
    });

    generated += 1;
    details.push({
      employeeId: employee.id,
      employeeName: employee.fullName,
      status: "generated",
      slipId: created.id,
      slipNumber: created.slipNumber,
    });
  }

  return res.json({
    month: parsed.data.month,
    periodStart: periodStart.toISOString(),
    periodEnd: periodEnd.toISOString(),
    totalEmployees: employees.length,
    generated,
    overwritten,
    skippedExisting,
    skippedNoContract,
    details,
  });
});

router.get("/export", async (req, res) => {
  const { month } = req.query as { month?: string };
  const where: Prisma.SalarySlipWhereInput = {};

  if (month) {
    const [yearStr, monthStr] = month.split("-");
    if (yearStr && monthStr) {
      const year = Number(yearStr);
      const monthNum = Number(monthStr);
      if (!Number.isNaN(year) && !Number.isNaN(monthNum)) {
        const start = new Date(year, monthNum - 1, 1);
        const end = new Date(year, monthNum, 0, 23, 59, 59, 999);
        where.periodStart = { gte: start };
        where.periodEnd = { lte: end };
      }
    }
  }

  const slips = await prisma.salarySlip.findMany({
    where,
    orderBy: { periodStart: "asc" },
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
          nationalId: true,
        },
      },
    },
  });

  const rows = slips.map((slip) => ({
    slipNumber: slip.slipNumber,
    employeeId: slip.employeeId,
    employeeNationalId: slip.employee?.nationalId ?? "",
    employeeFullName: slip.employee?.fullName ?? "",
    periodStart: toDateOnly(slip.periodStart),
    periodEnd: toDateOnly(slip.periodEnd),
    baseSalary: slip.baseSalary,
    allowances: slip.allowances,
    overtimePay: slip.overtimePay,
    bonuses: slip.bonuses,
    deductions: slip.deductions,
    includeBpjsHealth: slip.includeBpjsHealth,
    includeBpjsLabor: slip.includeBpjsLabor,
    includeTax: slip.includeTax,
    components: slip.additionalInfo ?? "[]",
    notes: slip.notes ?? "",
    bpjsHealthContribution: slip.bpjsHealthContribution,
    bpjsLaborContribution: slip.bpjsLaborContribution,
    pph21Withholding: slip.pph21Withholding,
    netSalary: slip.netSalary,
  }));

  const parser = new Json2CsvParser({
    fields: [
      "slipNumber",
      "employeeId",
      "employeeNationalId",
      "employeeFullName",
      "periodStart",
      "periodEnd",
      "baseSalary",
      "allowances",
      "overtimePay",
      "bonuses",
      "deductions",
      "includeBpjsHealth",
      "includeBpjsLabor",
      "includeTax",
      "components",
      "notes",
      "bpjsHealthContribution",
      "bpjsLaborContribution",
      "pph21Withholding",
      "netSalary",
    ],
    withBOM: true,
  });

  const csv = parser.parse(rows);
  const filenameSegment =
    month?.replace(/[^0-9-]/g, "") ?? new Date().toISOString().slice(0, 10);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="salary-slips-${filenameSegment}.csv"`,
  );

  return res.send(csv);
});

router.post(
  "/import",
  csvUpload.single("file"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        message: "File CSV tidak ditemukan. Gunakan form-data field bernama `file`.",
      });
    }

    let records: Record<string, string>[];
    try {
      records = parse(req.file.buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
      }) as Record<string, string>[];
    } catch (error) {
      return res.status(400).json({
        message: "Format CSV tidak valid",
        detail: (error as Error).message,
      });
    }

    const summary = {
      total: records.length,
      imported: 0,
      failed: 0,
      errors: [] as Array<{ row: number; error: string }>,
    };

    for (let index = 0; index < records.length; index += 1) {
      const row = records[index];
      const rowNumber = index + 2;

      try {
        const slipNumber = row.slipNumber?.trim() || undefined;
        const employeeIdRaw = row.employeeId?.trim();
        const employeeNikRaw = row.employeeNationalId?.trim();

        if (!employeeIdRaw && !employeeNikRaw) {
          throw new Error(
            "Kolom employeeId atau employeeNationalId wajib diisi.",
          );
        }

        let employee = null;
        if (employeeIdRaw) {
          employee = await prisma.employee.findUnique({
            where: { id: employeeIdRaw },
          });
        }

        if (!employee && employeeNikRaw) {
          employee = await prisma.employee.findUnique({
            where: { nationalId: employeeNikRaw },
          });
        }

        if (!employee) {
          throw new Error(
            "Pegawai tidak ditemukan berdasarkan employeeId atau employeeNationalId.",
          );
        }

        const componentsRaw = row.components?.trim();
        let components: Array<z.infer<typeof slipComponentSchema>> | undefined;

        if (componentsRaw) {
          try {
            const parsedComponents = JSON.parse(componentsRaw);
            const parsed = componentArraySchema.safeParse(parsedComponents);
            if (!parsed.success) {
              const detail = parsed.error.issues
                .map((issue) => issue.message)
                .join("; ");
              throw new Error(detail);
            }
            components = parsed.data;
          } catch (error) {
            throw new Error(
              `Kolom components harus berupa JSON array valid. Detail: ${(error as Error).message}`,
            );
          }
        }

        const periodStartIso = parseDateField(row.periodStart, "periodStart");
        const periodEndIso = parseDateField(row.periodEnd, "periodEnd");

        if (new Date(periodEndIso).getTime() < new Date(periodStartIso).getTime()) {
          throw new Error("Kolom periodEnd harus setelah periodStart.");
        }

        const payloadBase: SalarySlipInput = {
          employeeId: employee.id,
          periodStart: periodStartIso,
          periodEnd: periodEndIso,
          baseSalary: parseNumberField(row.baseSalary, "baseSalary"),
          allowances: parseNumberField(row.allowances, "allowances"),
          overtimePay: parseNumberField(row.overtimePay, "overtimePay"),
          bonuses: parseNumberField(row.bonuses, "bonuses"),
          deductions: parseNumberField(row.deductions, "deductions"),
          includeBpjsHealth: parseBooleanField(
            row.includeBpjsHealth,
            "includeBpjsHealth",
            false,
          ),
          includeBpjsLabor: parseBooleanField(
            row.includeBpjsLabor,
            "includeBpjsLabor",
            false,
          ),
          includeTax: parseBooleanField(
            row.includeTax,
            "includeTax",
            true,
          ),
          notes: row.notes?.trim() ? row.notes.trim() : undefined,
          components: components ?? undefined,
        };

        const parsedPayload = salarySlipSchema.safeParse(payloadBase);
        if (!parsedPayload.success) {
          const message = parsedPayload.error.issues
            .map((issue) => `${issue.path.join(".") || "field"}: ${issue.message}`)
            .join("; ");
          throw new Error(message);
        }

        if (slipNumber) {
          const existing = await prisma.salarySlip.findUnique({
            where: { slipNumber },
          });
          if (existing) {
            throw new Error(`Slip number ${slipNumber} sudah digunakan.`);
          }
        }

        const { data: createData } = buildSalarySlipCreateData(
          parsedPayload.data,
          { slipNumber },
        );

        await prisma.salarySlip.create({ data: createData });
        summary.imported += 1;
      } catch (error) {
        summary.failed += 1;

        let message = (error as Error).message;
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2002") {
            message = "Data slip gaji duplikat (slipNumber sudah terdaftar).";
          }
        }

        summary.errors.push({ row: rowNumber, error: message });
      }
    }

    return res
      .status(summary.failed > 0 ? 207 : 200)
      .json(summary);
  },
);

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const slip = await prisma.salarySlip.findUnique({
    where: { id },
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
          nationalId: true,
          position: { select: { title: true } },
        },
      },
    },
  });

  if (!slip) {
    return res.status(404).json({ message: "Slip not found" });
  }

  return res.json({
    ...slip,
    additionalInfo: parseComponents(slip?.additionalInfo ?? null),
  });
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  await prisma.salarySlip.delete({ where: { id } });
  return res.status(204).send();
});

export const salarySlipsRouter = router;
