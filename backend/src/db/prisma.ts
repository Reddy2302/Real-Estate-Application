import { PrismaClient } from "@prisma/client";
import type { Response } from "express";
import { env } from "../config/env.js";

export const prisma: PrismaClient | null = env.databaseUrl
  ? new PrismaClient({
      log: env.isProduction ? ["error", "warn"] : ["error"],
    })
  : null;

export function getDatabase(res: Response): PrismaClient | null {
  if (!prisma) {
    res.status(503).json({
      success: false,
      error: "Database is not configured. Set DATABASE_URL to enable application data.",
    });
    return null;
  }
  return prisma;
}
