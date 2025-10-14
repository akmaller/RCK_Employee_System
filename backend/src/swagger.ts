import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import type { OpenAPIV3 } from "openapi-types";
import { config } from "./config";

const spec: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "RCK Employee System API",
    version: "1.0.0",
    description:
      "Dokumentasi API untuk Sistem Informasi Pegawai RCK. Seluruh endpoint (kecuali login) memakai autentikasi berbasis cookie sesi aman.",
  },
  servers: [
    {
      url: "/api",
      description: "API base path",
    },
  ],
  tags: [
    { name: "Auth", description: "Proses autentikasi dan sesi pengguna" },
    { name: "Employees", description: "Manajemen data pegawai" },
    { name: "Contracts", description: "Manajemen kontrak kerja" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: config.session.cookieName,
      },
    },
    schemas: {
      AuthUser: {
        type: "object",
        required: ["id", "username", "fullName", "role"],
        properties: {
          id: { type: "string", format: "uuid" },
          username: { type: "string" },
          fullName: { type: "string" },
          role: { type: "string", enum: ["ADMIN", "HRD"] },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["username", "password"],
        properties: {
          username: { type: "string", example: "admin" },
          password: { type: "string", example: "secret123" },
        },
      },
      LoginResponse: {
        type: "object",
        required: ["user"],
        properties: {
          user: { $ref: "#/components/schemas/AuthUser" },
        },
      },
      EmployeeChild: {
        type: "object",
        properties: {
          name: { type: "string" },
          birthDate: { type: "string", format: "date" },
        },
      },
      Employee: {
        type: "object",
        required: [
          "id",
          "fullName",
          "birthPlace",
          "birthDate",
          "phoneNumber",
          "nationalId",
          "familyCardNumber",
          "maritalStatus",
          "startDate",
          "motherMaidenName",
          "postalCode",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          fullName: { type: "string" },
          birthPlace: { type: "string" },
          birthDate: { type: "string", format: "date" },
          phoneNumber: { type: "string" },
          email: { type: "string", nullable: true },
          nationalId: { type: "string" },
          familyCardNumber: { type: "string" },
          maritalStatus: { type: "string", enum: ["SINGLE", "MARRIED"] },
          spouseName: { type: "string", nullable: true },
          children: {
            type: "array",
            items: { $ref: "#/components/schemas/EmployeeChild" },
          },
          startDate: { type: "string", format: "date" },
          motherMaidenName: { type: "string" },
          bloodType: { type: "string", nullable: true },
          postalCode: { type: "string" },
          address: { type: "string", nullable: true },
          photoUrl: { type: "string", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      EmployeeCreateInput: {
        type: "object",
        required: [
          "fullName",
          "birthPlace",
          "birthDate",
          "phoneNumber",
          "nationalId",
          "familyCardNumber",
          "maritalStatus",
          "startDate",
          "motherMaidenName",
          "postalCode",
        ],
        properties: {
          fullName: { type: "string" },
          birthPlace: { type: "string" },
          birthDate: { type: "string", format: "date" },
          phoneNumber: { type: "string" },
          email: { type: "string", nullable: true },
          nationalId: { type: "string" },
          familyCardNumber: { type: "string" },
          maritalStatus: { type: "string", enum: ["SINGLE", "MARRIED"] },
          spouseName: { type: "string", nullable: true },
          children: {
            type: "array",
            items: { $ref: "#/components/schemas/EmployeeChild" },
          },
          startDate: { type: "string", format: "date" },
          motherMaidenName: { type: "string" },
          bloodType: { type: "string", nullable: true },
          postalCode: { type: "string" },
          address: { type: "string", nullable: true },
        },
      },
    },
  },
  security: [{ cookieAuth: [] }],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Masuk menggunakan username dan password",
        description:
          "Mengembalikan data pengguna dan menyimpan token sesi aman pada cookie `HttpOnly`.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Autentikasi berhasil",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginResponse" },
              },
            },
          },
          "401": { description: "Username atau password salah" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Mengakhiri sesi aktif",
        responses: {
          "204": { description: "Logout berhasil" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Informasi pengguna saat ini",
        responses: {
          "200": {
            description: "Detail akun",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthUser" },
              },
            },
          },
          "401": { description: "Tidak memiliki sesi yang valid" },
        },
      },
    },
    "/employees": {
      get: {
        tags: ["Employees"],
        summary: "Daftar pegawai",
        responses: {
          "200": {
            description: "Berhasil mengambil data pegawai",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Employee" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Employees"],
        summary: "Tambah pegawai baru",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                allOf: [
                  { $ref: "#/components/schemas/EmployeeCreateInput" },
                  {
                    type: "object",
                    properties: {
                      photo: {
                        type: "string",
                        format: "binary",
                        description: "Foto pegawai (opsional)",
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Pegawai berhasil dibuat",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Employee" },
              },
            },
          },
        },
      },
    },
    "/employees/{id}": {
      get: {
        tags: ["Employees"],
        summary: "Detail pegawai",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Detail pegawai",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Employee" },
              },
            },
          },
          "404": { description: "Pegawai tidak ditemukan" },
        },
      },
      put: {
        tags: ["Employees"],
        summary: "Perbarui pegawai",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: false,
          content: {
            "multipart/form-data": {
              schema: {
                allOf: [
                  {
                    $ref: "#/components/schemas/EmployeeCreateInput",
                  },
                  {
                    type: "object",
                    properties: {
                      photo: {
                        type: "string",
                        format: "binary",
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Data pegawai diperbarui",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Employee" },
              },
            },
          },
          "404": { description: "Pegawai tidak ditemukan" },
        },
      },
      delete: {
        tags: ["Employees"],
        summary: "Hapus pegawai",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "204": { description: "Pegawai dihapus" },
          "404": { description: "Pegawai tidak ditemukan" },
        },
      },
    },
    "/contracts": {
      get: {
        tags: ["Contracts"],
        summary: "Daftar kontrak",
        responses: {
          "200": { description: "Berhasil mengambil kontrak" },
        },
      },
    },
  },
};

const router = Router();
router.use("/", swaggerUi.serve, swaggerUi.setup(spec, { explorer: true }));

export const swaggerRouter = router;
export const swaggerDocument = spec;
