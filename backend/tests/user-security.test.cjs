const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

test("user management, session revocation, TOTP and one-use recovery on an isolated database", async (t) => {
  const originalNow = Date.now;
  const fixedNow = originalNow();
  Date.now = () => fixedNow;
  const dir = mkdtempSync(path.join(tmpdir(), "rck-security-"));
  Object.assign(process.env, {
    DATABASE_URL: `file:${path.join(dir, "test.db")}`,
    DATABASE_PROVIDER: "sqlite",
    JWT_SECRET: "local-test-only-secret-not-used-in-production",
    ADMIN_DEFAULT_USERNAME: "admin-test",
    ADMIN_DEFAULT_PASSWORD: "AdminTestPassword1!",
    SESSION_COOKIE_SECURE: "false",
    CLIENT_ORIGIN: "http://127.0.0.1",
  });
  writeFileSync(path.join(dir, "test.db"), "");
  const push = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "db", "push", "--skip-generate"],
    { cwd: path.join(__dirname, ".."), env: process.env, encoding: "utf8" },
  );
  assert.equal(push.status, 0, push.stderr);
  const { createApp } = require("../dist/app");
  const { prisma } = require("../dist/lib/prisma");
  const { ensureDefaultAdmin } = require("../dist/services/bootstrapService");
  const { createTotp } = require("../dist/services/accountSecurity");
  await ensureDefaultAdmin();
  const server = createApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (route, method = "GET", body, cookie = "") => {
    const r = await fetch(base + route, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    return {
      status: r.status,
      data: text ? JSON.parse(text) : null,
      cookie: r.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; "),
    };
  };
  const pass = process.env.ADMIN_DEFAULT_PASSWORD;
  const login = (username, password, code) =>
    call("/auth/login", "POST", { username, password, code });
  try {
    await t.test("favicon uses uploaded icon before login without exposing settings", async () => {
      await prisma.appSetting.create({ data: {
        id: "singleton", iconUrl: "/uploads/branding/icon-synthetic.png",
        logoUrl: "/uploads/branding/logo-synthetic.png", directorName: "Synthetic private setting",
      } });
      let response = await fetch(base + "/branding/icon", { redirect: "manual" });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get("location"), "/uploads/branding/icon-synthetic.png");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal((await call("/settings")).status, 401);
      await prisma.appSetting.update({ where: { id: "singleton" }, data: { iconUrl: null } });
      response = await fetch(base + "/branding/icon", { redirect: "manual" });
      assert.equal(response.headers.get("location"), "/uploads/branding/logo-synthetic.png");
      await prisma.appSetting.update({ where: { id: "singleton" }, data: {
        iconUrl: "https://untrusted.example/private-image.png", logoUrl: null,
      } });
      response = await fetch(base + "/branding/icon", { redirect: "manual" });
      assert.equal(response.status, 204);
      assert.equal(response.headers.get("location"), null);
      await prisma.appSetting.update({ where: { id: "singleton" }, data: { iconUrl: null } });
    });
    const admin = await login("admin-test", pass);
    assert.equal(admin.status, 200);
    const adminCookie = admin.cookie;
    const adminId = admin.data.user.id;
    await t.test("unauthenticated management denied", async () =>
      assert.equal((await call("/users")).status, 401),
    );
    const payload = {
      username: "hrd-test",
      email: "hrd@example.test",
      fullName: "HRD Test",
      role: "HRD",
      password: "HrdTestPassword1!",
      currentPassword: pass,
    };
    let target;
    await t.test("create user with email; never expose secrets", async () => {
      const r = await call("/users", "POST", payload, adminCookie);
      assert.equal(r.status, 201);
      target = r.data;
      assert.equal(target.email, payload.email);
      assert.equal(target.passwordHash, undefined);
      assert.equal(target.twoFactorSecret, undefined);
    });
    await t.test("duplicate email rejected", async () =>
      assert.equal(
        (
          await call(
            "/users",
            "POST",
            { ...payload, username: "other-test" },
            adminCookie,
          )
        ).status,
        409,
      ),
    );
    let hrd = await login(target.username, payload.password);
    const oldHrdCookie = hrd.cookie;
    await t.test(
      "HRD cannot list/create users or elevate own role",
      async () => {
        assert.equal(
          (await call("/users", "GET", undefined, hrd.cookie)).status,
          403,
        );
        assert.equal(
          (await call("/users", "POST", payload, hrd.cookie)).status,
          403,
        );
        assert.equal(
          (
            await call(
              `/users/${target.id}`,
              "PUT",
              { ...payload, role: "ADMIN", currentPassword: payload.password },
              hrd.cookie,
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "current password required; last admin and self deletion protected",
      async () => {
        assert.equal(
          (
            await call(
              `/users/${target.id}`,
              "PUT",
              { ...payload, currentPassword: "wrong" },
              adminCookie,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await call(
              `/users/${adminId}`,
              "DELETE",
              { currentPassword: pass },
              adminCookie,
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await call(
              `/users/${adminId}`,
              "PUT",
              { ...payload, username: "admin-test", email: "", role: "HRD" },
              adminCookie,
            )
          ).status,
          409,
        );
      },
    );
    await t.test(
      "password update revokes existing access and refresh sessions",
      async () => {
        const r = await call(
          `/users/${target.id}`,
          "PUT",
          { ...payload, password: "NewHrdPassword1!" },
          adminCookie,
        );
        assert.equal(r.status, 200);
        assert.equal(
          (await call("/auth/me", "GET", undefined, oldHrdCookie)).status,
          401,
        );
        assert.equal(
          (await call("/auth/refresh", "POST", {}, oldHrdCookie)).status,
          401,
        );
        assert.equal(
          (await login(target.username, payload.password)).status,
          401,
        );
      },
    );
    hrd = await login(target.username, "NewHrdPassword1!");
    const proof = { currentPassword: "NewHrdPassword1!" };
    let setup, codes;
    await t.test(
      "2FA enrollment requires password and confirmed authenticator code",
      async () => {
        assert.equal(
          (
            await call(
              "/users/me/2fa/setup",
              "POST",
              { currentPassword: "wrong" },
              hrd.cookie,
            )
          ).status,
          403,
        );
        setup = (await call("/users/me/2fa/setup", "POST", proof, hrd.cookie))
          .data;
        assert.match(setup.uri, /^otpauth:\/\/totp\//);
        assert.equal(
          (await prisma.user.findUnique({ where: { id: target.id } }))
            .twoFactorEnabled,
          false,
        );
        assert.equal(
          (
            await call(
              "/users/me/2fa/enable",
              "POST",
              { ...proof, code: "invalid" },
              hrd.cookie,
            )
          ).status,
          400,
        );
        await prisma.user.update({
          where: { id: target.id },
          data: { twoFactorPendingExpiresAt: new Date(0) },
        });
        assert.equal(
          (
            await call(
              "/users/me/2fa/enable",
              "POST",
              { ...proof, code: createTotp("", setup.secret).generate() },
              hrd.cookie,
            )
          ).status,
          409,
        );
        setup = (await call("/users/me/2fa/setup", "POST", proof, hrd.cookie))
          .data;
        const r = await call(
          "/users/me/2fa/enable",
          "POST",
          { ...proof, code: createTotp("", setup.secret).generate() },
          hrd.cookie,
        );
        assert.equal(r.status, 200);
        codes = r.data.recoveryCodes;
        assert.equal(codes.length, 8);
        const stored = await prisma.user.findUnique({
          where: { id: target.id },
        });
        assert.notEqual(stored.twoFactorSecret, setup.secret);
        assert(!stored.twoFactorRecoveryHashes.includes(codes[0]));
        assert.equal(
          (await call("/auth/me", "GET", undefined, hrd.cookie)).status,
          401,
        );
      },
    );
    await t.test(
      "2FA challenge issues no session; rejects OTP replay and single-use recovery replay",
      async () => {
        const challenge = await login(target.username, proof.currentPassword);
        assert.equal(challenge.data.requiresTwoFactor, true);
        assert.equal(challenge.cookie, "");
        assert.equal(
          (
            await login(
              target.username,
              proof.currentPassword,
              createTotp("", setup.secret).generate(),
            )
          ).status,
          401,
        );
        await prisma.user.update({
          where: { id: target.id },
          data: { twoFactorLastCounter: -1 },
        });
        assert.equal(
          (
            await login(
              target.username,
              proof.currentPassword,
              createTotp("", setup.secret).generate(),
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await login(
              target.username,
              proof.currentPassword,
              createTotp("", setup.secret).generate(),
            )
          ).status,
          401,
        );
        hrd = await login(target.username, proof.currentPassword, codes[0]);
        assert.equal(hrd.status, 200);
        assert.equal(
          (await login(target.username, proof.currentPassword, codes[0]))
            .status,
          401,
        );
        assert.equal(
          (
            await call(
              "/users/me/2fa/disable",
              "POST",
              { ...proof, code: "invalid" },
              hrd.cookie,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await call(
              "/users/me/2fa/disable",
              "POST",
              { ...proof, code: codes[1] },
              hrd.cookie,
            )
          ).status,
          204,
        );
        assert.equal(
          (await call("/auth/me", "GET", undefined, hrd.cookie)).status,
          401,
        );
        assert.equal(
          (await login(target.username, proof.currentPassword)).status,
          200,
        );
      },
    );
    await t.test(
      "deleting a login preserves signed contracts and revokes sessions",
      async () => {
        const employee = await prisma.employee.create({
          data: {
            fullName: "Synthetic Employee",
            birthPlace: "Test",
            birthDate: new Date("1990-01-01"),
            phoneNumber: "000",
            nationalId: "synthetic-id",
            familyCardNumber: "synthetic-family",
            maritalStatus: "SINGLE",
            startDate: new Date(),
            motherMaidenName: "Test",
            postalCode: "00000",
          },
        });
        const position = await prisma.position.create({
          data: { title: "Test Position" },
        });
        const contract = await prisma.contract.create({
          data: {
            contractCode: "TEST-ONLY",
            employeeId: employee.id,
            positionId: position.id,
            signedByUserId: target.id,
            startDate: new Date(),
            endDate: new Date(),
          },
        });
        const before = await login(target.username, proof.currentPassword);
        assert.equal(
          (
            await call(
              `/users/${target.id}`,
              "DELETE",
              { currentPassword: pass },
              adminCookie,
            )
          ).status,
          204,
        );
        assert.equal(
          (await prisma.contract.findUnique({ where: { id: contract.id } }))
            .signedByUserId,
          null,
        );
        assert.equal(
          (await call("/auth/me", "GET", undefined, before.cookie)).status,
          401,
        );
      },
    );
    await t.test(
      "renaming bootstrap admin does not recreate default login; old admin endpoint disabled",
      async () => {
        assert.equal(
          (await call("/settings/admin", "PUT", {}, adminCookie)).status,
          410,
        );
        await prisma.user.update({
          where: { id: adminId },
          data: { username: "renamed-admin" },
        });
        await ensureDefaultAdmin();
        assert.equal(await prisma.user.count(), 1);
      },
    );
    await t.test(
      "additive migration upgrades a populated old schema and is repeatable",
      async () => {
        const oldPath = path.join(dir, "old.db");
        writeFileSync(oldPath, "");
        const { PrismaClient } = require("@prisma/client");
        const old = new PrismaClient({ datasourceUrl: "file:" + oldPath });
        await old.$executeRawUnsafe(
          'CREATE TABLE "User" (id TEXT PRIMARY KEY, username TEXT, passwordHash TEXT)',
        );
        await old.$executeRawUnsafe(
          'CREATE TABLE "AppSetting" (id TEXT PRIMARY KEY)',
        );
        await old.$executeRawUnsafe(
          `INSERT INTO "User" VALUES ('existing-id', 'existing-user', 'preserved-hash')`,
        );
        for (let i = 0; i < 2; i++) {
          const result = spawnSync(
            process.execPath,
            ["scripts/migrate-user-security.js"],
            {
              cwd: path.join(__dirname, ".."),
              env: { ...process.env, DATABASE_URL: "file:" + oldPath },
              encoding: "utf8",
            },
          );
          assert.equal(result.status, 0, result.stderr);
        }
        const rows = await old.$queryRawUnsafe(
          'SELECT id, passwordHash, authVersion, twoFactorEnabled FROM "User"',
        );
        assert.equal(rows[0].passwordHash, "preserved-hash");
        assert.equal(Number(rows[0].authVersion), 0);
        assert.equal(Number(rows[0].twoFactorEnabled), 0);
        await old.$disconnect();
      },
    );
    await t.test("readiness checks database and maintenance blocks API writes", async () => {
      const readyResponse = await fetch(base.replace(/\/api$/, "") + "/health/ready");
      assert.equal(readyResponse.status, 200);
      assert.equal((await readyResponse.json()).status, "ok");
      const marker = path.join(process.cwd(), ".deployment-maintenance");
      writeFileSync(marker, "synthetic-test-only");
      try {
        assert.equal((await call("/users", "POST", payload, adminCookie)).status, 503);
        assert.equal((await fetch(base.replace(/\/api$/, "") + "/health/ready")).status, 200);
      } finally { rmSync(marker); }
    });
    await t.test("login brute force is throttled per account", async () => {
      let response;
      for (let i = 0; i < 21; i++)
        response = await login("rate-limit-test", "wrong-password");
      assert.equal(response.status, 429);
    });
  } finally {
    Date.now = originalNow;
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  }
});
