import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env, validateProductionEnv } from "./config/env.js";
import { prisma } from "./db/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/security.js";
import { adminRouter } from "./routes/admin.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { developersRouter } from "./routes/developers.routes.js";
import { engagementRouter } from "./routes/engagement.routes.js";
import { projectsRouter } from "./routes/projects.routes.js";
import { propertiesRouter } from "./routes/properties.routes.js";
import { uploadsRouter } from "./routes/uploads.routes.js";

export function createApp(): Express {
  validateProductionEnv();

  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: env.frontendOrigins,
      credentials: true,
    }),
  );

  // Serve validated local media uploads with strict content-type headers
  app.use(
    "/uploads",
    (_req, res, next) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      next();
    },
    express.static(env.uploadsDir),
  );

  app.use(express.json({ limit: "8mb" }));
  if (!env.isTest) {
    app.use(morgan("dev"));
  }

  app.get("/api/health", async (_req, res) => {
    if (!prisma) {
      res.status(503).json({ success: false, data: { status: "unavailable", database: "not-configured" } });
      return;
    }
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        data: {
          status: "ok",
          database: "connected",
          timestamp: new Date().toISOString(),
        },
      });
    } catch {
      res.status(503).json({ success: false, data: { status: "degraded", database: "unreachable" } });
    }
  });

  app.use("/api", (req, res, next) => {
    if (!prisma && req.path !== "/health") {
      res.status(503).json({
        success: false,
        error: "Database is not configured. Set DATABASE_URL to enable application data.",
      });
      return;
    }
    next();
  });

  app.use("/api", authRouter);
  app.use("/api", uploadsRouter);
  app.use("/api", developersRouter);
  app.use("/api", projectsRouter);
  app.use("/api", propertiesRouter);
  app.use("/api", engagementRouter);
  app.use("/api", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
