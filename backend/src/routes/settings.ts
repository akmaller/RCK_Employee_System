import { Router } from "express";
import type { Express, Request } from "express";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import { promises as fsPromises } from "fs";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";

const router = Router();

const UPLOADS_ROOT = path.resolve(__dirname, "..", "..", "uploads");
const BRANDING_DIR = path.join(UPLOADS_ROOT, "branding");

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

router.get("/", async (req, res) => {
  const settings = await prisma.appSetting.findUnique({
    where: { id: "singleton" },
  });

  if (!settings) {
    return res.json(null);
  }

  return res.json(formatSettingsResponse(settings, req));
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
    if (parsed.data.employeeCardBackgroundUrl !== undefined) {
      data.employeeCardBackgroundUrl =
        parsed.data.employeeCardBackgroundUrl || null;
    }
    if (parsed.data.employeeCardBackgroundBackUrl !== undefined) {
      data.employeeCardBackgroundBackUrl =
        parsed.data.employeeCardBackgroundBackUrl || null;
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
      data.logoUrl = logoResult;
    } else if (parsed.data.logoUrl !== undefined) {
      data.logoUrl = parsed.data.logoUrl || null;
    }
    if (iconResult !== undefined) {
      data.iconUrl = iconResult;
    } else if (parsed.data.iconUrl !== undefined) {
      data.iconUrl = parsed.data.iconUrl || null;
    }
    if (backgroundFrontResult !== undefined) {
      data.employeeCardBackgroundUrl = backgroundFrontResult;
    }
    if (backgroundBackResult !== undefined) {
      data.employeeCardBackgroundBackUrl = backgroundBackResult;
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

    const formatted = formatSettingsResponse(updated, req);

    return res.json(formatted);
  },
);

const formatSettingsResponse = (
  settings: Awaited<ReturnType<typeof prisma.appSetting.findUnique>>,
  req: Request,
) => {
  if (!settings) return null;
  const toAbsolute = (value: string | null | undefined) => {
    if (!value) return null;
    if (value.startsWith("http://") || value.startsWith("https://")) return value;
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    if (value.startsWith("/")) return `${baseUrl}${value}`;
    return `${baseUrl}/${value}`;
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
