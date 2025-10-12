import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import { generateCode } from "../utils/codeGenerator";

const router = Router();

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
  notes: z.string().optional(),
  components: z.array(slipComponentSchema).optional(),
});

router.use(authenticate());

const parseComponents = (value: string | null): unknown => {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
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

  const data = parsed.data;
  const netSalary =
    data.baseSalary +
    data.allowances +
    data.overtimePay +
    data.bonuses -
    data.deductions;

  const created = await prisma.salarySlip.create({
    data: {
      slipNumber: generateCode("SLP"),
      employeeId: data.employeeId,
      periodStart: new Date(data.periodStart),
      periodEnd: new Date(data.periodEnd),
      baseSalary: data.baseSalary,
      allowances: data.allowances,
      overtimePay: data.overtimePay,
      bonuses: data.bonuses,
      deductions: data.deductions,
      netSalary,
      additionalInfo: data.components ? JSON.stringify(data.components) : null,
      notes: data.notes,
    },
    include: {
      employee: {
        select: { id: true, fullName: true },
      },
    },
  });

  return res.status(201).json(created);
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const slip = await prisma.salarySlip.findUnique({
    where: { id },
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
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
