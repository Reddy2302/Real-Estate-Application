import { EnquiryType, ListingStatus, Prisma, Role, VisitStatus } from "@prisma/client";
import express, { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getDatabase } from "../db/prisma.js";
import {
  adminRoles,
  isAdmin,
  limitRequests,
  optionalAuth,
  requireAuth,
  requireRole,
} from "../middleware/security.js";
import { firstIssue, pathParam } from "../utils/helpers.js";
import { propertyInclude, serializeProperty } from "../utils/serializers.js";

export const engagementRouter = Router();

// ==================== ENQUIRIES ====================

const createEnquirySchema = z.object({
  enquiryType: z.nativeEnum(EnquiryType).optional(),
  propertyId: z.string().trim().min(1).optional(),
  developerId: z.string().trim().min(1).optional(),
  projectId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().min(7).max(24).optional(),
  message: z.string().trim().min(5).max(3000),
  preferredContactMethod: z.enum(["EMAIL", "PHONE", "WHATSAPP"]).optional(),
  preferredContactTime: z.string().trim().max(100).optional(),
});

engagementRouter.post("/enquiries", limitRequests(15, 60 * 60 * 1000), optionalAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = createEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }

  if (!parsed.data.propertyId && !parsed.data.developerId && !parsed.data.projectId) {
    res.status(400).json({ success: false, error: "Specify a property, project, or developer for this enquiry" });
    return;
  }

  let resolvedPropertyId: string | null = null;
  let resolvedDeveloperId: string | null = null;
  let resolvedProjectId: string | null = null;
  let targetLabel = "listing";

  if (parsed.data.propertyId) {
    const property = await db.property.findFirst({
      where: {
        OR: [{ id: parsed.data.propertyId }, { slug: parsed.data.propertyId }],
        status: ListingStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true, title: true, developerId: true, projectId: true },
    });
    if (!property) {
      res.status(404).json({ success: false, error: "Property not found" });
      return;
    }
    resolvedPropertyId = property.id;
    resolvedDeveloperId = property.developerId;
    resolvedProjectId = property.projectId;
    targetLabel = property.title;
  }

  if (parsed.data.projectId && !resolvedProjectId) {
    const project = await db.project.findFirst({
      where: {
        OR: [{ id: parsed.data.projectId }, { slug: parsed.data.projectId }],
        status: ListingStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true, name: true, developerId: true },
    });
    if (!project) {
      res.status(404).json({ success: false, error: "Project not found" });
      return;
    }
    resolvedProjectId = project.id;
    resolvedDeveloperId = project.developerId;
    targetLabel = project.name;
  }

  if (parsed.data.developerId && !resolvedDeveloperId) {
    const developer = await db.developer.findFirst({
      where: {
        OR: [{ id: parsed.data.developerId }, { slug: parsed.data.developerId }],
        active: true,
        deletedAt: null,
      },
      select: { id: true, name: true },
    });
    if (!developer) {
      res.status(404).json({ success: false, error: "Developer not found" });
      return;
    }
    resolvedDeveloperId = developer.id;
    targetLabel = developer.name;
  }

  const name = parsed.data.name ?? req.user?.name;
  const email = parsed.data.email ?? req.user?.email;
  const phone = parsed.data.phone ?? req.user?.phone ?? undefined;
  if (!name || !email || !phone) {
    res.status(400).json({ success: false, error: "Name, email, and phone are required" });
    return;
  }

  const inferredType: EnquiryType =
    parsed.data.enquiryType ??
    (resolvedPropertyId
      ? EnquiryType.PROPERTY
      : resolvedProjectId
        ? EnquiryType.PROJECT
        : EnquiryType.DEVELOPER);

  const result = await db.$transaction(async (tx) => {
    const enquiry = await tx.enquiry.create({
      data: {
        enquiryType: inferredType,
        propertyId: resolvedPropertyId,
        projectId: resolvedProjectId,
        developerId: resolvedDeveloperId,
        userId: req.user?.id,
        name,
        email,
        phone,
        message: parsed.data.message,
        preferredContactMethod: parsed.data.preferredContactMethod,
        preferredContactTime: parsed.data.preferredContactTime,
      },
    });
    await tx.enquiryActivity.create({
      data: { enquiryId: enquiry.id, actorId: req.user?.id, action: "CREATED", note: `Type: ${inferredType}` },
    });
    const admins = await tx.user.findMany({
      where: { role: { in: adminRoles }, suspended: false, deletedAt: null },
      select: { id: true },
    });
    if (admins.length) {
      await tx.notification.createMany({
        data: admins.map(({ id }) => ({
          userId: id,
          title: `New ${inferredType.toLowerCase()} enquiry`,
          body: `New enquiry received for ${targetLabel} from ${name}.`,
        })),
      });
    }
    if (req.user) {
      await tx.notification.create({
        data: {
          userId: req.user.id,
          title: "Enquiry submitted",
          body: `Your enquiry for ${targetLabel} has been received.`,
        },
      });
    }
    return enquiry;
  });
  res.status(201).json({ success: true, data: result });
});

async function listMyEnquiries(req: Request, res: Response): Promise<void> {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const items = await db.enquiry.findMany({
    where: {
      OR: [{ userId: req.user.id }, { assignedToId: req.user.id }],
    },
    include: {
      property: { include: propertyInclude },
      developer: { select: { id: true, name: true, slug: true } },
      project: { select: { id: true, name: true, slug: true } },
      activities: { where: { action: { not: "INTERNAL_NOTE" } }, orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    success: true,
    data: items.map((item) => ({
      ...item,
      property: item.property ? serializeProperty(item.property) : null,
    })),
  });
}

engagementRouter.get("/enquiries/my", requireAuth, listMyEnquiries);
engagementRouter.get("/enquiries", requireAuth, listMyEnquiries);

engagementRouter.get("/enquiries/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const item = await db.enquiry.findUnique({
    where: { id: pathParam(req, "id") },
    include: {
      property: { include: propertyInclude },
      developer: { select: { id: true, name: true, slug: true } },
      project: { select: { id: true, name: true, slug: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      activities: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!item) {
    res.status(404).json({ success: false, error: "Enquiry not found" });
    return;
  }
  const authorized =
    isAdmin(req.user.role) ||
    item.userId === req.user.id ||
    item.assignedToId === req.user.id ||
    item.property?.ownerId === req.user.id;
  if (!authorized) {
    res.status(403).json({ success: false, error: "Insufficient permissions" });
    return;
  }
  res.json({
    success: true,
    data: {
      ...item,
      property: item.property ? serializeProperty(item.property) : null,
    },
  });
});

// ==================== SITE VISITS ====================

export const visitDateSchema = z
  .string()
  .datetime()
  .refine((value) => new Date(value).getTime() > Date.now(), "Visit date must be in the future");

export const timeSlotSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/, "Time slot must use HH:MM-HH:MM")
  .refine((value) => {
    const [start, end] = value.split("-");
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    return minutes(start) < minutes(end);
  }, "Time slot end must be later than its start");

export async function lockVisitDay(tx: Prisma.TransactionClient, propertyId: string, date: Date): Promise<void> {
  const lockKey = `${propertyId}:${date.toISOString().slice(0, 10)}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
}

export async function slotIsBooked(
  tx: Prisma.TransactionClient,
  propertyId: string,
  date: Date,
  timeSlot: string,
  excludeId?: string,
): Promise<boolean> {
  const existing = await tx.propertyVisit.findMany({
    where: {
      propertyId,
      date,
      status: { in: [VisitStatus.APPROVED, VisitStatus.SCHEDULED] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { timeSlot: true },
  });
  const [startTime, endTime] = timeSlot
    .split("-")
    .map((time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)));
  return existing.some(({ timeSlot: existingSlot }) => {
    const [existingStart, existingEnd] = existingSlot
      .split("-")
      .map((time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)));
    return startTime < existingEnd && existingStart < endTime;
  });
}

engagementRouter.post(
  "/visits",
  requireAuth,
  requireRole(Role.BUYER, Role.OWNER, Role.AGENT, Role.DEVELOPER, Role.ADMIN, Role.SUPER_ADMIN),
  async (req, res) => {
    const db = getDatabase(res);
    if (!db || !req.user) return;
    const parsed = z
      .object({
        propertyId: z.string().min(1),
        date: visitDateSchema,
        timeSlot: timeSlotSchema,
        notes: z.string().trim().max(1000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: firstIssue(parsed.error) });
      return;
    }
    const property = await db.property.findFirst({
      where: {
        OR: [{ id: parsed.data.propertyId }, { slug: parsed.data.propertyId }],
        status: ListingStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true, title: true },
    });
    if (!property) {
      res.status(404).json({ success: false, error: "Property not found" });
      return;
    }
    const date = new Date(parsed.data.date);
    const visit = await db.$transaction(
      async (tx) => {
        await lockVisitDay(tx, property.id, date);
        if (await slotIsBooked(tx, property.id, date, parsed.data.timeSlot)) return null;
        const created = await tx.propertyVisit.create({
          data: {
            propertyId: property.id,
            userId: req.user!.id,
            date,
            timeSlot: parsed.data.timeSlot,
            notes: parsed.data.notes,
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
              title: "New property visit request",
              body: `A site visit was requested for ${property.title}.`,
            })),
          });
        }
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (!visit) {
      res.status(409).json({ success: false, error: "That appointment time is already booked" });
      return;
    }
    res.status(201).json({ success: true, data: visit });
  },
);

engagementRouter.get("/visits/my", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const visits = await db.propertyVisit.findMany({
    where: { userId: req.user.id },
    include: {
      property: {
        select: { id: true, title: true, slug: true, address: true, latitude: true, longitude: true },
      },
    },
    orderBy: { date: "asc" },
  });
  res.json({ success: true, data: visits });
});

engagementRouter.get("/visits", requireAuth, requireRole(...adminRoles), async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const visits = await db.propertyVisit.findMany({
    include: {
      property: { select: { id: true, title: true, slug: true, address: true } },
      user: { select: { id: true, name: true, email: true, phone: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
    orderBy: { date: "asc" },
    take: 200,
  });
  res.json({ success: true, data: visits });
});

engagementRouter.patch("/visits/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ date: visitDateSchema, timeSlot: timeSlotSchema }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const current = await db.propertyVisit.findUnique({ where: { id: pathParam(req, "id") } });
  if (!current) {
    res.status(404).json({ success: false, error: "Visit not found" });
    return;
  }
  if (current.userId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only reschedule your own visits" });
    return;
  }
  if (new Set<VisitStatus>([VisitStatus.COMPLETED, VisitStatus.CANCELLED, VisitStatus.REJECTED]).has(current.status)) {
    res.status(409).json({ success: false, error: "This visit can no longer be rescheduled" });
    return;
  }
  const date = new Date(parsed.data.date);
  const updated = await db.$transaction(
    async (tx) => {
      await lockVisitDay(tx, current.propertyId, date);
      if (await slotIsBooked(tx, current.propertyId, date, parsed.data.timeSlot, current.id)) return null;
      return tx.propertyVisit.update({
        where: { id: current.id },
        data: { date, timeSlot: parsed.data.timeSlot, status: VisitStatus.REQUESTED },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!updated) {
    res.status(409).json({ success: false, error: "That appointment time is already booked" });
    return;
  }
  res.json({ success: true, data: updated });
});

engagementRouter.delete("/visits/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const visit = await db.propertyVisit.findUnique({ where: { id: pathParam(req, "id") } });
  if (!visit) {
    res.status(404).json({ success: false, error: "Visit not found" });
    return;
  }
  if (!isAdmin(req.user.role) && visit.userId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only cancel your own visits" });
    return;
  }
  const updated = await db.propertyVisit.update({
    where: { id: visit.id },
    data: { status: VisitStatus.CANCELLED },
  });
  res.json({ success: true, data: updated });
});

// ==================== FAVOURITES / FAVORITES ====================

async function listFavourites(req: Request, res: Response): Promise<void> {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const items = await db.favourite.findMany({
    where: { userId: req.user.id, property: { status: ListingStatus.PUBLISHED, deletedAt: null } },
    include: { property: { include: propertyInclude } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: items.map((item) => serializeProperty(item.property)) });
}

async function addFavourite(req: Request, res: Response): Promise<void> {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ propertyId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const property = await db.property.findFirst({
    where: {
      OR: [{ id: parsed.data.propertyId }, { slug: parsed.data.propertyId }],
      status: ListingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const favourite = await db.favourite.upsert({
    where: { userId_propertyId: { userId: req.user.id, propertyId: property.id } },
    create: { userId: req.user.id, propertyId: property.id },
    update: {},
  });
  res.status(201).json({ success: true, data: favourite });
}

async function removeFavourite(req: Request, res: Response): Promise<void> {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "propertyId");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    select: { id: true },
  });
  if (property) {
    await db.favourite.deleteMany({ where: { userId: req.user.id, propertyId: property.id } });
  }
  res.json({ success: true, data: { removed: true } });
}

engagementRouter.get("/favourites", requireAuth, listFavourites);
engagementRouter.post("/favourites", requireAuth, addFavourite);
engagementRouter.delete("/favourites/:propertyId", requireAuth, removeFavourite);
engagementRouter.get("/favorites", requireAuth, listFavourites);
engagementRouter.post("/favorites", requireAuth, addFavourite);
engagementRouter.delete("/favorites/:propertyId", requireAuth, removeFavourite);

// ==================== SAVED SEARCHES ====================

engagementRouter.get("/saved-searches", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const items = await db.savedSearch.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  res.json({ success: true, data: items });
});

engagementRouter.post("/saved-searches", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(120),
      queryParams: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
      alertFrequency: z.enum(["DAILY", "WEEKLY", "INSTANT", "NONE"]).default("WEEKLY"),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const created = await db.savedSearch.create({
    data: {
      userId: req.user.id,
      name: parsed.data.name,
      queryParams: parsed.data.queryParams,
      alertFrequency: parsed.data.alertFrequency,
    },
  });
  res.status(201).json({ success: true, data: created });
});

engagementRouter.delete("/saved-searches/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  await db.savedSearch.deleteMany({
    where: { id: pathParam(req, "id"), userId: req.user.id },
  });
  res.json({ success: true, data: { deleted: true } });
});

// ==================== COMPARISONS ====================

engagementRouter.get("/comparisons", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const items = await db.propertyComparison.findMany({
    where: { userId: req.user.id, property: { status: ListingStatus.PUBLISHED, deletedAt: null } },
    include: { property: { include: propertyInclude } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  res.json({ success: true, data: items.map((item) => serializeProperty(item.property)) });
});

engagementRouter.post("/comparisons", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ propertyId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const property = await db.property.findFirst({
    where: {
      OR: [{ id: parsed.data.propertyId }, { slug: parsed.data.propertyId }],
      status: ListingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const item = await db.propertyComparison.upsert({
    where: { userId_propertyId: { userId: req.user.id, propertyId: property.id } },
    create: { userId: req.user.id, propertyId: property.id },
    update: {},
  });
  res.status(201).json({ success: true, data: item });
});

engagementRouter.delete("/comparisons/:propertyId", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "propertyId");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    select: { id: true },
  });
  if (property) await db.propertyComparison.deleteMany({ where: { userId: req.user.id, propertyId: property.id } });
  res.json({ success: true, data: { removed: true } });
});

// ==================== NOTIFICATIONS ====================

engagementRouter.get("/notifications", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const notifications = await db.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ success: true, data: notifications });
});

engagementRouter.patch("/notifications/read-all", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  await db.notification.updateMany({
    where: { userId: req.user.id, read: false },
    data: { read: true, readAt: new Date() },
  });
  res.json({ success: true, data: { readAll: true } });
});

engagementRouter.patch("/notifications/:id/read", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const updated = await db.notification.updateMany({
    where: { id: pathParam(req, "id"), userId: req.user.id },
    data: { read: true, readAt: new Date() },
  });
  if (updated.count === 0) {
    res.status(404).json({ success: false, error: "Notification not found" });
    return;
  }
  res.json({ success: true, data: { read: true } });
});

// ==================== PUBLIC CMS, REVIEWS, CONTACT & PAYMENTS ====================

engagementRouter.get("/content/home", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const [banners, testimonials, blogs, cities] = await Promise.all([
    db.cmsBanner.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 5,
    }),
    db.review.findMany({
      where: { isTestimonial: true, approved: true },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 6,
    }),
    db.blogPost.findMany({
      where: { published: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImageUrl: true,
        category: true,
        tags: true,
        publishedAt: true,
        createdAt: true,
      },
      take: 3,
    }),
    db.city.findMany({
      where: { featured: true },
      orderBy: { name: "asc" },
      take: 8,
    }),
  ]);
  res.json({ success: true, data: { banners, testimonials, blogs, cities } });
});

engagementRouter.get("/content/blog", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const items = await db.blogPost.findMany({
    where: { published: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });
  res.json({ success: true, data: items });
});

engagementRouter.get("/content/blog/:slug", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const post = await db.blogPost.findFirst({
    where: { slug: pathParam(req, "slug"), published: true },
    include: { author: { select: { name: true } } },
  });
  if (!post) {
    res.status(404).json({ success: false, error: "Article not found" });
    return;
  }
  res.json({ success: true, data: post });
});

engagementRouter.get("/content/seo", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const routePath = typeof req.query.path === "string" ? req.query.path.trim() : "/";
  const seo = await db.seoConfig.findUnique({ where: { routePath } });
  res.json({ success: true, data: seo });
});

engagementRouter.post("/reviews", limitRequests(10, 60 * 60 * 1000), optionalAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      authorName: z.string().trim().min(2).max(100).optional(),
      authorRole: z.string().trim().max(100).optional(),
      rating: z.number().int().min(1).max(5).default(5),
      title: z.string().trim().max(160).optional(),
      comment: z.string().trim().min(10).max(2000),
      propertyId: z.string().optional(),
      projectId: z.string().optional(),
      developerId: z.string().optional(),
      isTestimonial: z.boolean().default(false),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const authorName = parsed.data.authorName ?? req.user?.name;
  if (!authorName) {
    res.status(400).json({ success: false, error: "Author name is required" });
    return;
  }
  const review = await db.review.create({
    data: {
      userId: req.user?.id ?? null,
      authorName,
      authorRole: parsed.data.authorRole ?? null,
      rating: parsed.data.rating,
      title: parsed.data.title ?? null,
      comment: parsed.data.comment,
      propertyId: parsed.data.propertyId ?? null,
      projectId: parsed.data.projectId ?? null,
      developerId: parsed.data.developerId ?? null,
      isTestimonial: parsed.data.isTestimonial,
      approved: false,
    },
  });
  res.status(201).json({ success: true, data: review });
});

engagementRouter.post("/contact", limitRequests(5, 60 * 60 * 1000), async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
      phone: z.string().trim().min(7).max(24).optional(),
      subject: z.string().trim().max(160).optional(),
      message: z.string().trim().min(10).max(3000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const contact = await db.$transaction(async (tx) => {
    const created = await tx.contactMessage.create({ data: parsed.data });
    const admins = await tx.user.findMany({
      where: { role: { in: adminRoles }, suspended: false, deletedAt: null },
      select: { id: true },
    });
    if (admins.length) {
      await tx.notification.createMany({
        data: admins.map(({ id }) => ({
          userId: id,
          title: "New contact message",
          body: `New message from ${created.name}.`,
        })),
      });
    }
    return created;
  });
  res.status(201).json({ success: true, data: { id: contact.id, createdAt: contact.createdAt } });
});

engagementRouter.post("/payments/create-order", requireAuth, (_req, res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    res.status(503).json({
      success: false,
      error: "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable payments.",
    });
    return;
  }
  res.status(501).json({ success: false, error: "Payment order creation is not implemented." });
});

engagementRouter.post("/payments/verify", requireAuth, (_req, res) => {
  res.status(501).json({ success: false, error: "Payment verification is not implemented." });
});

engagementRouter.post("/payments/webhook", express.raw({ type: "application/json" }), (_req, res) => {
  res.status(501).json({ success: false, error: "Payment webhooks are not implemented." });
});
