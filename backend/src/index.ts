import { createServer } from "http";
import { createApp } from "./app";
import { config } from "./config";
import { ensureDefaultAdmin, ensureAppSettingExists, syncEmployeePositionsWithContracts } from "./services/bootstrapService";
import { prisma } from "./lib/prisma";

const main = async () => {
  try {
    await ensureDefaultAdmin();
    await ensureAppSettingExists();
    await syncEmployeePositionsWithContracts();

    const app = createApp();
    const server = createServer(app);

    const shutdown = async () => {
      console.log("Shutting down gracefully...");
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

    server.listen(config.port, () => {
      console.log(`Server ready at http://localhost:${config.port}`);
    });
  } catch (error) {
    console.error("Failed to start server", error);
    process.exit(1);
  }
};

void main();
