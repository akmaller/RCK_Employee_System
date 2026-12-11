import { prisma } from "../lib/prisma";
import { hashToken } from "../utils/token";

export const createSession = async (
  userId: string,
  refreshToken: string,
  expiresAt: Date,
  authVersion: number,
) => {
  const tokenHash = hashToken(refreshToken);
  return prisma.$transaction(async tx => {
    const current = await tx.user.findUnique({ where: { id: userId } });
    if (!current || current.authVersion !== authVersion) return null;
    return tx.session.create({ data: { userId, tokenHash, expiresAt } });
  });
};

export const replaceSessionToken = async (
  sessionId: string,
  newToken: string,
  newExpiresAt: Date,
) => {
  const tokenHash = hashToken(newToken);
  return prisma.session.update({
    where: { id: sessionId },
    data: {
      tokenHash,
      expiresAt: newExpiresAt,
      lastUsedAt: new Date(),
    },
  });
};

export const findSessionByRefreshToken = async (refreshToken: string) => {
  const tokenHash = hashToken(refreshToken);
  return prisma.session.findUnique({
    where: { tokenHash },
  });
};

export const deleteSessionByRefreshToken = async (refreshToken: string) => {
  const tokenHash = hashToken(refreshToken);
  await prisma.session.deleteMany({
    where: { tokenHash },
  });
};

export const deleteUserSessionById = async (sessionId: string) => {
  await prisma.session.delete({
    where: { id: sessionId },
  });
};

export const deleteAllUserSessions = async (userId: string) => {
  await prisma.session.deleteMany({
    where: { userId },
  });
};
