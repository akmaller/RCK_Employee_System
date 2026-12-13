import { Router } from "express";
import { authRouter } from "./auth";
import { employeesRouter } from "./employees";
import { positionsRouter } from "./positions";
import { contractsRouter } from "./contracts";
import { salarySlipsRouter } from "./salarySlips";
import { attendanceRouter } from "./attendance";
import { settingsRouter } from "./settings";

import { usersRouter } from "./users";
import { prisma } from "../lib/prisma";

const router = Router();
// A browser requests the favicon before a user has logged in. Only expose the
// public uploaded image path; the settings endpoint remains authenticated.
router.get("/branding/icon", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const branding = await prisma.appSetting.findUnique({
    where: { id: "singleton" },
    select: { iconUrl: true, logoUrl: true },
  });
  const asset = branding?.iconUrl || branding?.logoUrl;
  if (asset) {
    try {
      const pathname = new URL(asset, "http://branding.local").pathname;
      if (/^\/uploads\/branding\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(pathname)) {
        return res.redirect(302, pathname);
      }
    } catch { /* No valid uploaded branding asset. */ }
  }
  return res.status(204).end();
});
router.use("/users", usersRouter);

router.use("/auth", authRouter);
router.use("/employees", employeesRouter);
router.use("/positions", positionsRouter);
router.use("/contracts", contractsRouter);
router.use("/salary-slips", salarySlipsRouter);
router.use("/attendance", attendanceRouter);
router.use("/settings", settingsRouter);

export const apiRouter = router;
