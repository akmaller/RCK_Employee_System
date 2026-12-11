import { NextFunction, Request, Response } from "express";
import { verifyAccessToken, type JwtPayload } from "../utils/token";
import { prisma } from "../lib/prisma";
import { config } from "../config";

export type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};

export const authenticate =
  () => async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authorization = req.headers.authorization;
      const bearerToken =
        authorization && authorization.startsWith("Bearer ")
          ? authorization.split(" ")[1]
          : undefined;
      const cookieToken =
        req.cookies?.[config.session.cookieName] ??
        req.signedCookies?.[config.session.cookieName];
      const token = bearerToken || cookieToken;

      if (!token) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, username: true, role: true, authVersion: true } });
      if (!user || user.authVersion !== (payload.authVersion ?? 0)) {
        return res.status(401).json({ message: "Sesi berakhir. Silakan masuk kembali." });
      }
      (req as AuthenticatedRequest).user = { ...payload, username: user.username, role: user.role };
      return next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };
