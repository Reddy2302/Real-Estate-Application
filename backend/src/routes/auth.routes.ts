import crypto from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDatabase } from "../db/prisma.js";
import {
  adminRoles,
  clearRefreshCookie,
  createSession,
  getRefreshCookie,
  limitRequests,
  recordAudit,
  requireAuth,
  resolveEffectivePermissions,
  safeUser,
  setRefreshCookie,
  signAccessToken,
} from "../middleware/security.js";
import {
  EmailProviderError,
  emailProviderConfigured,
  passwordResetUrl,
  sendEmail,
  verificationUrl,
} from "../services/email.service.js";
import { firstIssue, hashToken, isUniqueConstraintError, logger } from "../utils/helpers.js";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(7).max(24).optional(),
  password: z.string().min(12, "Password must be at least 12 characters").max(128),
  role: z.enum(["BUYER", "OWNER", "AGENT", "DEVELOPER"]).default("BUYER"),
  agencyName: z.string().trim().min(2).max(140).optional(),
  reraId: z.string().trim().max(80).optional(),
});

authRouter.post("/auth/register", limitRequests(8, 15 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (!emailProviderConfigured()) {
    res.status(503).json({
      success: false,
      error: "Email verification is unavailable. Configure EMAIL_PROVIDER=resend, RESEND_API_KEY, and EMAIL_FROM.",
    });
    return;
  }

  const existing = await db.user.findFirst({
    where: {
      OR: [{ email: parsed.data.email }, ...(parsed.data.phone ? [{ phone: parsed.data.phone }] : [])],
    },
    select: { id: true },
  });
  if (existing) {
    res.status(409).json({ success: false, error: "Email or phone is already registered" });
    return;
  }

  const token = crypto.randomBytes(32).toString("base64url");
  const targetRole = parsed.data.role as Role;
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        passwordHash,
        role: targetRole,
      },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });

    const roleRecord = await tx.roleDefinition.findUnique({ where: { code: targetRole }, select: { id: true } });
    if (roleRecord) {
      await tx.userRoleAssignment.create({
        data: { userId: created.id, roleId: roleRecord.id },
      });
    }

    if (targetRole === Role.AGENT) {
      await tx.agentProfile.create({
        data: {
          userId: created.id,
          agencyName: parsed.data.agencyName || `${parsed.data.name} Realty`,
          reraId: parsed.data.reraId || null,
        },
      });
    }

    await tx.emailVerificationToken.create({
      data: {
        userId: created.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const admins = await tx.user.findMany({
      where: { role: { in: adminRoles }, suspended: false, deletedAt: null },
      select: { id: true },
    });
    if (admins.length) {
      await tx.notification.createMany({
        data: admins.map(({ id }) => ({
          userId: id,
          title: "New account registration",
          body: `${created.name} (${created.role}) registered with ${created.email}.`,
        })),
      });
    }
    await recordAudit(tx, req, "USER_REGISTERED", "User", created.id, { role: created.role });
    return created;
  });

  try {
    await sendEmail(
      user.email,
      "Verify your EstateHub Elite account",
      `Welcome to EstateHub Elite. Verify your email address to activate your account: ${verificationUrl(token)}`,
    );
  } catch (error) {
    logger.error("Registration verification email failed", error);
    res.status(error instanceof EmailProviderError ? 502 : 503).json({
      success: false,
      error:
        "Your account was created but the verification email could not be sent. Request a new verification email to continue.",
    });
    return;
  }

  res.status(201).json({
    success: true,
    data: { email: user.email, role: user.role, verificationRequired: true },
  });
});

authRouter.post("/auth/verification/resend", limitRequests(5, 15 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({ email: z.string().trim().email().transform((value) => value.toLowerCase()) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (!emailProviderConfigured()) {
    res.status(503).json({ success: false, error: "Email verification is not configured." });
    return;
  }
  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, emailVerified: true },
  });
  if (!user || user.emailVerified) {
    res.status(202).json({ success: true, data: { accepted: true } });
    return;
  }
  const token = crypto.randomBytes(32).toString("base64url");
  await db.$transaction(async (tx) => {
    await tx.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.emailVerificationToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
  });
  try {
    await sendEmail(
      user.email,
      "Verify your EstateHub Elite account",
      `Verify your email address: ${verificationUrl(token)}`,
    );
  } catch (error) {
    logger.error("Verification email resend failed", error);
    res.status(502).json({ success: false, error: "The verification email could not be sent. Please try again later." });
    return;
  }
  res.status(202).json({ success: true, data: { accepted: true } });
});

authRouter.post("/auth/verify-email", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z.object({ token: z.string().min(20).max(200) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Verification token is invalid or expired" });
    return;
  }
  const verification = await db.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(parsed.data.token) },
    include: { user: { select: { emailVerified: true } } },
  });
  if (!verification) {
    res.status(400).json({ success: false, error: "Verification token is invalid or expired" });
    return;
  }
  if (verification.usedAt && verification.user.emailVerified) {
    res.json({ success: true, data: { verified: true } });
    return;
  }
  if (verification.usedAt || verification.expiresAt <= new Date()) {
    res.status(400).json({ success: false, error: "Verification token is invalid or expired" });
    return;
  }
  const verified = await db.$transaction(async (tx) => {
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: verification.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: verification.userId }, data: { emailVerified: true } });
    return true;
  });
  if (!verified) {
    res.status(400).json({ success: false, error: "Verification token is invalid or expired" });
    return;
  }
  res.json({ success: true, data: { verified: true } });
});

authRouter.post("/auth/forgot-password", limitRequests(5, 15 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({ email: z.string().trim().email().transform((value) => value.toLowerCase()) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (!emailProviderConfigured()) {
    res.status(503).json({ success: false, error: "Password recovery is not configured." });
    return;
  }
  const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, email: true } });
  if (user) {
    const token = crypto.randomBytes(32).toString("base64url");
    await db.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
      await tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
    });
    try {
      await sendEmail(
        user.email,
        "Reset your EstateHub Elite password",
        `Reset your password using this one-time link (valid for 60 minutes): ${passwordResetUrl(token)}`,
      );
    } catch (error) {
      logger.error("Password reset email failed", error);
      res.status(502).json({ success: false, error: "The reset email could not be sent. Please try again later." });
      return;
    }
  }
  res.json({ success: true, data: { accepted: true } });
});

authRouter.post("/auth/reset-password", limitRequests(5, 15 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z.object({ token: z.string().min(20).max(200), password: z.string().min(12).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const reset = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(parsed.data.token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });
  if (!reset || reset.usedAt || reset.expiresAt <= new Date()) {
    res.status(400).json({ success: false, error: "Reset token is invalid or expired" });
    return;
  }
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const changed = await db.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.refreshSession.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await recordAudit(tx, req, "USER_PASSWORD_RESET", "User", reset.userId);
    return true;
  });
  if (!changed) {
    res.status(400).json({ success: false, error: "Reset token is invalid or expired" });
    return;
  }
  res.json({ success: true, data: { passwordReset: true } });
});

const loginSchema = z
  .object({
    email: z.string().trim().email().transform((value) => value.toLowerCase()).optional(),
    phone: z.string().trim().min(7).max(24).optional(),
    password: z.string().min(1).max(128),
  })
  .refine((value) => Boolean(value.email || value.phone), { message: "Enter an email address or phone number" });

authRouter.post("/auth/login", limitRequests(10, 15 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const identifiers: Prisma.UserWhereInput[] = [];
  if (parsed.data.email) identifiers.push({ email: parsed.data.email });
  if (parsed.data.phone) identifiers.push({ phone: parsed.data.phone });

  const user = await db.user.findFirst({
    where: { OR: identifiers, suspended: false, deletedAt: null },
    select: { id: true, name: true, email: true, phone: true, role: true, passwordHash: true, emailVerified: true },
  });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    res.status(401).json({ success: false, error: "Invalid email/phone or password" });
    return;
  }
  if (!user.emailVerified) {
    res.status(403).json({ success: false, error: "Verify your email address before signing in." });
    return;
  }
  const session = await createSession(user, res);
  if (!session) return;
  res.json({ success: true, data: session });
});

authRouter.post("/auth/refresh", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const rawToken = getRefreshCookie(req);
  if (!rawToken) {
    res.status(401).json({ success: false, error: "Refresh session is required" });
    return;
  }
  const session = await db.refreshSession.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.suspended || session.user.deletedAt) {
    clearRefreshCookie(res);
    res.status(401).json({ success: false, error: "Refresh session is invalid or expired" });
    return;
  }

  const nextToken = crypto.randomBytes(48).toString("base64url");
  const rotated = await db.$transaction(async (tx) => {
    const revoked = await tx.refreshSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) return false;
    await tx.refreshSession.create({
      data: {
        userId: session.userId,
        tokenHash: hashToken(nextToken),
        expiresAt: new Date(Date.now() + env.refreshLifetimeMs),
      },
    });
    return true;
  });
  if (!rotated) {
    clearRefreshCookie(res);
    res.status(401).json({ success: false, error: "Refresh session has already been used" });
    return;
  }

  const permissions = await resolveEffectivePermissions(db, session.user.id, session.user.role);
  const user = safeUser({ ...session.user, permissions });
  setRefreshCookie(res, nextToken);
  res.json({ success: true, data: { accessToken: signAccessToken(session.user), user } });
});

authRouter.post("/auth/logout", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const rawToken = getRefreshCookie(req);
  if (rawToken) {
    await db.refreshSession.updateMany({
      where: { tokenHash: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  clearRefreshCookie(res);
  res.json({ success: true, data: { loggedOut: true } });
});

authRouter.get("/auth/me", requireAuth, (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

authRouter.post("/auth/change-password", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      currentPassword: z.string().min(1).max(128),
      newPassword: z.string().min(12).max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const account = await db.user.findUnique({ where: { id: req.user.id }, select: { passwordHash: true } });
  if (!account || !(await bcrypt.compare(parsed.data.currentPassword, account.passwordHash))) {
    res.status(401).json({ success: false, error: "Current password is incorrect" });
    return;
  }
  const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: req.user!.id }, data: { passwordHash: nextHash } });
    await tx.refreshSession.updateMany({ where: { userId: req.user!.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await recordAudit(tx, req, "USER_PASSWORD_CHANGED", "User", req.user!.id);
  });
  const user = await db.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
  if (!user) {
    res.status(404).json({ success: false, error: "Account not found" });
    return;
  }
  const session = await createSession(user, res);
  if (!session) return;
  res.json({ success: true, data: session });
});

authRouter.get("/profile", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const user = await db.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      emailVerified: true,
      profile: { select: { avatarUrl: true, bio: true, address: true } },
      agentProfile: {
        select: {
          agencyName: true,
          licenseNumber: true,
          reraId: true,
          yearsExperience: true,
          bio: true,
          operatingCities: true,
          specializations: true,
          verified: true,
        },
      },
      managedDevelopers: {
        where: { deletedAt: null },
        select: { id: true, name: true, slug: true, headquarters: true, verified: true },
      },
    },
  });
  if (!user) {
    res.status(404).json({ success: false, error: "Account not found" });
    return;
  }
  res.json({ success: true, data: { ...user, permissions: req.user.permissions } });
});

authRouter.put("/profile", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.union([z.string().trim().min(7).max(24), z.null()]).optional(),
      avatarUrl: z.string().trim().max(500).nullable().optional(),
      bio: z.string().trim().max(1000).nullable().optional(),
      address: z.string().trim().max(500).nullable().optional(),
      agencyName: z.string().trim().min(2).max(140).optional(),
      reraId: z.string().trim().max(80).nullable().optional(),
      yearsExperience: z.number().int().min(0).max(80).nullable().optional(),
      operatingCities: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
      specializations: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (!Object.keys(parsed.data).length) {
    res.status(400).json({ success: false, error: "Provide at least one profile field to update" });
    return;
  }

  const { bio, address, avatarUrl, agencyName, reraId, yearsExperience, operatingCities, specializations, ...userFields } =
    parsed.data;

  try {
    const updated = await db.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: req.user!.id },
        data: userFields,
        select: { id: true, name: true, email: true, phone: true, role: true, emailVerified: true },
      });
      const profile = await tx.userProfile.upsert({
        where: { userId: req.user!.id },
        create: {
          userId: req.user!.id,
          avatarUrl: avatarUrl ?? null,
          bio: bio ?? null,
          address: address ?? null,
        },
        update: {
          ...(avatarUrl === undefined ? {} : { avatarUrl }),
          ...(bio === undefined ? {} : { bio }),
          ...(address === undefined ? {} : { address }),
        },
        select: { avatarUrl: true, bio: true, address: true },
      });

      let agentProfile = null;
      if (
        user.role === Role.AGENT &&
        (agencyName !== undefined ||
          reraId !== undefined ||
          yearsExperience !== undefined ||
          operatingCities !== undefined ||
          specializations !== undefined)
      ) {
        agentProfile = await tx.agentProfile.upsert({
          where: { userId: req.user!.id },
          create: {
            userId: req.user!.id,
            agencyName: agencyName ?? `${user.name} Realty`,
            reraId: reraId ?? null,
            yearsExperience: yearsExperience ?? null,
            operatingCities: operatingCities ?? [],
            specializations: specializations ?? [],
          },
          update: {
            ...(agencyName === undefined ? {} : { agencyName }),
            ...(reraId === undefined ? {} : { reraId }),
            ...(yearsExperience === undefined ? {} : { yearsExperience }),
            ...(operatingCities === undefined ? {} : { operatingCities }),
            ...(specializations === undefined ? {} : { specializations }),
          },
        });
      }
      return { ...user, profile, agentProfile };
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({ success: false, error: "That phone number is already in use" });
      return;
    }
    throw error;
  }
});
