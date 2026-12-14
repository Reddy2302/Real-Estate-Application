import crypto from "node:crypto";
import { Prisma, Role, type PrismaClient } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { getDatabase } from "../db/prisma.js";
import { hashToken, logger } from "../utils/helpers.js";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  permissions: string[];
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const adminRoles: Role[] = [Role.ADMIN, Role.SUPER_ADMIN];
export const listingRoles: Role[] = [Role.OWNER, Role.AGENT, Role.DEVELOPER, Role.ADMIN, Role.SUPER_ADMIN];

export function isAdmin(role: Role): boolean {
  return role === Role.ADMIN || role === Role.SUPER_ADMIN;
}

export function safeUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  permissions?: string[];
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    ...(user.permissions ? { permissions: user.permissions } : {}),
  };
}

export function signAccessToken(user: { id: string }): string {
  return jwt.sign({ sub: user.id }, env.accessSecret, { expiresIn: "15m" });
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(env.refreshCookie, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: env.refreshLifetimeMs,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(env.refreshCookie, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/api/auth",
  });
}

export function getRefreshCookie(req: Request): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${env.refreshCookie}=`));
  if (!cookie) return undefined;
  try {
    return decodeURIComponent(cookie.slice(env.refreshCookie.length + 1));
  } catch {
    return undefined;
  }
}

export async function resolveEffectivePermissions(db: PrismaClient, userId: string, role: Role): Promise<string[]> {
  const [roleDef, overrides] = await Promise.all([
    db.roleDefinition.findUnique({
      where: { code: role },
      include: { permissions: { include: { permission: { select: { key: true } } } } },
    }),
    db.userPermissionOverride.findMany({
      where: { userId },
      include: { permission: { select: { key: true } } },
    }),
  ]);
  const effective = new Set<string>((roleDef?.permissions ?? []).map((rp) => rp.permission.key));
  for (const override of overrides) {
    if (override.granted) effective.add(override.permission.key);
    else effective.delete(override.permission.key);
  }
  return [...effective].sort();
}

export async function createSession(
  user: { id: string; name: string; email: string; phone: string | null; role: Role },
  res: Response,
) {
  const db = getDatabase(res);
  if (!db) return null;
  const token = crypto.randomBytes(48).toString("base64url");
  const permissions = await resolveEffectivePermissions(db, user.id, user.role);
  await db.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + env.refreshLifetimeMs),
    },
  });
  setRefreshCookie(res, token);
  const serialized = safeUser({ ...user, permissions });
  return { accessToken: signAccessToken(user), user: serialized };
}

async function resolveBearerUser(req: Request, res: Response, next: NextFunction, required: boolean): Promise<void> {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    if (required) res.status(401).json({ success: false, error: "Authentication required" });
    else next();
    return;
  }

  const db = getDatabase(res);
  if (!db) return;

  let subject: string;
  try {
    const payload = jwt.verify(authorization.slice(7), env.accessSecret);
    if (typeof payload === "string" || typeof payload.sub !== "string") {
      res.status(401).json({ success: false, error: "Invalid or expired token" });
      return;
    }
    subject = payload.sub;
  } catch {
    res.status(401).json({ success: false, error: "Invalid or expired token" });
    return;
  }

  const user = await db.user.findFirst({
    where: { id: subject, suspended: false, deletedAt: null },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
  if (!user) {
    res.status(401).json({ success: false, error: "Account is unavailable" });
    return;
  }
  const permissions = await resolveEffectivePermissions(db, user.id, user.role);
  req.user = { ...user, permissions };
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  void resolveBearerUser(req, res, next, true).catch(next);
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  void resolveBearerUser(req, res, next, false).catch(next);
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: "Insufficient permissions" });
      return;
    }
    next();
  };
}

export function requirePermission(permissionKey: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    if (req.user.role === Role.SUPER_ADMIN || req.user.permissions.includes(permissionKey)) {
      next();
      return;
    }
    res.status(403).json({ success: false, error: "Insufficient permissions for this action" });
  };
}

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

export function clearRateLimits(): void {
  rateLimitBuckets.clear();
}

export function limitRequests(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (env.isTest && req.headers["x-enforce-rate-limit"] !== "1") {
      next();
      return;
    }
    const now = Date.now();
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const current = rateLimitBuckets.get(key);
    if (!current || current.resetAt <= now) {
      if (rateLimitBuckets.size >= 10000) {
        for (const [bucketKey, bucket] of rateLimitBuckets) {
          if (bucket.resetAt <= now) rateLimitBuckets.delete(bucketKey);
        }
      }
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, maxRequests - 1)));
      next();
      return;
    }
    if (current.count >= maxRequests) {
      res.setHeader("Retry-After", Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", "0");
      res.status(429).json({ success: false, error: "Too many requests. Please try again later." });
      return;
    }
    current.count += 1;
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, maxRequests - current.count)));
    next();
  };
}

export async function recordAudit(
  tx: Prisma.TransactionClient | PrismaClient,
  req: Request,
  action: string,
  entityType: string,
  entityId?: string | null,
  details?: Prisma.InputJsonValue,
): Promise<void> {
  await tx.activityLog.create({
    data: {
      actorId: req.user?.id ?? null,
      action,
      entityType,
      entityId: entityId ?? null,
      details: details ?? Prisma.JsonNull,
      ipAddress: req.ip ?? null,
      userAgent: typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"].slice(0, 250) : null,
    },
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ success: false, error: "API route not found" });
}

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }
  logger.error("API request failed", error);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2034") {
      res.status(409).json({ success: false, error: "The operation conflicted with another request. Please retry." });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ success: false, error: "Requested record was not found." });
      return;
    }
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ success: false, error: "Malformed JSON request payload." });
    return;
  }
  res.status(500).json({ success: false, error: "Internal server error" });
}
