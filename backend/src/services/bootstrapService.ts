import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { hashPassword } from "../utils/password";

export const ensureDefaultAdmin = async (): Promise<void> => {
  const existing = await prisma.user.findUnique({
    where: { username: config.admin.username },
  });

  if (existing) {
    return;
  }

  const passwordHash = await hashPassword(config.admin.password);
  await prisma.user.create({
    data: {
      username: config.admin.username,
      passwordHash,
      fullName: "Administrator",
      role: "ADMIN",
    },
  });
};

export const syncEmployeePositionsWithContracts = async (): Promise<void> => {
  const records = await prisma.employee.findMany({
    select: {
      id: true,
      positionId: true,
      contracts: {
        orderBy: [
          { startDate: "desc" },
          { createdAt: "desc" },
        ],
        take: 1,
        select: { positionId: true },
      },
    },
  });

  const updates = records.reduce<Array<ReturnType<typeof prisma.employee.update>>>((acc, employee) => {
    const latestPositionId = employee.contracts[0]?.positionId ?? null;
    if (latestPositionId !== (employee.positionId ?? null)) {
      acc.push(
        prisma.employee.update({
          where: { id: employee.id },
          data: { positionId: latestPositionId },
        }),
      );
    }
    return acc;
  }, []);

  if (updates.length > 0) {
    await prisma.$transaction(updates);
  }
};

export const ensureAppSettingExists = async (): Promise<void> => {
  const existing = await prisma.appSetting.findUnique({ where: { id: "singleton" } });
  if (!existing) {
    await prisma.appSetting.create({
      data: {
        id: "singleton",
        applicationName: "RCK Employee System",
        applicationDescription: "Sistem informasi pegawai",
        footerText: "© RCK Human Capital",
        employeeCardOrientation: "LANDSCAPE",
        employeeCardVisibleFields: [
          "fullName",
          "nationalId",
          "position",
          "startDate",
          "bloodType",
        ] as Prisma.JsonArray,
      },
    });
  }
};
