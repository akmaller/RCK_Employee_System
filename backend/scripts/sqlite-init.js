#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const projectRoot = path.resolve(__dirname, "..");
const { setProvider } = require("./set-prisma-provider.js");

const provider = process.env.DATABASE_PROVIDER || "sqlite";

if (provider.toLowerCase() !== "sqlite") {
  console.error(
    'Perintah "npm run db:init" hanya berlaku untuk SQLite. Set variabel DATABASE_PROVIDER="sqlite" atau gunakan prisma migrate untuk database lain.',
  );
  process.exit(1);
}

const migrationsDir = path.join(projectRoot, "prisma", "migrations");
const databaseDir = path.join(projectRoot, "data");
const databaseFile = path.join(databaseDir, "rck_employee_system.db");

if (!fs.existsSync(migrationsDir)) {
  console.error("Migrations directory not found:", migrationsDir);
  process.exit(1);
}

if (!fs.existsSync(databaseDir)) {
  fs.mkdirSync(databaseDir, { recursive: true });
}

try {
  setProvider("sqlite");
  console.log("Prisma provider diset ke \"sqlite\" untuk inisialisasi SQLite.");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const migrations = fs
  .readdirSync(migrationsDir)
  .filter((entry) => /^\d+/.test(entry))
  .sort((a, b) => a.localeCompare(b))
  .map((dir) => path.join(migrationsDir, dir, "migration.sql"))
  .filter((file) => fs.existsSync(file));

if (migrations.length === 0) {
  console.warn("No migration.sql files found. Nothing to apply.");
  process.exit(0);
}

console.log(`Applying ${migrations.length} SQLite migrations to ${databaseFile}`);

migrations.forEach((file) => {
  const sql = fs.readFileSync(file, "utf8").trim();
  if (!sql) {
    console.log(`Skipping empty migration: ${file}`);
    return;
  }

  console.log(`Running migration: ${path.relative(projectRoot, file)}`);
  const result = spawnSync("sqlite3", [databaseFile, `.read ${file}`], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  if (result.status !== 0) {
    console.error(`Failed to apply migration ${file}`);
    process.exit(result.status ?? 1);
  }
});

console.log("SQLite migrations applied successfully.");
