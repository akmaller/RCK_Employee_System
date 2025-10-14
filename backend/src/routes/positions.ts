import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";

const router = Router();

const positionSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  responsibilities: z.string().optional(),
});

router.use(authenticate());

router.get("/", async (_req, res) => {
  const positions = await prisma.position.findMany({
    orderBy: { title: "asc" },
    include: {
      _count: {
        select: { employees: true },
      },
    },
  });
  return res.json(positions);
});

router.post("/", async (req, res) => {
  const parsed = positionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const created = await prisma.position.create({
    data: parsed.data,
  });
  return res.status(201).json(created);
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const parsed = positionSchema.partial().safeParse(req.body);

  if (!parsed.success) {
    return res
      .status(400)
      .json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const updated = await prisma.position.update({
    where: { id },
    data: parsed.data,
  });
  return res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  await prisma.position.delete({ where: { id } });
  return res.status(204).send();
});

export const positionsRouter = router;
