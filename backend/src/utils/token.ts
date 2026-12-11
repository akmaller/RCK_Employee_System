import jwt from "jsonwebtoken";
import crypto from "crypto";
import { config } from "../config";

export type JwtPayload = {
  sub: string;
  username: string;
  role: string;
  authVersion?: number;
};

const accessExpiresInSeconds = Math.max(
  Math.floor(config.session.accessMaxAgeMs / 1000),
  60,
);

export const signAccessToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: accessExpiresInSeconds });
};

export const verifyAccessToken = (token: string): JwtPayload => {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
};

export const generateRefreshToken = (): string => {
  return crypto.randomBytes(48).toString("hex");
};

export const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};
