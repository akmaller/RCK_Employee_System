import dotenv from "dotenv";

dotenv.config();

const getEnv = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Environment variable ${key} is not set`);
  }
  return value;
};

const numeric = (value: string): number => {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid numeric environment value: ${value}`);
  }
  return parsed;
};

const bool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) return fallback;
  if (["true", "1", "yes"].includes(value.toLowerCase())) return true;
  if (["false", "0", "no"].includes(value.toLowerCase())) return false;
  return fallback;
};

const parseSameSite = (
  value: string | undefined,
  fallback: "lax" | "strict" | "none",
): "lax" | "strict" | "none" => {
  if (!value) return fallback;
  const lowered = value.toLowerCase();
  if (lowered === "lax" || lowered === "strict" || lowered === "none") {
    return lowered;
  }
  return fallback;
};

const defaultSecure = process.env.NODE_ENV === "production";

const parseOrigins = (value?: string): true | string[] => {
  if (!value || value.trim() === "*" || value.trim() === "") {
    return true;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const normalizePublicUrl = (value?: string): string | undefined => {
  if (!value || value.trim() === "") return undefined;
  return value.trim().replace(/\/$/, "");
};

export const config = {
  port: numeric(getEnv("PORT", "4000")),
  jwtSecret: getEnv("JWT_SECRET"),
  admin: {
    username: getEnv("ADMIN_DEFAULT_USERNAME"),
    password: getEnv("ADMIN_DEFAULT_PASSWORD"),
  },
  databaseProvider: getEnv("DATABASE_PROVIDER", "sqlite"),
  databaseUrl: getEnv("DATABASE_URL"),
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  publicApiUrl: normalizePublicUrl(process.env.PUBLIC_API_URL),
  publicUploadsUrl: normalizePublicUrl(process.env.PUBLIC_UPLOADS_URL),
  session: {
    cookieName: process.env.SESSION_COOKIE_NAME || "rck_session",
    refreshCookieName: process.env.REFRESH_COOKIE_NAME || "rck_refresh",
    secure: bool(process.env.SESSION_COOKIE_SECURE, defaultSecure),
    sameSite: parseSameSite(
      process.env.SESSION_COOKIE_SAMESITE,
      defaultSecure ? "none" : "lax",
    ),
    domain: process.env.SESSION_COOKIE_DOMAIN || undefined,
    accessMaxAgeMs:
      numeric(process.env.ACCESS_TOKEN_TTL_MINUTES || "15") * 60 * 1000,
    refreshMaxAgeMs:
      numeric(process.env.REFRESH_TOKEN_TTL_DAYS || "7") * 24 * 60 * 60 * 1000,
  },
};
