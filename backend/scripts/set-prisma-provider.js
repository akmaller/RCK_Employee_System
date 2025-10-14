#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const allowedProviders = new Set(["sqlite", "postgresql", "mysql"]);

const schemaPath = path.join(__dirname, "..", "prisma", "schema.prisma");

const setProvider = (provider) => {
  const normalized = provider.toLowerCase();
  if (!allowedProviders.has(normalized)) {
    throw new Error(
      `DATABASE_PROVIDER "${provider}" tidak didukung. Gunakan salah satu dari: ${[
        ...allowedProviders,
      ].join(", ")}`,
    );
  }

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Prisma schema tidak ditemukan di ${schemaPath}`);
  }

  const schemaContent = fs.readFileSync(schemaPath, "utf8");
  const replaced = schemaContent.replace(
    /(datasource\s+db\s*\{[^}]*provider\s*=\s*)"(sqlite|postgresql|mysql)"/s,
    `$1"${normalized}"`,
  );

  if (schemaContent === replaced) {
    const currentMatch = schemaContent.match(
      /datasource\s+db\s*\{[^}]*provider\s*=\s*"([^"]+)"/s,
    );
    if (currentMatch?.[1] === normalized) {
      return normalized;
    }
    throw new Error(
      "Tidak dapat memperbarui provider Prisma. Pastikan baris `provider = \"...\"` ada di schema.prisma`.",
    );
  }

  fs.writeFileSync(schemaPath, replaced);
  return normalized;
};

if (require.main === module) {
  try {
    const provider = process.env.DATABASE_PROVIDER || "sqlite";
    const result = setProvider(provider);
    console.log(`Prisma provider diset ke "${result}"`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { setProvider };
