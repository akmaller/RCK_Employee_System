import { NextFunction, Request, Response } from "express";
import { verifyAccessToken, type JwtPayload } from "../utils/token";
import { config } from "../config";

export type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};

export const authenticate =
  () => (req: Request, res: Response, next: NextFunction) => {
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
      (req as AuthenticatedRequest).user = payload;
      return next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };
