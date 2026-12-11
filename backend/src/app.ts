import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { prisma } from "./lib/prisma";
import { config } from "./config";
import { apiRouter } from "./routes";
import { swaggerRouter } from "./swagger";

export const createApp = () => {
  const app = express();

  app.set("trust proxy", true);

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const brandingDir = path.join(uploadsRoot, "branding");
  [uploadsRoot, brandingDir].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

  const normalizeOrigins = () => {
    if (config.clientOrigins === true) return true;
    if (Array.isArray(config.clientOrigins)) {
      return config.clientOrigins.map((origin) => origin.replace(/\/$/, ""));
    }
    return [];
  };
  const allowedOrigins = normalizeOrigins();

  app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));
  app.use(
    cors({
      origin: config.clientOrigins === true
        ? true
        : (origin, callback) => {
            if (!origin) {
              return callback(null, true);
            }
            const normalizedOrigin = origin.replace(/\/$/, "");
            const allowedOrigins = Array.isArray(config.clientOrigins)
              ? config.clientOrigins
              : [];
            const isAllowed = allowedOrigins.some(
              (allowed) => allowed === normalizedOrigin,
            );
            if (isAllowed) {
              return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
          },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(
    morgan(":method :url :status :res[content-length] - :response-time ms"),
  );

  let release = "development";
  try {
    const metadata = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "release.json"), "utf8"));
    if (/^[a-f0-9]{40}$/.test(metadata.commit)) release = metadata.commit;
  } catch { /* Local development has no release metadata. */ }
  app.get("/health/ready", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      await prisma.user.findFirst({ select: { id: true, email: true, authVersion: true, twoFactorEnabled: true } });
      await prisma.employee.count();
      return res.json({ status: "ok", release });
    } catch {
      return res.status(503).json({ status: "unavailable", release });
    }
  });

  app.get("/health", (_req, res) =>
    res.json({ status: "ok", time: new Date().toISOString() }),
  );

  app.use("/uploads", (req, res, next) => {
    const requestOrigin = req.headers.origin;
    if (requestOrigin) {
      const normalizedOrigin = requestOrigin.replace(/\/$/, "");
      if (allowedOrigins === true) {
        res.header("Access-Control-Allow-Origin", requestOrigin);
        res.header("Vary", "Origin");
      } else if (allowedOrigins.includes(normalizedOrigin)) {
        res.header("Access-Control-Allow-Origin", requestOrigin);
        res.header("Vary", "Origin");
      }
    } else if (allowedOrigins === true) {
      res.header("Access-Control-Allow-Origin", "*");
    }
    next();
  });

  app.use("/uploads", express.static(uploadsRoot));

  app.use("/api", (_req, res, next) => {
    if (fs.existsSync(path.resolve(process.cwd(), ".deployment-maintenance"))) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({ message: "Aplikasi sedang diperbarui. Silakan coba kembali sebentar lagi." });
    }
    return next();
  });
  app.use("/api/docs", swaggerRouter);
  app.use("/api", apiRouter);

  app.use((_req, res) => {
    res.status(404).json({ message: "Not found" });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  });

  return app;
};
