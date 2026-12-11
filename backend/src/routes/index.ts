import { Router } from "express";
import { authRouter } from "./auth";
import { employeesRouter } from "./employees";
import { positionsRouter } from "./positions";
import { contractsRouter } from "./contracts";
import { salarySlipsRouter } from "./salarySlips";
import { attendanceRouter } from "./attendance";
import { settingsRouter } from "./settings";

import { usersRouter } from "./users";

const router = Router();
router.use("/users", usersRouter);

router.use("/auth", authRouter);
router.use("/employees", employeesRouter);
router.use("/positions", positionsRouter);
router.use("/contracts", contractsRouter);
router.use("/salary-slips", salarySlipsRouter);
router.use("/attendance", attendanceRouter);
router.use("/settings", settingsRouter);

export const apiRouter = router;
