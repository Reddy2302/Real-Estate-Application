import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Request } from "express";
import type { z } from "zod";
import { env } from "../config/env.js";

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request";
}

export function pathParam(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export function decimalToNumber(value: Prisma.Decimal | number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  const parsed = Number(value.toString());
  return Number.isFinite(parsed) ? parsed : null;
}

export function isAllowedImageUrl(url: string): boolean {
  if (url.startsWith("/uploads/") || url.startsWith("/developers/")) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return true;
    if (!env.isProduction && parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    if (env.isTest) return;
    console.log(JSON.stringify({ level: "info", timestamp: new Date().toISOString(), message, ...(meta ?? {}) }));
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    if (env.isTest) return;
    console.warn(JSON.stringify({ level: "warn", timestamp: new Date().toISOString(), message, ...(meta ?? {}) }));
  },
  error(message: string, error?: unknown): void {
    const safeError =
      error instanceof Error
        ? { name: error.name, message: error.message }
        : error !== undefined
          ? { detail: String(error) }
          : {};
    console.error(JSON.stringify({ level: "error", timestamp: new Date().toISOString(), message, ...safeError }));
  },
};
