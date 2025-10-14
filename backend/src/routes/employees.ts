import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { Prisma } from "@prisma/client";
import { authenticate } from "../middleware/auth";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import path from "path";
import fs from "fs";

const router = Router();
const uploadsRoot = path.resolve(process.cwd(), "uploads");
const employeePhotoDir = path.join(uploadsRoot, "employees");
if (!fs.existsSync(employeePhotoDir)) {
  fs.mkdirSync(employeePhotoDir, { recursive: true });
}

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

const photoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(employeePhotoDir)) {
      fs.mkdirSync(employeePhotoDir, { recursive: true });
    }
    cb(null, employeePhotoDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const photoUpload = multer({
  storage: photoStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const buildPhotoUrl = (filename: string) => `/uploads/employees/${filename}`;

const resolvePhotoAbsolutePath = (photoUrl: string) => {
  const normalized = photoUrl.replace(/^\/?uploads\//, "");
  return path.join(uploadsRoot, normalized);
};

const childSchema = z.object({
  name: z.string().min(1),
  birthDate: z.string().optional(),
});

const employeeSchema = z
  .object({
    fullName: z.string().min(1),
    birthPlace: z.string().min(1),
    birthDate: z.string(),
    phoneNumber: z.string().min(6),
    email: z.string().email().optional().or(z.literal("")),
    nationalId: z.string().min(5),
    familyCardNumber: z.string().min(5),
    maritalStatus: z.enum(["SINGLE", "MARRIED"]),
    spouseName: z.string().optional(),
    children: z.array(childSchema).optional(),
    startDate: z.string(),
    motherMaidenName: z.string().min(1),
    bloodType: z.string().optional(),
    postalCode: z.string().min(3),
    address: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.maritalStatus === "MARRIED" && !value.spouseName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Nama pasangan wajib diisi untuk status menikah",
        path: ["spouseName"],
      });
    }
  });

router.use(authenticate());

const safeParseJson = (value: string | null): unknown => {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
};

const toDateOnly = (value: Date): string =>
  value.toISOString().split("T")[0];

const normalizeEmployeePayload = (body: Record<string, unknown>) => {
  const normalized: Record<string, unknown> = { ...body };

  if (typeof normalized.children === "string" && normalized.children.length > 0) {
    try {
      normalized.children = JSON.parse(normalized.children as string);
    } catch {
      normalized.children = undefined;
    }
  }

  const optionalFields = ["email", "spouseName", "bloodType", "address"];
  optionalFields.forEach((field) => {
    if (normalized[field] === "") {
      normalized[field] = undefined;
    }
  });

  return normalized;
};

router.get("/", async (_req, res) => {
  const employees = await prisma.employee.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      position: true,
      contracts: {
        orderBy: [
          { startDate: "desc" },
          { createdAt: "desc" },
        ],
        take: 1,
        include: {
          position: true,
        },
      },
    },
  });
  const transformed = employees.map((employee: (typeof employees)[number]) => {
    const [latestContract] = employee.contracts;
    const { contracts, ...rest } = employee;
    return {
      ...rest,
      children: safeParseJson(employee.children),
      activeContract: latestContract
        ? {
            id: latestContract.id,
            positionId: latestContract.positionId,
            positionTitle: latestContract.position?.title ?? null,
            startDate: latestContract.startDate,
            endDate: latestContract.endDate,
          }
        : null,
    };
  });
  return res.json(transformed);
});

router.get("/export", async (_req, res) => {
  const employees = await prisma.employee.findMany({
    orderBy: { fullName: "asc" },
    include: {
      position: true,
      contracts: {
        orderBy: [
          { startDate: "desc" },
          { createdAt: "desc" },
        ],
        take: 1,
        include: { position: true },
      },
    },
  });

  const rows = employees.map((employee) => ({
    fullName: employee.fullName,
    birthPlace: employee.birthPlace,
    birthDate: toDateOnly(employee.birthDate),
    phoneNumber: employee.phoneNumber,
    email: employee.email ?? "",
    nationalId: employee.nationalId,
    familyCardNumber: employee.familyCardNumber,
    maritalStatus: employee.maritalStatus,
    spouseName: employee.spouseName ?? "",
    children: employee.children ?? "[]",
    startDate: toDateOnly(employee.startDate),
    motherMaidenName: employee.motherMaidenName,
    bloodType: employee.bloodType ?? "",
    postalCode: employee.postalCode,
    address: employee.address ?? "",
    positionId: employee.positionId ?? "",
    positionTitle: employee.position?.title ?? "",
    activeContractPositionTitle: employee.contracts[0]?.position?.title ?? "",
  }));

  const parser = new Json2CsvParser({
    fields: [
      "fullName",
      "birthPlace",
      "birthDate",
      "phoneNumber",
      "email",
      "nationalId",
      "familyCardNumber",
      "maritalStatus",
      "spouseName",
      "children",
      "startDate",
      "motherMaidenName",
      "bloodType",
      "postalCode",
      "address",
      "positionId",
      "positionTitle",
      "activeContractPositionTitle",
    ],
    withBOM: true,
  });

  const csv = parser.parse(rows);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="employees-${new Date().toISOString().slice(0, 10)}.csv"`,
  );
  return res.send(csv);
});

router.post(
  "/import",
  csvUpload.single("file"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        message: "File CSV tidak ditemukan. Gunakan form-data field bernama `file`.",
      });
    }

    let records: Record<string, string>[];
    try {
      records = parse(req.file.buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
      }) as Record<string, string>[];
    } catch (error) {
      return res.status(400).json({
        message: "Format CSV tidak valid",
        detail: (error as Error).message,
      });
    }

    const summary = {
      total: records.length,
      imported: 0,
      failed: 0,
      errors: [] as Array<{ row: number; error: string }>,
    };

    for (let index = 0; index < records.length; index += 1) {
      const row = records[index];
      const rowNumber = index + 2;
      try {
        const maritalStatusRaw = (row.maritalStatus || "SINGLE").toUpperCase();
        if (!["SINGLE", "MARRIED"].includes(maritalStatusRaw)) {
          throw new Error("Kolom maritalStatus harus bernilai SINGLE atau MARRIED");
        }

        let childrenData: Array<{ name: string; birthDate?: string }> | undefined;
        if (row.children) {
          try {
            const parsedChildren = JSON.parse(row.children);
            if (
              Array.isArray(parsedChildren) &&
              parsedChildren.every(
                (child) => typeof child.name === "string" && child.name.length > 0,
              )
            ) {
              childrenData = parsedChildren;
            } else {
              throw new Error();
            }
          } catch {
            throw new Error(
              "Kolom children harus berupa JSON array. Contoh: [{\"name\":\"Anak 1\",\"birthDate\":\"2015-01-01\"}]",
            );
          }
        }

        const normalized = {
          fullName: row.fullName,
          birthPlace: row.birthPlace,
          birthDate: row.birthDate,
          phoneNumber: row.phoneNumber,
          email: row.email || undefined,
          nationalId: row.nationalId,
          familyCardNumber: row.familyCardNumber,
          maritalStatus: maritalStatusRaw,
          spouseName: row.spouseName || undefined,
          children: childrenData,
          startDate: row.startDate,
          motherMaidenName: row.motherMaidenName,
          bloodType: row.bloodType || undefined,
          postalCode: row.postalCode,
          address: row.address || undefined,
        };

        const parsedData = employeeSchema.safeParse(normalized);
        if (!parsedData.success) {
          const message = parsedData.error.issues
            .map((issue) => `${issue.path.join(".") || "field"}: ${issue.message}`)
            .join("; ");
          throw new Error(message);
        }

        await prisma.employee.create({
          data: {
            fullName: parsedData.data.fullName,
            birthPlace: parsedData.data.birthPlace,
            birthDate: new Date(parsedData.data.birthDate),
            phoneNumber: parsedData.data.phoneNumber,
            email: parsedData.data.email || null,
            nationalId: parsedData.data.nationalId,
            familyCardNumber: parsedData.data.familyCardNumber,
            maritalStatus: parsedData.data.maritalStatus,
            spouseName: parsedData.data.spouseName,
            children: parsedData.data.children
              ? JSON.stringify(parsedData.data.children)
              : null,
            startDate: new Date(parsedData.data.startDate),
            motherMaidenName: parsedData.data.motherMaidenName,
            bloodType: parsedData.data.bloodType,
            postalCode: parsedData.data.postalCode,
            address: parsedData.data.address,
            positionId: null,
          },
        });

        summary.imported += 1;
      } catch (error) {
        summary.failed += 1;
        let message = (error as Error).message;
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2002") {
            message = "Data duplikat (email, NIK, atau No KK sudah terdaftar).";
          }
        }
        summary.errors.push({ row: rowNumber, error: message });
      }
    }

    return res
      .status(summary.failed > 0 ? 207 : 200)
      .json(summary);
  },
);

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      position: true,
      contracts: {
        orderBy: { createdAt: "desc" },
      },
      salarySlips: {
        orderBy: { periodStart: "desc" },
      },
      attendanceRecords: {
        orderBy: { date: "desc" },
      },
    },
  });

  if (!employee) {
    return res.status(404).json({ message: "Employee not found" });
  }

  const response = {
    ...employee,
    children: safeParseJson(employee.children),
    salarySlips: employee.salarySlips.map((slip: (typeof employee.salarySlips)[number]) => ({
      ...slip,
      additionalInfo: slip.additionalInfo ? safeParseJson(slip.additionalInfo) : [],
    })),
  };

  return res.json(response);
});

router.post(
  "/",
  photoUpload.single("photo"),
  async (req, res) => {
    const normalizedBody = normalizeEmployeePayload(req.body);
    const parsed = employeeSchema.safeParse(normalizedBody);

    if (!parsed.success) {
      if (req.file) {
        fs.unlink(req.file.path, () => undefined);
      }
      return res
        .status(400)
        .json({ message: "Invalid payload", errors: parsed.error.issues });
    }

    const data = parsed.data;
    let photoUrl: string | null = null;

    if (req.file) {
      if (!req.file.mimetype.startsWith("image/")) {
        fs.unlink(req.file.path, () => undefined);
        return res.status(400).json({
          message: "Foto pegawai harus berupa file gambar (JPEG, PNG, WebP, atau GIF).",
        });
      }
      photoUrl = buildPhotoUrl(req.file.filename);
    }

    const created = await prisma.employee.create({
      data: {
        fullName: data.fullName,
        birthPlace: data.birthPlace,
        birthDate: new Date(data.birthDate),
        phoneNumber: data.phoneNumber,
        email: data.email || null,
        nationalId: data.nationalId,
        familyCardNumber: data.familyCardNumber,
        maritalStatus: data.maritalStatus,
        spouseName: data.spouseName,
        children: data.children ? JSON.stringify(data.children) : null,
        startDate: new Date(data.startDate),
        motherMaidenName: data.motherMaidenName,
        bloodType: data.bloodType,
        postalCode: data.postalCode,
        address: data.address,
        positionId: null,
        photoUrl,
      },
      include: {
        position: true,
      },
    });

    return res.status(201).json(created);
  },
);

router.put(
  "/:id",
  photoUpload.single("photo"),
  async (req, res) => {
    const { id } = req.params;
    const normalizedBody = normalizeEmployeePayload(req.body);
    const parsed = employeeSchema.partial().safeParse(normalizedBody);

    if (!parsed.success) {
      if (req.file) {
        fs.unlink(req.file.path, () => undefined);
      }
      return res
        .status(400)
        .json({ message: "Invalid payload", errors: parsed.error.issues });
    }

    const existing = await prisma.employee.findUnique({ where: { id } });

    if (!existing) {
      if (req.file) {
        fs.unlink(req.file.path, () => undefined);
      }
      return res.status(404).json({ message: "Employee not found" });
    }

    const data = parsed.data;
    let photoUrl = existing.photoUrl ?? null;
    let oldPhotoAbsolutePath: string | null = null;

    if (req.file) {
      if (!req.file.mimetype.startsWith("image/")) {
        fs.unlink(req.file.path, () => undefined);
        return res.status(400).json({
          message: "Foto pegawai harus berupa file gambar (JPEG, PNG, WebP, atau GIF).",
        });
      }

      if (photoUrl) {
        oldPhotoAbsolutePath = resolvePhotoAbsolutePath(photoUrl);
      }
      photoUrl = buildPhotoUrl(req.file.filename);
    }

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        fullName: data.fullName ?? existing.fullName,
        birthPlace: data.birthPlace ?? existing.birthPlace,
        birthDate: data.birthDate ? new Date(data.birthDate) : existing.birthDate,
        phoneNumber: data.phoneNumber ?? existing.phoneNumber,
        email: data.email === undefined ? existing.email : data.email || null,
        nationalId: data.nationalId ?? existing.nationalId,
        familyCardNumber: data.familyCardNumber ?? existing.familyCardNumber,
        maritalStatus: data.maritalStatus ?? existing.maritalStatus,
        spouseName: data.spouseName ?? existing.spouseName,
        children:
          data.children === undefined
            ? existing.children
            : data.children
              ? JSON.stringify(data.children)
              : null,
        startDate: data.startDate ? new Date(data.startDate) : existing.startDate,
        motherMaidenName: data.motherMaidenName ?? existing.motherMaidenName,
        bloodType: data.bloodType ?? existing.bloodType,
        postalCode: data.postalCode ?? existing.postalCode,
        address: data.address ?? existing.address,
        positionId: existing.positionId,
        photoUrl,
      },
      include: {
        position: true,
      },
    });

    if (req.file && oldPhotoAbsolutePath && fs.existsSync(oldPhotoAbsolutePath)) {
      fs.unlink(oldPhotoAbsolutePath, () => undefined);
    }

    return res.json(updated);
  },
);

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  const existing = await prisma.employee.findUnique({
    where: { id },
    select: { photoUrl: true },
  });

  if (!existing) {
    return res.status(404).json({ message: "Employee not found" });
  }

  await prisma.employee.delete({ where: { id } });

  if (existing.photoUrl) {
    const absolutePath = resolvePhotoAbsolutePath(existing.photoUrl);
    if (fs.existsSync(absolutePath)) {
      fs.unlink(absolutePath, () => undefined);
    }
  }

  return res.status(204).send();
});

export const employeesRouter = router;
