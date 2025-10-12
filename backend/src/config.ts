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

export const config = {
  port: numeric(getEnv("PORT", "4000")),
  jwtSecret: getEnv("JWT_SECRET"),
  admin: {
    username: getEnv("ADMIN_DEFAULT_USERNAME"),
    password: getEnv("ADMIN_DEFAULT_PASSWORD"),
  },
  databaseUrl: getEnv("DATABASE_URL"),
  clientOrigin: process.env.CLIENT_ORIGIN || "*",
};
