import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { config } from "./config";
import { apiRouter } from "./routes";
import { swaggerRouter } from "./swagger";

export const createApp = () => {
  const app = express();

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const brandingDir = path.join(uploadsRoot, "branding");
  [uploadsRoot, brandingDir].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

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

  app.get("/health", (_req, res) =>
    res.json({ status: "ok", time: new Date().toISOString() }),
  );

  app.use("/uploads", express.static(uploadsRoot));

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
