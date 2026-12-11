import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import { hashPassword } from "../utils/password";
import {
  createTotp,
  decryptSecret,
  encryptSecret,
  matchCounter,
  newRecoveryCodes,
  publicUserSelect,
  reauthenticate,
  recoveryHash,
  securityLimiter,
} from "../services/accountSecurity";

const router = Router();
router.use(authenticate());
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
const credentials = z.object({
  currentPassword: z.string().min(1).max(72),
  code: z.string().max(40).optional(),
});
const fields = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Username hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung.",
    ),
  email: z
    .union([z.email().max(254), z.literal("")])
    .transform((v) => (v ? v.toLowerCase() : null)),
  fullName: z.string().trim().min(1).max(100),
  role: z.enum(["ADMIN", "HRD"]),
  password: z
    .string()
    .min(10, "Password minimal 10 karakter.")
    .refine((v) => Buffer.byteLength(v) <= 72, "Password maksimal 72 byte."),
});
const createSchema = fields.extend(credentials.shape);
const updateSchema = fields
  .omit({ password: true })
  .extend({ password: fields.shape.password.optional(), ...credentials.shape });
const failure = (error: unknown, res: import("express").Response) => {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    return res
      .status(409)
      .json({ message: "Username atau email sudah digunakan." });
  if (error instanceof Error && error.message === "LAST_ADMIN")
    return res
      .status(409)
      .json({
        message: "Admin terakhir tidak dapat dihapus atau diturunkan perannya.",
      });
  throw error;
};
const actorFor = async (
  req: import("express").Request,
  res: import("express").Response,
) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ message: "Masukkan password Anda dan kode 2FA jika aktif." });
    return null;
  }
  const actor = await prisma.user.findUnique({ where: { id: req.user!.sub } });
  if (
    !actor ||
    !(await reauthenticate(
      actor,
      parsed.data.currentPassword,
      parsed.data.code,
    ))
  ) {
    res
      .status(403)
      .json({ message: "Password Anda atau kode 2FA tidak valid." });
    return null;
  }
  return actor;
};
router.get("/", async (req, res) => {
  if (req.user!.role !== "ADMIN")
    return res
      .status(403)
      .json({ message: "Hanya admin dapat mengelola user." });
  return res.json(
    await prisma.user.findMany({
      select: publicUserSelect,
      orderBy: { username: "asc" },
    }),
  );
});
router.get("/me", async (req, res) =>
  res.json(
    await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: publicUserSelect,
    }),
  ),
);
router.post("/", securityLimiter, async (req, res) => {
  if (req.user!.role !== "ADMIN")
    return res
      .status(403)
      .json({ message: "Hanya admin dapat menambah user." });
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ message: parsed.error.issues[0]?.message });
  if (!(await actorFor(req, res))) return;
  const { username, email, fullName, role, password } = parsed.data;
  try {
    return res
      .status(201)
      .json(
        await prisma.user.create({
          data: {
            username,
            email,
            fullName,
            role,
            passwordHash: await hashPassword(password),
          },
          select: publicUserSelect,
        }),
      );
  } catch (error) {
    return failure(error, res);
  }
});
router.put("/:id", securityLimiter, async (req, res) => {
  const id = String(req.params.id);
  if (req.user!.role !== "ADMIN" && id !== req.user!.sub)
    return res.status(403).json({ message: "Akses ditolak." });
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ message: parsed.error.issues[0]?.message });
  if (req.user!.role !== "ADMIN" && parsed.data.role !== req.user!.role)
    return res
      .status(403)
      .json({ message: "Anda tidak dapat mengubah peran." });
  if (!(await actorFor(req, res))) return;
  const { username, email, fullName, role, password } = parsed.data;
  const passwordHash = password ? await hashPassword(password) : undefined;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) return null;
      if (
        target.role === "ADMIN" &&
        role !== "ADMIN" &&
        (await tx.user.count({ where: { role: "ADMIN" } })) <= 1
      )
        throw new Error("LAST_ADMIN");
      await tx.session.deleteMany({ where: { userId: id } });
      return tx.user.update({
        where: { id },
        data: {
          username,
          email,
          fullName,
          role,
          passwordHash,
          authVersion: { increment: 1 },
        },
        select: publicUserSelect,
      });
    });
    return result
      ? res.json(result)
      : res.status(404).json({ message: "User tidak ditemukan." });
  } catch (error) {
    return failure(error, res);
  }
});
router.delete("/:id", securityLimiter, async (req, res) => {
  if (req.user!.role !== "ADMIN")
    return res
      .status(403)
      .json({ message: "Hanya admin dapat menghapus user." });
  const id = String(req.params.id);
  if (id === req.user!.sub)
    return res
      .status(409)
      .json({ message: "Akun yang sedang dipakai tidak dapat dihapus." });
  if (!(await actorFor(req, res))) return;
  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) return false;
      if (
        target.role === "ADMIN" &&
        (await tx.user.count({ where: { role: "ADMIN" } })) <= 1
      )
        throw new Error("LAST_ADMIN");
      await tx.contract.updateMany({
        where: { signedByUserId: id },
        data: { signedByUserId: null },
      });
      await tx.session.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
      return true;
    });
    return deleted
      ? res.status(204).send()
      : res.status(404).json({ message: "User tidak ditemukan." });
  } catch (error) {
    return failure(error, res);
  }
});
router.post("/me/2fa/setup", securityLimiter, async (req, res) => {
  const actor = await actorFor(req, res);
  if (!actor) return;
  if (actor.twoFactorEnabled)
    return res.status(409).json({ message: "2FA sudah aktif." });
  const totp = createTotp(actor.username);
  await prisma.user.update({
    where: { id: actor.id },
    data: {
      twoFactorPendingSecret: encryptSecret(totp.secret.base32),
      twoFactorPendingExpiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });
  return res.json({ secret: totp.secret.base32, uri: totp.toString() });
});
router.post("/me/2fa/enable", securityLimiter, async (req, res) => {
  const actor = await actorFor(req, res);
  if (!actor) return;
  if (
    actor.twoFactorEnabled ||
    !actor.twoFactorPendingSecret ||
    !actor.twoFactorPendingExpiresAt ||
    actor.twoFactorPendingExpiresAt.getTime() < Date.now()
  )
    return res
      .status(409)
      .json({ message: "Aktivasi kedaluwarsa. Mulai pengaturan 2FA kembali." });
  const counter = matchCounter(
    decryptSecret(actor.twoFactorPendingSecret),
    String(req.body.code ?? ""),
  );
  if (counter === null)
    return res.status(400).json({ message: "Kode authenticator tidak valid." });
  const codes = newRecoveryCodes();
  await prisma.$transaction(async (tx) => {
    const changed = await tx.user.updateMany({
      where: {
        id: actor.id,
        authVersion: actor.authVersion,
        twoFactorEnabled: false,
        twoFactorPendingSecret: actor.twoFactorPendingSecret,
      },
      data: {
        twoFactorEnabled: true,
        twoFactorSecret: actor.twoFactorPendingSecret,
        twoFactorPendingSecret: null,
        twoFactorPendingExpiresAt: null,
        twoFactorLastCounter: counter,
        twoFactorRecoveryHashes: JSON.stringify(codes.map(recoveryHash)),
        authVersion: { increment: 1 },
      },
    });
    if (changed.count !== 1) throw new Error("2FA state changed; retry setup");
    await tx.session.deleteMany({ where: { userId: actor.id } });
  });
  return res.json({ recoveryCodes: codes });
});
router.post("/me/2fa/disable", securityLimiter, async (req, res) => {
  const actor = await actorFor(req, res);
  if (!actor) return;
  if (!actor.twoFactorEnabled)
    return res.status(409).json({ message: "2FA belum aktif." });
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorPendingSecret: null,
        twoFactorPendingExpiresAt: null,
        twoFactorLastCounter: -1,
        twoFactorRecoveryHashes: null,
        authVersion: { increment: 1 },
      },
    });
    await tx.session.deleteMany({ where: { userId: actor.id } });
  });
  return res.status(204).send();
});
export const usersRouter = router;
