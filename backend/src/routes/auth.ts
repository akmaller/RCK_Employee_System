import type { CookieOptions, Request, Response } from "express";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { loginLimiter, verifySecondFactor, publicUserSelect } from "../services/accountSecurity";
import { verifyPassword } from "../utils/password";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";
import { config } from "../config";
import {
  generateRefreshToken,
  signAccessToken,
} from "../utils/token";
import {
  createSession,
  deleteSessionByRefreshToken,
  deleteUserSessionById,
  findSessionByRefreshToken,
  replaceSessionToken,
} from "../services/sessionService";

const router = Router();

const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(3).max(72),
  code: z.string().max(40).optional(),
});

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: config.session.secure,
  sameSite: config.session.sameSite,
  domain: config.session.domain,
  path: "/",
};

const accessCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  maxAge: config.session.accessMaxAgeMs,
};

const refreshCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  maxAge: config.session.refreshMaxAgeMs,
};

const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
) => {
  res.cookie(config.session.cookieName, accessToken, accessCookieOptions);
  res.cookie(
    config.session.refreshCookieName,
    refreshToken,
    refreshCookieOptions,
  );
};

const clearAuthCookies = (res: Response) => {
  res.clearCookie(config.session.cookieName, baseCookieOptions);
  res.clearCookie(config.session.refreshCookieName, baseCookieOptions);
};

const extractRefreshToken = (req: Request): string | undefined => {
  return (
    req.cookies?.[config.session.refreshCookieName] ??
    req.signedCookies?.[config.session.refreshCookieName]
  );
};

router.post("/login", loginLimiter, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid credentials format" });
  }

  const { username, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { username },
  });

  if (!user) {
    return res.status(401).json({ message: "Invalid username or password" });
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ message: "Invalid username or password" });
  }

  if (user.twoFactorEnabled) {
    if (!parsed.data.code) return res.json({ requiresTwoFactor: true });
    if (!await verifySecondFactor(user, parsed.data.code)) {
      return res.status(401).json({ message: "Kode 2FA tidak valid atau sudah digunakan." });
    }
  }

  const accessToken = signAccessToken({
    sub: user.id,
    username: user.username,
    role: user.role,
    authVersion: user.authVersion,
  });

  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(Date.now() + config.session.refreshMaxAgeMs);
  const session = await createSession(user.id, refreshToken, refreshExpiresAt, user.authVersion);
  if (!session) return res.status(401).json({ message: "Akun berubah. Silakan masuk kembali." });

  setAuthCookies(res, accessToken, refreshToken);

  return res.json({
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      email: user.email,
      twoFactorEnabled: user.twoFactorEnabled,
    },
  });
});

router.post("/logout", async (req, res) => {
  const refreshToken = extractRefreshToken(req);
  if (refreshToken) {
    await deleteSessionByRefreshToken(refreshToken).catch(() => undefined);
  }
  clearAuthCookies(res);
  return res.status(204).send();
});

router.get("/me", authenticate(), async (req, res) => {
  const userId = (req as AuthenticatedRequest).user?.sub;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    clearAuthCookies(res);
    return res.status(404).json({ message: "User not found" });
  }

  return res.json(user);
});

router.post("/refresh", async (req, res) => {
  const refreshToken = extractRefreshToken(req);
  if (!refreshToken) {
    clearAuthCookies(res);
    return res.status(401).json({ message: "Refresh token missing" });
  }

  const session = await findSessionByRefreshToken(refreshToken);
  if (!session) {
    clearAuthCookies(res);
    return res.status(401).json({ message: "Refresh token invalid" });
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await deleteUserSessionById(session.id).catch(() => undefined);
    clearAuthCookies(res);
    return res.status(401).json({ message: "Refresh token expired" });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { ...publicUserSelect, authVersion: true },
  });

  if (!user) {
    await deleteUserSessionById(session.id).catch(() => undefined);
    clearAuthCookies(res);
    return res.status(404).json({ message: "User not found" });
  }

  const accessToken = signAccessToken({
    sub: user.id,
    username: user.username,
    role: user.role,
    authVersion: user.authVersion,
  });

  const newRefreshToken = generateRefreshToken();
  const newExpiresAt = new Date(Date.now() + config.session.refreshMaxAgeMs);
  await replaceSessionToken(session.id, newRefreshToken, newExpiresAt);

  setAuthCookies(res, accessToken, newRefreshToken);

  const { authVersion: _version, ...safeUser } = user;
  return res.json({ user: safeUser });
});

export const authRouter = router;
