import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";
import { generateCode } from "../utils/codeGenerator";

const router = Router();

const normalizeCurrencyCode = (value?: string | null) => {
  if (!value) return "IDR";

  const trimmed = value.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(trimmed)) {
    return trimmed;
  }

  const embeddedCode = trimmed.match(/[A-Z]{3}/)?.[0];
  return embeddedCode ?? trimmed;
};

const currencyCodeSchema = z.preprocess(
  (value) =>
    typeof value === "string" || value === undefined || value === null
      ? normalizeCurrencyCode(value ?? undefined)
      : value,
  z
    .string()
    .regex(/^[A-Z]{3}$/, "Currency harus berupa kode 3 huruf, misalnya IDR"),
);

const contractSchema = z.object({
  employeeId: z.string(),
  positionId: z.string(),
  salary: z.number().nonnegative(),
  currency: currencyCodeSchema,
  startDate: z.string(),
  endDate: z.string(),
  notes: z.string().optional(),
});

router.use(authenticate());

const syncEmployeePosition = async (employeeId: string) => {
  const latestContract = await prisma.contract.findFirst({
    where: { employeeId },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    select: { positionId: true },
  });

  await prisma.employee.update({
    where: { id: employeeId },
    data: { positionId: latestContract?.positionId ?? null },
  });
};

router.get("/", async (_req, res) => {
  const contracts = await prisma.contract.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      employee: true,
      position: true,
      signedByUser: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  });
  return res.json(contracts);
});

router.post("/", async (req, res) => {
  const parsed = contractSchema.safeParse(req.body);

  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const data = parsed.data;
  const contractCode = generateCode("CTR");
  const signedUserId = (req as AuthenticatedRequest).user?.sub ?? null;

  const employeeExists = await prisma.employee.findUnique({
    where: { id: data.employeeId },
    select: { id: true },
  });
  if (!employeeExists) {
    return res.status(404).json({ message: "Employee not found" });
  }

  const positionExists = await prisma.position.findUnique({
    where: { id: data.positionId },
    select: { id: true },
  });
  if (!positionExists) {
    return res.status(404).json({ message: "Position not found" });
  }

  let signedByUserId = signedUserId;
  if (signedByUserId) {
    const userExists = await prisma.user.findUnique({
      where: { id: signedByUserId },
      select: { id: true },
    });
    if (!userExists) {
      signedByUserId = null;
    }
  }

  const created = await prisma.contract.create({
    data: {
      contractCode,
      employeeId: data.employeeId,
      positionId: data.positionId,
      salary: data.salary,
      currency: data.currency,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      notes: data.notes,
      signedByUserId,
    },
    include: {
      employee: true,
      position: true,
      signedByUser: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  });

  await syncEmployeePosition(data.employeeId);

  return res.status(201).json(created);
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      employee: true,
      position: true,
      signedByUser: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  });

  if (!contract) {
    return res.status(404).json({ message: "Contract not found" });
  }

  return res.json(contract);
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const parsed = contractSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const existing = await prisma.contract.findUnique({
    where: { id },
    select: { employeeId: true },
  });

  if (!existing) {
    return res.status(404).json({ message: "Contract not found" });
  }

  const data = parsed.data;

  const updated = await prisma.contract.update({
    where: { id },
    data: {
      employeeId: data.employeeId,
      positionId: data.positionId,
      salary: data.salary,
      currency: data.currency,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
      notes: data.notes,
    },
    include: {
      employee: true,
      position: true,
      signedByUser: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  });

  if (updated.employeeId) {
    await syncEmployeePosition(updated.employeeId);
  }

  if (existing.employeeId && existing.employeeId !== updated.employeeId) {
    await syncEmployeePosition(existing.employeeId);
  }

  return res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  const existing = await prisma.contract.findUnique({
    where: { id },
    select: { employeeId: true },
  });

  await prisma.contract.delete({ where: { id } });

  if (existing?.employeeId) {
    await syncEmployeePosition(existing.employeeId);
  }
  return res.status(204).send();
});

export const contractsRouter = router;
