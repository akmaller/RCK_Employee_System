import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";

const router = Router();

const attendanceSchema = z.object({
  employeeId: z.string(),
  date: z.string(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LEAVE", "SICK"]).default("PRESENT"),
  overtimeHours: z.number().default(0),
  remarks: z.string().optional(),
});

router.use(authenticate());

router.get("/", async (req, res) => {
  const { employeeId, from, to } = req.query as {
    employeeId?: string;
    from?: string;
    to?: string;
  };

  const where: Record<string, unknown> = {};
  if (employeeId) {
    where.employeeId = employeeId;
  }

  if (from || to) {
    where.date = {
      gte: from ? new Date(from) : undefined,
      lte: to ? new Date(to) : undefined,
    };
  }

  const records = await prisma.attendanceRecord.findMany({
    where,
    orderBy: { date: "desc" },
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

  return res.json(records);
});

router.post("/", async (req, res) => {
  const parsed = attendanceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const data = parsed.data;

  const created = await prisma.attendanceRecord.create({
    data: {
      employeeId: data.employeeId,
      date: new Date(data.date),
      checkIn: data.checkIn ? new Date(data.checkIn) : null,
      checkOut: data.checkOut ? new Date(data.checkOut) : null,
      status: data.status,
      overtimeHours: data.overtimeHours,
      remarks: data.remarks,
    },
    include: {
      employee: {
        select: { id: true, fullName: true },
      },
    },
  });

  return res.status(201).json(created);
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const parsed = attendanceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const data = parsed.data;

  const updated = await prisma.attendanceRecord.update({
    where: { id },
    data: {
      employeeId: data.employeeId,
      date: data.date ? new Date(data.date) : undefined,
      checkIn: data.checkIn ? new Date(data.checkIn) : undefined,
      checkOut: data.checkOut ? new Date(data.checkOut) : undefined,
      status: data.status,
      overtimeHours:
        data.overtimeHours !== undefined ? data.overtimeHours : undefined,
      remarks: data.remarks,
    },
    include: {
      employee: {
        select: { id: true, fullName: true },
      },
    },
  });

  return res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  await prisma.attendanceRecord.delete({ where: { id } });
  return res.status(204).send();
});

export const attendanceRouter = router;
