import crypto from "crypto";
import { TOTP, Secret } from "otpauth";
import { rateLimit } from "express-rate-limit";
import type { User } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { verifyPassword } from "../utils/password";

export const publicUserSelect = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  twoFactorEnabled: true,
} as const;
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    crypto
      .createHash("sha256")
      .update(
        String(req.body?.username ?? req.user?.sub ?? "unknown")
          .trim()
          .toLowerCase(),
      )
      .digest("hex"),
  message: { message: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
});
export const securityLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 15,
  keyGenerator: (req) => req.user!.sub,
  message: {
    message: "Terlalu banyak percobaan keamanan. Coba lagi dalam 15 menit.",
  },
});
const encryptionKey = Buffer.from(
  crypto.hkdfSync(
    "sha256",
    process.env.TWO_FACTOR_ENCRYPTION_KEY || config.jwtSecret,
    "rck-employee",
    "totp-encryption-v1",
    32,
  ),
);
export const encryptSecret = (secret: string) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey, iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data]
    .map((b) => b.toString("base64"))
    .join(".");
};
export const decryptSecret = (encrypted: string) => {
  const [iv, tag, data] = encrypted
    .split(".")
    .map((s) => Buffer.from(s, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
};
export const createTotp = (username: string, secret?: string) =>
  new TOTP({
    issuer: "Pegawai KodeKita",
    label: username,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: secret ? Secret.fromBase32(secret) : new Secret({ size: 20 }),
  });
export const matchCounter = (secret: string, code: string) => {
  if (!/^\d{6}$/.test(code)) return null;
  const timestamp = Date.now();
  const delta = createTotp("", secret).validate({
    token: code,
    timestamp,
    window: 1,
  });
  if (delta === null || delta > 0) return null;
  return Math.floor(timestamp / 30_000) + delta;
};
export const recoveryHash = (code: string) =>
  crypto
    .createHash("sha256")
    .update(code.replace(/-/g, "").toLowerCase())
    .digest("hex");
export const newRecoveryCodes = () =>
  Array.from({ length: 8 }, () =>
    crypto
      .randomBytes(10)
      .toString("hex")
      .match(/.{1,5}/g)!
      .join("-"),
  );
export const verifySecondFactor = async (
  user: User,
  code: string,
): Promise<boolean> => {
  if (!user.twoFactorEnabled || !user.twoFactorSecret) return false;
  const counter = matchCounter(
    decryptSecret(user.twoFactorSecret),
    code.trim(),
  );
  if (counter !== null && counter > user.twoFactorLastCounter) {
    const updated = await prisma.user.updateMany({
      where: {
        id: user.id,
        authVersion: user.authVersion,
        twoFactorEnabled: true,
        twoFactorLastCounter: { lt: counter },
      },
      data: { twoFactorLastCounter: counter },
    });
    return updated.count === 1;
  }
  const hashes: string[] = JSON.parse(user.twoFactorRecoveryHashes || "[]");
  const hash = recoveryHash(code.trim());
  if (!hashes.includes(hash)) return false;
  const updated = await prisma.user.updateMany({
    where: {
      id: user.id,
      authVersion: user.authVersion,
      twoFactorEnabled: true,
      twoFactorRecoveryHashes: user.twoFactorRecoveryHashes,
    },
    data: {
      twoFactorRecoveryHashes: JSON.stringify(hashes.filter((h) => h !== hash)),
    },
  });
  return updated.count === 1;
};
export const reauthenticate = async (
  user: User,
  password: string,
  code?: string,
) => {
  if (!(await verifyPassword(password, user.passwordHash))) return false;
  return (
    !user.twoFactorEnabled ||
    Boolean(code && (await verifySecondFactor(user, code)))
  );
};
