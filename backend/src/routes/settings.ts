import { Router } from "express";
import type { Express, Request, Response } from "express";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import { promises as fsPromises } from "fs";
import os from "os";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import type { AuthenticatedRequest } from "../middleware/auth";
import { hashPassword } from "../utils/password";
import { config } from "../config";

const router = Router();

const UPLOADS_ROOT = path.resolve(__dirname, "..", "..", "uploads");
const BRANDING_DIR = path.join(UPLOADS_ROOT, "branding");
const DATA_DIR = path.resolve(process.cwd(), "data");
const DATABASE_FILENAME = "rck_employee_system.db";
const DATABASE_PATH = path.join(DATA_DIR, DATABASE_FILENAME);
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const TEMP_DIR = path.join(os.tmpdir(), "rck-employee-system");

const ensureBrandingDir = () => {
  if (!fs.existsSync(BRANDING_DIR)) {
    fs.mkdirSync(BRANDING_DIR, { recursive: true });
  }
};

ensureBrandingDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureBrandingDir();
    cb(null, BRANDING_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ext.match(/\.[a-z0-9]+$/i) ? ext : "";
    const name = `${file.fieldname}-${Date.now()}${safeExt}`;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed"));
    } else {
      cb(null, true);
    }
  },
});

const settingsSchema = z.object({
  applicationName: z.string().max(255).optional().nullable(),
  applicationDescription: z.string().optional().nullable(),
  logoUrl: z.string().url().optional().nullable().or(z.literal("")),
  iconUrl: z.string().url().optional().nullable().or(z.literal("")),
  footerText: z.string().optional().nullable(),
  salarySlipSignature: z.string().optional().nullable(),
  directorName: z.string().optional().nullable(),
  treasurerName: z.string().optional().nullable(),
  employmentCertificateSignerName: z.string().optional().nullable(),
  employmentCertificateSignerPosition: z.string().optional().nullable(),
  employeeCardBackgroundUrl: z.string().url().optional().nullable().or(z.literal("")),
  employeeCardBackgroundBackUrl: z.string().url().optional().nullable().or(z.literal("")),
  employeeCardOrientation: z.enum(["LANDSCAPE", "PORTRAIT"]).optional(),
  employeeCardVisibleFields: z
    .array(
      z.enum([
        "fullName",
        "nationalId",
        "position",
        "startDate",
        "phoneNumber",
        "email",
        "bloodType",
        "address",
      ]),
    )
    .max(8)
    .optional(),
});

router.use(authenticate());

const ensureDir = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

ensureDir(DATA_DIR);
ensureDir(BACKUP_DIR);
ensureDir(TEMP_DIR);

const databaseUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureDir(TEMP_DIR);
      cb(null, TEMP_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || ".db";
      cb(null, `import-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const adminUpdateSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(6).max(100).optional(),
  fullName: z.string().max(255).optional().nullable(),
});

const requireAdmin = (req: AuthenticatedRequest, res: Response): boolean => {
  if (req.user?.role !== "ADMIN") {
    res.status(403).json({ message: "Forbidden" });
    return false;
  }
  return true;
};

const normalizeAssetPath = (value: string | null | undefined) => {
  if (!value) return value ?? null;

  try {
    const url = new URL(value);
    if (url.pathname.startsWith("/uploads/")) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
    return value;
  } catch {
    return value;
  }
};

router.get("/", async (req, res) => {
  const settings = await prisma.appSetting.findUnique({
    where: { id: "singleton" },
  });

  if (!settings) {
    return res.json(null);
  }

  const response = await appendAdminAccount(formatSettingsResponse(settings, req), req);
  return res.json(response);
});

router.put(
  "/",
  upload.fields([
    { name: "logo", maxCount: 1 },
    { name: "icon", maxCount: 1 },
    { name: "employeeCardBackground", maxCount: 1 },
    { name: "employeeCardBackgroundBack", maxCount: 1 },
  ]),
  async (req, res) => {
    const normalizeVisibleFields = (value: unknown): string[] | undefined => {
      if (typeof value === "string") {
        try {
          const parsedValue = JSON.parse(value);
          return Array.isArray(parsedValue)
            ? parsedValue.filter((item: unknown) => typeof item === "string")
            : undefined;
        } catch {
          return undefined;
        }
      }
      if (Array.isArray(value)) {
        return value.filter((item): item is string => typeof item === "string");
      }
      return undefined;
    };

    const normalizedBody: Record<string, unknown> = { ...req.body };

    const visibleFields = normalizeVisibleFields(normalizedBody.employeeCardVisibleFields);
    if (visibleFields) {
      normalizedBody.employeeCardVisibleFields = visibleFields;
    } else if (normalizedBody.employeeCardVisibleFields !== undefined) {
      delete normalizedBody.employeeCardVisibleFields;
    }

    if (typeof normalizedBody.employeeCardOrientation === "string") {
      normalizedBody.employeeCardOrientation = normalizedBody.employeeCardOrientation.toUpperCase();
    }

    const parsed = settingsSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid payload", errors: parsed.error.issues });
    }

    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const logoFile = files?.logo?.[0];
    const iconFile = files?.icon?.[0];
    const backgroundFrontFile = files?.employeeCardBackground?.[0];
    const backgroundBackFile = files?.employeeCardBackgroundBack?.[0];

    const current = await prisma.appSetting.findUnique({ where: { id: "singleton" } });

    const data: Record<string, unknown> = {};

    if (parsed.data.applicationName !== undefined) {
      data.applicationName = parsed.data.applicationName || null;
    }
    if (parsed.data.applicationDescription !== undefined) {
      data.applicationDescription = parsed.data.applicationDescription || null;
    }
    if (parsed.data.footerText !== undefined) {
      data.footerText = parsed.data.footerText || null;
    }
    if (parsed.data.salarySlipSignature !== undefined) {
      data.salarySlipSignature = parsed.data.salarySlipSignature || null;
    }
    if (parsed.data.directorName !== undefined) {
      data.directorName = parsed.data.directorName || null;
    }
    if (parsed.data.treasurerName !== undefined) {
      data.treasurerName = parsed.data.treasurerName || null;
    }
    if (parsed.data.employmentCertificateSignerName !== undefined) {
      data.employmentCertificateSignerName =
        parsed.data.employmentCertificateSignerName || null;
    }
    if (parsed.data.employmentCertificateSignerPosition !== undefined) {
      data.employmentCertificateSignerPosition =
        parsed.data.employmentCertificateSignerPosition || null;
    }
    if (parsed.data.employeeCardBackgroundUrl !== undefined) {
      data.employeeCardBackgroundUrl = normalizeAssetPath(
        parsed.data.employeeCardBackgroundUrl || null,
      );
    }
    if (parsed.data.employeeCardBackgroundBackUrl !== undefined) {
      data.employeeCardBackgroundBackUrl = normalizeAssetPath(
        parsed.data.employeeCardBackgroundBackUrl || null,
      );
    }
    if (parsed.data.employeeCardOrientation !== undefined) {
      data.employeeCardOrientation = parsed.data.employeeCardOrientation;
    }
    if (parsed.data.employeeCardVisibleFields !== undefined) {
      data.employeeCardVisibleFields = parsed.data.employeeCardVisibleFields;
    }

    const removeLogo = req.body.removeLogo === "true";
    const removeIcon = req.body.removeIcon === "true";
    const removeBackgroundFront = req.body.removeEmployeeCardBackground === "true";
    const removeBackgroundBack = req.body.removeEmployeeCardBackgroundBack === "true";

    const buildPath = (file?: Express.Multer.File) =>
      file ? `/uploads/branding/${file.filename}` : undefined;

    const storedLogoPath = buildPath(logoFile);
    const storedIconPath = buildPath(iconFile);
    const storedBackgroundFrontPath = buildPath(backgroundFrontFile);
    const storedBackgroundBackPath = buildPath(backgroundBackFile);

    const applyPath = (
      value: string | null | undefined,
      removeFlag: boolean,
      fallback?: string | null,
    ) => {
      if (typeof value === "string" && value.trim() === "") return null;
      if (value !== undefined) return value ?? null;
      if (removeFlag) return null;
      if (typeof fallback === "string" && fallback.trim() === "") return null;
      if (fallback !== undefined) return fallback;
      return undefined;
    };

    const logoResult = applyPath(storedLogoPath, removeLogo, parsed.data.logoUrl ?? undefined);
    const iconResult = applyPath(storedIconPath, removeIcon, parsed.data.iconUrl ?? undefined);
    const backgroundFrontResult = applyPath(
      storedBackgroundFrontPath,
      removeBackgroundFront,
      parsed.data.employeeCardBackgroundUrl ?? undefined,
    );
    const backgroundBackResult = applyPath(
      storedBackgroundBackPath,
      removeBackgroundBack,
      parsed.data.employeeCardBackgroundBackUrl ?? undefined,
    );

    if (logoResult !== undefined) {
      data.logoUrl = normalizeAssetPath(logoResult);
    } else if (parsed.data.logoUrl !== undefined) {
      data.logoUrl = normalizeAssetPath(parsed.data.logoUrl || null);
    }
    if (iconResult !== undefined) {
      data.iconUrl = normalizeAssetPath(iconResult);
    } else if (parsed.data.iconUrl !== undefined) {
      data.iconUrl = normalizeAssetPath(parsed.data.iconUrl || null);
    }
    if (backgroundFrontResult !== undefined) {
      data.employeeCardBackgroundUrl = normalizeAssetPath(backgroundFrontResult);
    }
    if (backgroundBackResult !== undefined) {
      data.employeeCardBackgroundBackUrl = normalizeAssetPath(backgroundBackResult);
    }

    const updated = await prisma.appSetting.update({
      where: { id: "singleton" },
      data,
    });

    const filesToDelete: Array<string> = [];
    if (logoFile && current?.logoUrl && current.logoUrl !== logoResult) {
      filesToDelete.push(current.logoUrl);
    }
    if (removeLogo && current?.logoUrl) {
      filesToDelete.push(current.logoUrl);
    }
    if (iconFile && current?.iconUrl && current.iconUrl !== iconResult) {
      filesToDelete.push(current.iconUrl);
    }
    if (removeIcon && current?.iconUrl) {
      filesToDelete.push(current.iconUrl);
    }
    if (
      backgroundFrontFile &&
      current?.employeeCardBackgroundUrl &&
      current.employeeCardBackgroundUrl !== backgroundFrontResult
    ) {
      filesToDelete.push(current.employeeCardBackgroundUrl);
    }
    if (removeBackgroundFront && current?.employeeCardBackgroundUrl) {
      filesToDelete.push(current.employeeCardBackgroundUrl);
    }
    if (
      backgroundBackFile &&
      current?.employeeCardBackgroundBackUrl &&
      current.employeeCardBackgroundBackUrl !== backgroundBackResult
    ) {
      filesToDelete.push(current.employeeCardBackgroundBackUrl);
    }
    if (removeBackgroundBack && current?.employeeCardBackgroundBackUrl) {
      filesToDelete.push(current.employeeCardBackgroundBackUrl);
    }

    await Promise.all(
      filesToDelete.map(async (relativePath) => {
        if (!relativePath.startsWith("/uploads/branding/")) return;
        const filePath = path.join(UPLOADS_ROOT, relativePath.replace(/^\/uploads\//, ""));
        try {
          await fsPromises.unlink(filePath);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            console.error("Failed to remove old branding asset", error);
          }
        }
      }),
    );

    const formatted = await appendAdminAccount(formatSettingsResponse(updated, req), req);

    return res.json(formatted);
  },
);

router.put("/admin", async (req, res) => {
  const authReq = req as AuthenticatedRequest;
  if (!requireAdmin(authReq, res)) return;

  const parsed = adminUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload", errors: parsed.error.issues });
  }

  const userId = authReq.user?.sub;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    return res.status(404).json({ message: "Admin user not found" });
  }

  if (parsed.data.username !== target.username) {
    const usernameExists = await prisma.user.findUnique({
      where: { username: parsed.data.username },
      select: { id: true },
    });
    if (usernameExists && usernameExists.id !== userId) {
      return res.status(409).json({ message: "Username already in use" });
    }
  }

  const updateData: Record<string, unknown> = {
    username: parsed.data.username,
  };

  if (parsed.data.fullName !== undefined) {
    updateData.fullName =
      parsed.data.fullName && parsed.data.fullName.trim().length
        ? parsed.data.fullName
        : null;
  }

  if (parsed.data.password) {
    updateData.passwordHash = await hashPassword(parsed.data.password);
  }

  await prisma.user.update({
    where: { id: userId },
    data: updateData,
  });

  const adminAccount = {
    username: parsed.data.username,
    fullName:
      parsed.data.fullName && parsed.data.fullName.trim().length
        ? parsed.data.fullName
        : target.fullName,
  };

  return res.json({
    message: "Admin credentials updated",
    adminAccount,
  });
});

router.get("/database/export", async (req, res) => {
  const authReq = req as AuthenticatedRequest;
  if (!requireAdmin(authReq, res)) return;

  try {
    await fsPromises.access(DATABASE_PATH, fs.constants.R_OK);
  } catch {
    return res.status(404).json({ message: "Database file not found" });
  }

  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const fileName = `rck_employee_system-${timestamp}.db`;
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

  const stream = fs.createReadStream(DATABASE_PATH);
  stream.on("error", (error) => {
    console.error("Failed to stream database export", error);
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to export database" });
    } else {
      res.end();
    }
  });
  stream.pipe(res);
});

router.post(
  "/database/import",
  databaseUpload.single("database"),
  async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (!requireAdmin(authReq, res)) {
      if (req.file) {
        void fsPromises.unlink(req.file.path).catch(() => undefined);
      }
      return;
    }

    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: "File database tidak ditemukan pada permintaan" });
    }

    const fileSizeMb = file.size / (1024 * 1024);
    if (fileSizeMb > 100) {
      void fsPromises.unlink(file.path).catch(() => undefined);
      return res.status(400).json({ message: "Ukuran file database terlalu besar" });
    }

    try {
      ensureDir(DATA_DIR);
      ensureDir(BACKUP_DIR);

      try {
        await prisma.$disconnect();
      } catch (error) {
        console.warn("Failed to disconnect Prisma before import", error);
      }

      const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
      if (fs.existsSync(DATABASE_PATH)) {
        const backupPath = path.join(BACKUP_DIR, `rck_employee_system-${timestamp}.bak`);
        await fsPromises.copyFile(DATABASE_PATH, backupPath);
      }

      await fsPromises.copyFile(file.path, DATABASE_PATH);
      await fsPromises.chmod(DATABASE_PATH, 0o660).catch(() => undefined);

      try {
        await prisma.$connect();
      } catch (error) {
        console.error("Failed to reconnect Prisma after import", error);
      }

      return res.json({ message: "Database berhasil diimpor" });
    } catch (error) {
      console.error("Failed to import database", error);
      return res.status(500).json({ message: "Gagal mengimpor database" });
    } finally {
      void fsPromises.unlink(file.path).catch(() => undefined);
    }
  },
);

const formatSettingsResponse = (
  settings: Awaited<ReturnType<typeof prisma.appSetting.findUnique>>,
  req: Request,
) => {
  if (!settings) return null;
  const hostHeader = req.get("host") ?? "";
  const forwardedProto = req.get("x-forwarded-proto");
  const protocolCandidate = forwardedProto?.split(",")[0]?.trim() || req.protocol;
  const effectiveProtocol = protocolCandidate === "http" ? "https" : protocolCandidate;
  const inferredBaseUrl = `${effectiveProtocol}://${hostHeader}`;
  const normalizeBaseUrl = (value: string) =>
    value.replace(/\/api\/?$/i, "").replace(/\/$/, "");
  const uploadsBaseUrl = normalizeBaseUrl(
    config.publicUploadsUrl ?? config.publicApiUrl ?? inferredBaseUrl,
  );
  const baseUrl = normalizeBaseUrl(config.publicApiUrl ?? inferredBaseUrl);
  const hostName = hostHeader.split(":")[0] ?? hostHeader;
  const buildAbsoluteAssetUrl = (pathname: string, search = "", hash = "") => {
    const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
    return new URL(
      `${normalizedPath}${search}${hash}`,
      `${uploadsBaseUrl}/`,
    ).toString();
  };
  const toAbsolute = (value: string | null | undefined) => {
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        if (url.pathname.startsWith("/uploads/")) {
          return buildAbsoluteAssetUrl(url.pathname, url.search, url.hash);
        }
        const sameHost =
          url.hostname === hostName ||
          url.host === hostHeader;
        if (sameHost) {
          url.protocol = `${effectiveProtocol}:`;
          url.host = hostHeader;
        }
        return url.toString();
      } catch {
        return value;
      }
    }
    if (value.startsWith("/uploads/")) {
      return buildAbsoluteAssetUrl(value);
    }
    try {
      const url = new URL(value.startsWith("/") ? value : `/${value}`, `${baseUrl}/`);
      return url.toString();
    } catch {
      if (value.startsWith("/")) return `${baseUrl}${value}`;
      return `${baseUrl}/${value}`;
    }
  };

  return {
    ...settings,
    logoUrl: toAbsolute(settings.logoUrl),
    iconUrl: toAbsolute(settings.iconUrl),
    employeeCardBackgroundUrl: toAbsolute(settings.employeeCardBackgroundUrl),
    employeeCardBackgroundBackUrl: toAbsolute(settings.employeeCardBackgroundBackUrl),
    employeeCardVisibleFields: Array.isArray(settings.employeeCardVisibleFields)
      ? settings.employeeCardVisibleFields.filter((item): item is string => typeof item === "string")
      : null,
    employeeCardOrientation: settings.employeeCardOrientation,
  };
};

export const settingsRouter = router;

const appendAdminAccount = async (
  settings: ReturnType<typeof formatSettingsResponse>,
  req: Request,
) => {
  const authReq = req as AuthenticatedRequest;
  const userId = authReq.user?.sub;
  if (!userId) {
    return {
      ...settings,
      adminAccount: null,
    };
  }

  const admin = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, fullName: true },
  });

  return {
    ...settings,
    adminAccount: admin
      ? {
          username: admin.username,
          fullName: admin.fullName,
        }
      : null,
  };
};
