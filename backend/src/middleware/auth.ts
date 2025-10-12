import { NextFunction, Request, Response } from "express";
import { verifyToken, type JwtPayload } from "../utils/token";

export type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};

export const authenticate =
  () => (req: Request, res: Response, next: NextFunction) => {
    try {
      const authorization = req.headers.authorization;
      if (!authorization || !authorization.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const token = authorization.split(" ")[1];
      const payload = verifyToken(token);
      (req as AuthenticatedRequest).user = payload;
      return next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };
