import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";
import { logger } from "./utils/helpers.js";

async function startServer(): Promise<void> {
  if (prisma) await prisma.$connect();
  const server = app.listen(env.port, () => {
    console.log(`Estate API listening on http://localhost:${env.port}`);
    if (!prisma) console.warn("DATABASE_URL is not configured; data routes will return HTTP 503.");
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}; shutting down API gracefully`);
    server.close(async () => {
      if (prisma) await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void startServer().catch((error: unknown) => {
  console.error("API startup failed", error);
  process.exitCode = 1;
});
