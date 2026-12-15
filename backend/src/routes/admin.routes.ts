import crypto from "node:crypto";
import { EnquiryStatus, ListingStatus, Prisma, Role, VisitStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { getDatabase } from "../db/prisma.js";
import {
  adminRoles,
  recordAudit,
  requireAuth,
  requireRole,
} from "../middleware/security.js";
import { firstIssue, isAllowedImageUrl, isUniqueConstraintError, pathParam, slugify } from "../utils/helpers.js";
import {
  developerInclude,
  projectInclude,
  propertyInclude,
  serializeDeveloper,
  serializeMetric,
  serializeProject,
  serializeProperty,
} from "../utils/serializers.js";
import { lockVisitDay, slotIsBooked, timeSlotSchema } from "./engagement.routes.js";
import { projectWriteSchema } from "./projects.routes.js";

export const adminRouter = Router();

adminRouter.use("/admin", requireAuth, requireRole(...adminRoles));

// ==================== DASHBOARD METRICS ====================

adminRouter.get("/admin/dashboard", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const [
    customers,
    totalUsers,
    totalAgents,
    totalOwners,
    totalDeveloperUsers,
    totalDevelopers,
    totalProjects,
    totalProperties,
    publishedProperties,
    pendingProperties,
    rejectedProperties,
    soldProperties,
    rentedProperties,
    totalEnquiries,
    newEnquiries,
    activeEnquiries,
    totalSiteVisits,
    pendingVisits,
    scheduledVisits,
    recentUsers,
    recentEnquiries,
    recentAuditLogs,
  ] = await Promise.all([
    db.user.count({ where: { role: Role.BUYER, deletedAt: null } }),
    db.user.count({ where: { deletedAt: null } }),
    db.user.count({ where: { role: Role.AGENT, deletedAt: null } }),
    db.user.count({ where: { role: Role.OWNER, deletedAt: null } }),
    db.user.count({ where: { role: Role.DEVELOPER, deletedAt: null } }),
    db.developer.count({ where: { deletedAt: null } }),
    db.project.count({ where: { deletedAt: null } }),
    db.property.count({ where: { deletedAt: null } }),
    db.property.count({ where: { status: ListingStatus.PUBLISHED, deletedAt: null } }),
    db.property.count({ where: { status: ListingStatus.PENDING_APPROVAL, deletedAt: null } }),
    db.property.count({ where: { status: ListingStatus.REJECTED, deletedAt: null } }),
    db.property.count({ where: { status: ListingStatus.SOLD, deletedAt: null } }),
    db.property.count({ where: { status: ListingStatus.RENTED, deletedAt: null } }),
    db.enquiry.count(),
    db.enquiry.count({ where: { status: EnquiryStatus.NEW } }),
    db.enquiry.count({
      where: {
        status: {
          in: [EnquiryStatus.NEW, EnquiryStatus.CONTACTED, EnquiryStatus.FOLLOW_UP_REQUIRED, EnquiryStatus.INTERESTED],
        },
      },
    }),
    db.propertyVisit.count(),
    db.propertyVisit.count({ where: { status: VisitStatus.REQUESTED } }),
    db.propertyVisit.count({ where: { status: { in: [VisitStatus.APPROVED, VisitStatus.SCHEDULED] } } }),
    db.user.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.enquiry.findMany({
      include: {
        property: { select: { title: true } },
        developer: { select: { name: true } },
        project: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.activityLog.findMany({
      include: { actor: { select: { name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  res.json({
    success: true,
    data: {
      // Backward-compatible fields
      customers,
      properties: totalProperties,
      publishedProperties,
      pendingProperties,
      soldProperties,
      rentedProperties,
      newEnquiries,
      activeEnquiries,
      pendingVisits,
      scheduledVisits,
      // Expanded enterprise statistics
      totalProperties,
      totalDevelopers,
      totalProjects,
      totalUsers,
      totalAgents,
      totalOwners,
      totalDeveloperUsers,
      totalEnquiries,
      activeListings: publishedProperties,
      pendingApprovals: pendingProperties,
      rejectedListings: rejectedProperties,
      totalSiteVisits,
      recentUsers,
      recentEnquiries,
      recentAuditLogs,
    },
  });
});

// ==================== A. DEVELOPER MANAGEMENT ====================

const developerWriteSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  logoUrl: z
    .string()
    .trim()
    .refine(isAllowedImageUrl, "Logo URL must use HTTPS or an uploaded media path")
    .nullable()
    .optional(),
  bannerUrl: z
    .string()
    .trim()
    .refine(isAllowedImageUrl, "Banner URL must use HTTPS or an uploaded media path")
    .nullable()
    .optional(),
  headquarters: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(10000),
  keyStrength: z.string().trim().min(10).max(2000),
  primarySegment: z.string().trim().min(2).max(160),
  segments: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
  operatingLocations: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
  highlights: z.array(z.string().trim().min(1).max(240)).max(20).default([]),
  websiteUrl: z.string().url().nullable().optional(),
  contactEmail: z.string().email().nullable().optional(),
  contactPhone: z.string().trim().max(30).nullable().optional(),
  foundedYear: z.number().int().min(1800).max(2100).nullable().optional(),
  verified: z.boolean().default(true),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  displayOrder: z.number().int().min(1).max(9999).default(100),
  managerUserId: z.string().trim().nullable().optional(),
});

const metricWriteSchema = z
  .object({
    financialYear: z.string().trim().min(2).max(20),
    metricType: z.enum(["SALES_BOOKINGS", "MARKET_CAP", "OPERATIONAL_AREA", "CUSTOM"]).default("SALES_BOOKINGS"),
    metricName: z.string().trim().min(2).max(120),
    displayValue: z.string().trim().min(1).max(120),
    numericValue: z.number().nonnegative().nullable().optional(),
    currency: z.string().trim().max(10).default("INR"),
    unit: z.string().trim().max(40).nullable().optional(),
    isCompanyReported: z.boolean().default(true),
    source: z.string().trim().min(3, "Financial metric source is required").max(500),
    sourceUrl: z.string().url().nullable().optional(),
    reportingDate: z.string().datetime(),
    asOfDate: z.string().datetime().nullable().optional(),
    verified: z.boolean().default(true),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (value) => value.metricType !== "MARKET_CAP" || Boolean(value.asOfDate && value.source.trim().length >= 5),
    {
      message: "Market capitalization entries must include a verified data source and an as-of date",
    },
  );

adminRouter.get("/admin/developers", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const includeArchived = req.query.includeArchived === "true";
  const items = await db.developer.findMany({
    where: includeArchived ? {} : { deletedAt: null },
    include: developerInclude,
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });
  res.json({ success: true, data: items.map(serializeDeveloper) });
});

adminRouter.post("/admin/developers", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = developerWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const data = parsed.data;
  const slug = data.slug ? slugify(data.slug) : slugify(data.name);

  try {
    const created = await db.$transaction(async (tx) => {
      const dev = await tx.developer.create({
        data: {
          name: data.name,
          slug,
          logoUrl: data.logoUrl ?? null,
          bannerUrl: data.bannerUrl ?? null,
          headquarters: data.headquarters,
          description: data.description,
          keyStrength: data.keyStrength,
          primarySegment: data.primarySegment,
          segments: data.segments,
          operatingLocations: data.operatingLocations,
          highlights: data.highlights,
          websiteUrl: data.websiteUrl ?? null,
          contactEmail: data.contactEmail ?? null,
          contactPhone: data.contactPhone ?? null,
          foundedYear: data.foundedYear ?? null,
          verified: data.verified,
          featured: data.featured,
          active: data.active,
          displayOrder: data.displayOrder,
          managerUserId: data.managerUserId || null,
          createdById: req.user!.id,
        },
        include: developerInclude,
      });
      await recordAudit(tx, req, "DEVELOPER_CREATED", "Developer", dev.id, { name: dev.name });
      return dev;
    });
    res.status(201).json({ success: true, data: serializeDeveloper(created) });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({ success: false, error: "A developer with that name or slug already exists" });
      return;
    }
    throw error;
  }
});

adminRouter.put("/admin/developers/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = developerWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const current = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }
  const data = parsed.data;
  try {
    const updated = await db.$transaction(async (tx) => {
      const dev = await tx.developer.update({
        where: { id: current.id },
        data: {
          ...data,
          ...(data.slug ? { slug: slugify(data.slug) } : {}),
        },
        include: developerInclude,
      });
      await recordAudit(tx, req, "DEVELOPER_UPDATED", "Developer", dev.id);
      return dev;
    });
    res.json({ success: true, data: serializeDeveloper(updated) });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({ success: false, error: "A developer with that name or slug already exists" });
      return;
    }
    throw error;
  }
});

adminRouter.patch("/admin/developers/:id/featured", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ featured: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const current = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }
  const updated = await db.$transaction(async (tx) => {
    const dev = await tx.developer.update({
      where: { id: current.id },
      data: { featured: parsed.data.featured },
      include: developerInclude,
    });
    await recordAudit(
      tx,
      req,
      parsed.data.featured ? "DEVELOPER_FEATURED" : "DEVELOPER_UNFEATURED",
      "Developer",
      dev.id,
    );
    return dev;
  });
  res.json({ success: true, data: serializeDeveloper(updated) });
});

adminRouter.delete("/admin/developers/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "id");
  const current = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }
  await db.$transaction(async (tx) => {
    await tx.developer.update({
      where: { id: current.id },
      data: { active: false, featured: false, deletedAt: new Date() },
    });
    await recordAudit(tx, req, "DEVELOPER_ARCHIVED", "Developer", current.id);
  });
  res.json({ success: true, data: { archived: true } });
});

adminRouter.post("/admin/developers/:id/metrics", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = metricWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const developer = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    select: { id: true, name: true },
  });
  if (!developer) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }
  const data = parsed.data;
  const metric = await db.$transaction(async (tx) => {
    const upserted = await tx.developerMetric.upsert({
      where: {
        developerId_financialYear_metricType_metricName: {
          developerId: developer.id,
          financialYear: data.financialYear,
          metricType: data.metricType,
          metricName: data.metricName,
        },
      },
      create: {
        developerId: developer.id,
        financialYear: data.financialYear,
        metricType: data.metricType,
        metricName: data.metricName,
        displayValue: data.displayValue,
        numericValue: data.numericValue ?? null,
        currency: data.currency,
        unit: data.unit ?? null,
        isCompanyReported: data.isCompanyReported,
        source: data.source,
        sourceUrl: data.sourceUrl ?? null,
        reportingDate: new Date(data.reportingDate),
        asOfDate: data.asOfDate ? new Date(data.asOfDate) : null,
        verified: data.verified,
        notes: data.notes ?? null,
      },
      update: {
        displayValue: data.displayValue,
        numericValue: data.numericValue ?? null,
        currency: data.currency,
        unit: data.unit ?? null,
        isCompanyReported: data.isCompanyReported,
        source: data.source,
        sourceUrl: data.sourceUrl ?? null,
        reportingDate: new Date(data.reportingDate),
        asOfDate: data.asOfDate ? new Date(data.asOfDate) : null,
        verified: data.verified,
        notes: data.notes ?? null,
      },
    });
    await recordAudit(tx, req, "DEVELOPER_METRIC_UPSERTED", "DeveloperMetric", upserted.id, {
      developerId: developer.id,
      financialYear: data.financialYear,
      metricType: data.metricType,
    });
    return upserted;
  });
  res.status(201).json({ success: true, data: serializeMetric(metric) });
});

adminRouter.delete("/admin/developers/:id/metrics/:metricId", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const deleted = await db.developerMetric.deleteMany({
    where: { id: pathParam(req, "metricId") },
  });
  if (deleted.count === 0) {
    res.status(404).json({ success: false, error: "Metric not found" });
    return;
  }
  await recordAudit(db, req, "DEVELOPER_METRIC_DELETED", "DeveloperMetric", pathParam(req, "metricId"));
  res.json({ success: true, data: { deleted: true } });
});

// ==================== B. PROPERTY MANAGEMENT ====================

adminRouter.get("/admin/properties", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
      status: z.nativeEnum(ListingStatus).optional(),
      q: z.string().trim().max(120).optional(),
      developerId: z.string().trim().optional(),
      projectId: z.string().trim().optional(),
    })
    .safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const where: Prisma.PropertyWhereInput = { deletedAt: null };
  if (parsed.data.status) where.status = parsed.data.status;
  if (parsed.data.developerId) where.developerId = parsed.data.developerId;
  if (parsed.data.projectId) where.projectId = parsed.data.projectId;
  if (parsed.data.q) {
    where.OR = [
      { title: { contains: parsed.data.q, mode: "insensitive" } },
      { address: { contains: parsed.data.q, mode: "insensitive" } },
      { reraNumber: { contains: parsed.data.q, mode: "insensitive" } },
    ];
  }
  const [items, total] = await Promise.all([
    db.property.findMany({
      where,
      include: { ...propertyInclude, owner: { select: { id: true, name: true, email: true, role: true, agentProfile: true } } },
      orderBy: { createdAt: "desc" },
      skip: (parsed.data.page - 1) * parsed.data.limit,
      take: parsed.data.limit,
    }),
    db.property.count({ where }),
  ]);
  res.json({
    success: true,
    data: {
      items: items.map((item) => ({
        ...serializeProperty(item),
        owner: { id: item.owner.id, name: item.owner.name, email: item.owner.email, role: item.owner.role },
      })),
      pagination: {
        page: parsed.data.page,
        limit: parsed.data.limit,
        total,
        totalPages: Math.ceil(total / parsed.data.limit),
      },
    },
  });
});

adminRouter.patch("/admin/properties/:id/status", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      status: z.nativeEnum(ListingStatus),
      note: z.string().trim().max(1000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const current = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const updated = await db.$transaction(async (tx) => {
    const isVerifiedStatus = new Set<ListingStatus>([
      ListingStatus.PUBLISHED,
      ListingStatus.APPROVED,
      ListingStatus.SOLD,
      ListingStatus.RENTED,
    ]).has(parsed.data.status);
    const property = await tx.property.update({
      where: { id: current.id },
      data: {
        status: parsed.data.status,
        verified: isVerifiedStatus,
        ...(isVerifiedStatus ? { isDemoData: false } : {}),
      },
      include: propertyInclude,
    });
    await recordAudit(
      tx,
      req,
      `PROPERTY_STATUS_${parsed.data.status}`,
      "Property",
      current.id,
      parsed.data.note ? { note: parsed.data.note } : undefined,
    );
    await tx.notification.create({
      data: {
        userId: current.ownerId,
        title: "Property listing updated",
        body: `Your listing "${current.title}" is now ${parsed.data.status.replaceAll("_", " ").toLowerCase()}.`,
      },
    });
    return property;
  });
  res.json({ success: true, data: serializeProperty(updated) });
});

adminRouter.patch("/admin/properties/:id/featured", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ featured: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    select: { id: true, title: true, ownerId: true },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const updated = await db.$transaction(async (tx) => {
    const result = await tx.property.update({
      where: { id: property.id },
      data: { featured: parsed.data.featured },
      include: propertyInclude,
    });
    await recordAudit(
      tx,
      req,
      parsed.data.featured ? "PROPERTY_FEATURED" : "PROPERTY_UNFEATURED",
      "Property",
      property.id,
    );
    await tx.notification.create({
      data: {
        userId: property.ownerId,
        title: parsed.data.featured ? "Property featured" : "Property unfeatured",
        body: `Your listing "${property.title}" was ${parsed.data.featured ? "featured" : "removed from featured listings"}.`,
      },
    });
    return result;
  });
  res.json({ success: true, data: serializeProperty(updated) });
});

// ==================== C. PROJECT MANAGEMENT ====================

adminRouter.get("/admin/projects", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const developerId = typeof req.query.developerId === "string" ? req.query.developerId.trim() : undefined;
  const items = await db.project.findMany({
    where: {
      deletedAt: null,
      ...(developerId ? { developerId } : {}),
    },
    include: projectInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: items.map(serializeProject) });
});

adminRouter.post("/admin/projects", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = projectWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const data = parsed.data;
  const developer = await db.developer.findFirst({
    where: { OR: [{ id: data.developerId }, { slug: data.developerId }], deletedAt: null },
  });
  if (!developer) {
    res.status(404).json({ success: false, error: "Assigned developer not found" });
    return;
  }
  const baseSlug = slugify(`${developer.name}-${data.name}`) || "project";
  const slugExists = await db.project.findUnique({ where: { slug: baseSlug }, select: { id: true } });
  const slug = slugExists ? `${baseSlug}-${crypto.randomBytes(3).toString("hex")}` : baseSlug;

  const created = await db.$transaction(async (tx) => {
    const city = await tx.city.upsert({
      where: { name: data.city },
      create: { name: data.city, slug: slugify(data.city), state: data.state },
      update: { state: data.state },
    });
    const locality = await tx.locality.upsert({
      where: { cityId_slug: { cityId: city.id, slug: slugify(data.locality) } },
      create: { name: data.locality, slug: slugify(data.locality), cityId: city.id },
      update: { name: data.locality },
    });
    const proj = await tx.project.create({
      data: {
        name: data.name,
        slug,
        developerId: developer.id,
        localityId: locality.id,
        city: data.city,
        state: data.state,
        localityName: data.locality,
        address: data.address,
        pinCode: data.pinCode ?? null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        nearbyLandmarks: data.nearbyLandmarks,
        category: data.category,
        projectType: data.projectType,
        description: data.description,
        highlights: data.highlights,
        amenities: data.amenities,
        constructionStatus: data.constructionStatus,
        launchDate: data.launchDate ? new Date(data.launchDate) : null,
        possessionDate: data.possessionDate ? new Date(data.possessionDate) : null,
        reraNumber: data.reraNumber ?? null,
        minPrice: data.minPrice ?? null,
        maxPrice: data.maxPrice ?? null,
        totalUnits: data.totalUnits ?? null,
        availableUnits: data.availableUnits ?? null,
        brochureUrl: data.brochureUrl ?? null,
        featured: data.featured,
        verified: data.verified,
        status: data.status ?? ListingStatus.PUBLISHED,
        images: {
          create: data.images.map((url, sortOrder) => ({ url, isCover: sortOrder === 0, sortOrder })),
        },
      },
      include: projectInclude,
    });
    await recordAudit(tx, req, "PROJECT_CREATED", "Project", proj.id, { developerId: developer.id });
    return proj;
  });
  res.status(201).json({ success: true, data: serializeProject(created) });
});

adminRouter.put("/admin/projects/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = projectWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const current = await db.project.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Project not found" });
    return;
  }
  const { images, locality, launchDate, possessionDate, ...fields } = parsed.data;
  const updated = await db.$transaction(async (tx) => {
    if (images !== undefined) {
      await tx.projectImage.deleteMany({ where: { projectId: current.id } });
    }
    const proj = await tx.project.update({
      where: { id: current.id },
      data: {
        ...fields,
        ...(locality !== undefined ? { localityName: locality } : {}),
        ...(launchDate !== undefined ? { launchDate: launchDate ? new Date(launchDate) : null } : {}),
        ...(possessionDate !== undefined ? { possessionDate: possessionDate ? new Date(possessionDate) : null } : {}),
        ...(images !== undefined
          ? {
              images: {
                create: images.map((url, sortOrder) => ({ url, isCover: sortOrder === 0, sortOrder })),
              },
            }
          : {}),
      },
      include: projectInclude,
    });
    await recordAudit(tx, req, "PROJECT_UPDATED", "Project", proj.id);
    return proj;
  });
  res.json({ success: true, data: serializeProject(updated) });
});

adminRouter.delete("/admin/projects/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "id");
  const current = await db.project.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Project not found" });
    return;
  }
  await db.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: current.id },
      data: { status: ListingStatus.ARCHIVED, deletedAt: new Date() },
    });
    await recordAudit(tx, req, "PROJECT_ARCHIVED", "Project", current.id);
  });
  res.json({ success: true, data: { archived: true } });
});

// ==================== D. USER & RBAC MANAGEMENT ====================

adminRouter.get("/admin/roles", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const [roles, permissions] = await Promise.all([
    db.roleDefinition.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] }),
  ]);
  res.json({
    success: true,
    data: {
      roles: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        permissions: r.permissions.map((rp) => rp.permission.key),
      })),
      permissions,
    },
  });
});

adminRouter.get("/admin/users", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const roleFilter = typeof req.query.role === "string" && req.query.role ? (req.query.role as Role) : undefined;
  const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

  const where: Prisma.UserWhereInput = { deletedAt: null };
  if (roleFilter && Object.values(Role).includes(roleFilter)) {
    where.role = roleFilter;
  }
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ];
  }

  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        emailVerified: true,
        suspended: true,
        createdAt: true,
        agentProfile: { select: { agencyName: true, reraId: true, verified: true } },
        permissionOverrides: { include: { permission: { select: { key: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where }),
  ]);
  res.json({
    success: true,
    data: {
      items: items.map((u) => ({
        ...u,
        permissionOverrides: u.permissionOverrides.map((po) => ({
          key: po.permission.key,
          granted: po.granted,
        })),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    },
  });
});

adminRouter.patch("/admin/users/:id/status", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      suspended: z.boolean().optional(),
      emailVerified: z.boolean().optional(),
      verifyAgent: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const targetId = pathParam(req, "id");
  if (targetId === req.user.id && parsed.data.suspended) {
    res.status(409).json({ success: false, error: "You cannot suspend your own account" });
    return;
  }
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!target) {
    res.status(404).json({ success: false, error: "User not found" });
    return;
  }
  if (target.role === Role.SUPER_ADMIN && req.user.role !== Role.SUPER_ADMIN) {
    res.status(403).json({ success: false, error: "Only a super administrator may manage a super-administrator account" });
    return;
  }
  if (target.role === Role.SUPER_ADMIN && parsed.data.suspended) {
    const activeSuperAdmins = await db.user.count({
      where: { role: Role.SUPER_ADMIN, suspended: false, deletedAt: null },
    });
    if (activeSuperAdmins <= 1) {
      res.status(409).json({ success: false, error: "The last active super administrator cannot be suspended" });
      return;
    }
  }
  const updated = await db.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: target.id },
      data: {
        ...(parsed.data.suspended !== undefined ? { suspended: parsed.data.suspended } : {}),
        ...(parsed.data.emailVerified !== undefined ? { emailVerified: parsed.data.emailVerified } : {}),
      },
      select: { id: true, name: true, email: true, role: true, suspended: true, emailVerified: true },
    });
    if (parsed.data.suspended) {
      await tx.refreshSession.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    if (parsed.data.verifyAgent !== undefined && target.role === Role.AGENT) {
      await tx.agentProfile.updateMany({
        where: { userId: target.id },
        data: { verified: parsed.data.verifyAgent },
      });
    }
    await recordAudit(
      tx,
      req,
      parsed.data.suspended ? "USER_SUSPENDED" : "USER_STATUS_UPDATED",
      "User",
      target.id,
      parsed.data,
    );
    return user;
  });
  res.json({ success: true, data: updated });
});

adminRouter.patch("/admin/users/:id/role", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({ role: z.enum(["BUYER", "OWNER", "AGENT", "DEVELOPER", "ADMIN"]) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (parsed.data.role === "ADMIN" && req.user.role !== Role.SUPER_ADMIN) {
    res.status(403).json({ success: false, error: "Only a super administrator may assign the ADMIN role" });
    return;
  }
  const targetId = pathParam(req, "id");
  if (targetId === req.user.id) {
    res.status(409).json({ success: false, error: "Use a different administrator account to change your own role" });
    return;
  }
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!target) {
    res.status(404).json({ success: false, error: "User not found" });
    return;
  }
  if (target.role === Role.SUPER_ADMIN) {
    res.status(409).json({ success: false, error: "Super-administrator roles are managed through the database bootstrap process" });
    return;
  }
  if (target.role === Role.ADMIN && req.user.role !== Role.SUPER_ADMIN) {
    res.status(403).json({ success: false, error: "Only a super administrator may modify an administrator's role" });
    return;
  }

  const nextRole = parsed.data.role as Role;
  const updated = await db.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: target.id },
      data: { role: nextRole },
      select: { id: true, name: true, email: true, role: true },
    });
    const roleDef = await tx.roleDefinition.findUnique({ where: { code: nextRole }, select: { id: true } });
    if (roleDef) {
      await tx.userRoleAssignment.deleteMany({ where: { userId: target.id } });
      await tx.userRoleAssignment.create({ data: { userId: target.id, roleId: roleDef.id } });
    }
    await recordAudit(tx, req, `USER_ROLE_${parsed.data.role}`, "User", target.id);
    return user;
  });
  res.json({ success: true, data: updated });
});

adminRouter.put("/admin/users/:id/permissions", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      overrides: z.array(
        z.object({
          key: z.string().trim().min(2).max(80),
          granted: z.boolean(),
        }),
      ),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const targetId = pathParam(req, "id");
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!target) {
    res.status(404).json({ success: false, error: "User not found" });
    return;
  }
  if (target.role === Role.SUPER_ADMIN) {
    res.status(409).json({ success: false, error: "Super-administrator permissions cannot be overridden" });
    return;
  }

  const permissions = await db.permission.findMany({
    where: { key: { in: parsed.data.overrides.map((o) => o.key) } },
  });
  const permByKey = new Map(permissions.map((p) => [p.key, p.id]));

  await db.$transaction(async (tx) => {
    await tx.userPermissionOverride.deleteMany({ where: { userId: target.id } });
    for (const override of parsed.data.overrides) {
      const permissionId = permByKey.get(override.key);
      if (!permissionId) continue;
      await tx.userPermissionOverride.create({
        data: {
          userId: target.id,
          permissionId,
          granted: override.granted,
        },
      });
    }
    await recordAudit(tx, req, "USER_PERMISSIONS_UPDATED", "User", target.id, {
      count: parsed.data.overrides.length,
    });
  });
  res.json({ success: true, data: { updated: true } });
});

// ==================== E. ENQUIRY, VISIT & CONTACT MANAGEMENT ====================

const enquiryStatuses = Object.values(EnquiryStatus);
adminRouter.get("/admin/enquiries", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const query = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
      status: z.enum(enquiryStatuses as [string, ...string[]]).optional(),
      q: z.string().trim().max(100).optional(),
    })
    .safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ success: false, error: firstIssue(query.error) });
    return;
  }
  const where: Prisma.EnquiryWhereInput = {};
  if (query.data.status) where.status = query.data.status as EnquiryStatus;
  if (query.data.q) {
    where.OR = [
      { name: { contains: query.data.q, mode: "insensitive" } },
      { email: { contains: query.data.q, mode: "insensitive" } },
      { phone: { contains: query.data.q } },
      { property: { title: { contains: query.data.q, mode: "insensitive" } } },
      { developer: { name: { contains: query.data.q, mode: "insensitive" } } },
      { project: { name: { contains: query.data.q, mode: "insensitive" } } },
    ];
  }
  const [items, total] = await Promise.all([
    db.enquiry.findMany({
      where,
      include: {
        property: { select: { id: true, title: true, slug: true } },
        developer: { select: { id: true, name: true, slug: true } },
        project: { select: { id: true, name: true, slug: true } },
        user: { select: { id: true, name: true, email: true } },
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        activities: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      skip: (query.data.page - 1) * query.data.limit,
      take: query.data.limit,
    }),
    db.enquiry.count({ where }),
  ]);
  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page: query.data.page,
        limit: query.data.limit,
        total,
        totalPages: Math.ceil(total / query.data.limit),
      },
    },
  });
});

adminRouter.patch("/admin/enquiries/:id/status", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      status: z.nativeEnum(EnquiryStatus),
      note: z.string().trim().max(2000).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const current = await db.enquiry.findUnique({ where: { id: pathParam(req, "id") } });
  if (!current) {
    res.status(404).json({ success: false, error: "Enquiry not found" });
    return;
  }
  const updated = await db.$transaction(async (tx) => {
    const enquiry = await tx.enquiry.update({ where: { id: current.id }, data: { status: parsed.data.status } });
    await tx.enquiryActivity.create({
      data: {
        enquiryId: enquiry.id,
        actorId: req.user!.id,
        action: `STATUS_${parsed.data.status}`,
        note: parsed.data.note,
      },
    });
    if (enquiry.userId) {
      await tx.notification.create({
        data: {
          userId: enquiry.userId,
          title: "Enquiry status updated",
          body: `Your enquiry status is now ${parsed.data.status.replaceAll("_", " ").toLowerCase()}.`,
        },
      });
    }
    return enquiry;
  });
  res.json({ success: true, data: updated });
});

adminRouter.patch("/admin/enquiries/:id/assign", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ assignedToId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const [enquiry, assignee] = await Promise.all([
    db.enquiry.findUnique({ where: { id: pathParam(req, "id") }, select: { id: true } }),
    db.user.findFirst({
      where: {
        id: parsed.data.assignedToId,
        role: { in: [Role.OWNER, Role.AGENT, Role.DEVELOPER, Role.ADMIN, Role.SUPER_ADMIN] },
        suspended: false,
        deletedAt: null,
      },
      select: { id: true, name: true },
    }),
  ]);
  if (!enquiry) {
    res.status(404).json({ success: false, error: "Enquiry not found" });
    return;
  }
  if (!assignee) {
    res.status(400).json({ success: false, error: "Choose an active owner, agent, developer, or administrator" });
    return;
  }
  const updated = await db.$transaction(async (tx) => {
    const assigned = await tx.enquiry.update({ where: { id: enquiry.id }, data: { assignedToId: assignee.id } });
    await tx.enquiryActivity.create({
      data: { enquiryId: enquiry.id, actorId: req.user!.id, action: "ASSIGNED", note: `Assigned to ${assignee.name}` },
    });
    await tx.notification.create({
      data: {
        userId: assignee.id,
        title: "New lead assigned",
        body: `An enquiry has been assigned to you for follow-up.`,
      },
    });
    return assigned;
  });
  res.json({ success: true, data: updated });
});

adminRouter.post("/admin/enquiries/:id/notes", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z.object({ note: z.string().trim().min(1).max(2000) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const enquiry = await db.enquiry.findUnique({ where: { id: pathParam(req, "id") }, select: { id: true } });
  if (!enquiry) {
    res.status(404).json({ success: false, error: "Enquiry not found" });
    return;
  }
  const activity = await db.enquiryActivity.create({
    data: { enquiryId: enquiry.id, actorId: req.user.id, action: "INTERNAL_NOTE", note: parsed.data.note },
  });
  res.status(201).json({ success: true, data: activity });
});

adminRouter.patch("/admin/visits/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      status: z.nativeEnum(VisitStatus),
      date: z.string().datetime().optional(),
      timeSlot: timeSlotSchema.optional(),
      notes: z.string().trim().max(1000).optional(),
      assignedToId: z.string().trim().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const current = await db.propertyVisit.findUnique({ where: { id: pathParam(req, "id") } });
  if (!current) {
    res.status(404).json({ success: false, error: "Visit not found" });
    return;
  }
  const date = parsed.data.date ? new Date(parsed.data.date) : current.date;
  const timeSlot = parsed.data.timeSlot ?? current.timeSlot;
  if (
    new Set<VisitStatus>([VisitStatus.APPROVED, VisitStatus.SCHEDULED]).has(parsed.data.status) &&
    date.getTime() <= Date.now()
  ) {
    res.status(400).json({ success: false, error: "Confirmed visit dates must be in the future" });
    return;
  }
  const result = await db.$transaction(
    async (tx) => {
      if (new Set<VisitStatus>([VisitStatus.APPROVED, VisitStatus.SCHEDULED]).has(parsed.data.status)) {
        await lockVisitDay(tx, current.propertyId, date);
        if (await slotIsBooked(tx, current.propertyId, date, timeSlot, current.id)) return null;
      }
      const updated = await tx.propertyVisit.update({
        where: { id: current.id },
        data: {
          status: parsed.data.status,
          date,
          timeSlot,
          notes: parsed.data.notes,
          ...(parsed.data.assignedToId !== undefined ? { assignedToId: parsed.data.assignedToId || null } : {}),
        },
      });
      await tx.notification.create({
        data: {
          userId: current.userId,
          title: "Property visit updated",
          body: `Your visit status is now ${parsed.data.status.toLowerCase()}.`,
        },
      });
      return updated;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!result) {
    res.status(409).json({ success: false, error: "That appointment time is already booked" });
    return;
  }
  res.json({ success: true, data: result });
});

adminRouter.get("/admin/contact-messages", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const [items, total] = await Promise.all([
    db.contactMessage.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    db.contactMessage.count(),
  ]);
  res.json({
    success: true,
    data: { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } },
  });
});

adminRouter.patch("/admin/contact-messages/:id/status", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z.object({ status: z.enum(["NEW", "CONTACTED", "RESOLVED", "CLOSED"]) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const updated = await db.contactMessage.updateMany({
    where: { id: pathParam(req, "id") },
    data: { status: parsed.data.status },
  });
  if (updated.count === 0) {
    res.status(404).json({ success: false, error: "Contact message not found" });
    return;
  }
  res.json({ success: true, data: { updated: true } });
});

// ==================== F. CONTENT MANAGEMENT (CMS) & AUDIT LOGS ====================

const bannerWriteSchema = z.object({
  title: z.string().trim().min(3).max(180),
  subtitle: z.string().trim().max(400).nullable().optional(),
  eyebrow: z.string().trim().max(120).nullable().optional(),
  imageUrl: z.string().trim().refine(isAllowedImageUrl, "Banner image URL must use HTTPS or an uploaded media path"),
  ctaLabel: z.string().trim().max(80).nullable().optional(),
  ctaUrl: z.string().trim().max(240).nullable().optional(),
  placement: z.string().trim().max(60).default("HOME_HERO"),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

adminRouter.get("/admin/cms/banners", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const items = await db.cmsBanner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  res.json({ success: true, data: items });
});

adminRouter.post("/admin/cms/banners", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = bannerWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const created = await db.cmsBanner.create({ data: parsed.data });
  await recordAudit(db, req, "CMS_BANNER_CREATED", "CmsBanner", created.id);
  res.status(201).json({ success: true, data: created });
});

adminRouter.put("/admin/cms/banners/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = bannerWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const updated = await db.cmsBanner.update({ where: { id: pathParam(req, "id") }, data: parsed.data });
  await recordAudit(db, req, "CMS_BANNER_UPDATED", "CmsBanner", updated.id);
  res.json({ success: true, data: updated });
});

adminRouter.delete("/admin/cms/banners/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  await db.cmsBanner.deleteMany({ where: { id: pathParam(req, "id") } });
  await recordAudit(db, req, "CMS_BANNER_DELETED", "CmsBanner", pathParam(req, "id"));
  res.json({ success: true, data: { deleted: true } });
});

// Testimonials & Reviews
adminRouter.get("/admin/cms/reviews", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const items = await db.review.findMany({
    include: {
      developer: { select: { name: true } },
      project: { select: { name: true } },
      property: { select: { title: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: items });
});

adminRouter.post("/admin/cms/reviews", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      authorName: z.string().trim().min(2).max(100),
      authorRole: z.string().trim().max(100).nullable().optional(),
      rating: z.number().int().min(1).max(5).default(5),
      title: z.string().trim().max(160).nullable().optional(),
      comment: z.string().trim().min(10).max(2000),
      isTestimonial: z.boolean().default(true),
      approved: z.boolean().default(true),
      featured: z.boolean().default(true),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const created = await db.review.create({ data: parsed.data });
  await recordAudit(db, req, "CMS_REVIEW_CREATED", "Review", created.id);
  res.status(201).json({ success: true, data: created });
});

adminRouter.patch("/admin/cms/reviews/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      approved: z.boolean().optional(),
      featured: z.boolean().optional(),
      isTestimonial: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const updated = await db.review.update({ where: { id: pathParam(req, "id") }, data: parsed.data });
  res.json({ success: true, data: updated });
});

adminRouter.delete("/admin/cms/reviews/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  await db.review.deleteMany({ where: { id: pathParam(req, "id") } });
  res.json({ success: true, data: { deleted: true } });
});

// Blog Posts
const blogWriteSchema = z.object({
  title: z.string().trim().min(5).max(180),
  slug: z.string().trim().min(3).max(180).optional(),
  excerpt: z.string().trim().min(15).max(500),
  content: z.string().trim().min(30).max(50000),
  coverImageUrl: z
    .string()
    .trim()
    .refine(isAllowedImageUrl, "Cover image must use HTTPS or an uploaded media path")
    .nullable()
    .optional(),
  category: z.string().trim().max(80).default("Market Insights"),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  published: z.boolean().default(true),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
});

adminRouter.get("/admin/cms/blogs", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const items = await db.blogPost.findMany({ orderBy: { createdAt: "desc" } });
  res.json({ success: true, data: items });
});

adminRouter.post("/admin/cms/blogs", async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = blogWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const slug = parsed.data.slug ? slugify(parsed.data.slug) : `${slugify(parsed.data.title)}-${crypto.randomBytes(3).toString("hex")}`;
  const created = await db.blogPost.create({
    data: {
      ...parsed.data,
      slug,
      authorId: req.user.id,
      publishedAt: parsed.data.published ? new Date() : null,
    },
  });
  await recordAudit(db, req, "CMS_BLOG_CREATED", "BlogPost", created.id);
  res.status(201).json({ success: true, data: created });
});

adminRouter.put("/admin/cms/blogs/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = blogWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const updated = await db.blogPost.update({
    where: { id: pathParam(req, "id") },
    data: {
      ...parsed.data,
      ...(parsed.data.slug ? { slug: slugify(parsed.data.slug) } : {}),
      ...(parsed.data.published === true ? { publishedAt: new Date() } : {}),
    },
  });
  res.json({ success: true, data: updated });
});

adminRouter.delete("/admin/cms/blogs/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  await db.blogPost.deleteMany({ where: { id: pathParam(req, "id") } });
  res.json({ success: true, data: { deleted: true } });
});

// SEO Metadata
adminRouter.get("/admin/cms/seo", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const items = await db.seoConfig.findMany({ orderBy: { routePath: "asc" } });
  res.json({ success: true, data: items });
});

adminRouter.put("/admin/cms/seo", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = z
    .object({
      routePath: z.string().trim().startsWith("/").max(160),
      title: z.string().trim().min(5).max(160),
      description: z.string().trim().min(10).max(320),
      keywords: z.string().trim().max(400).nullable().optional(),
      ogImageUrl: z.string().url().nullable().optional(),
      canonicalUrl: z.string().url().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const upserted = await db.seoConfig.upsert({
    where: { routePath: parsed.data.routePath },
    create: parsed.data,
    update: parsed.data,
  });
  await recordAudit(db, req, "CMS_SEO_UPDATED", "SeoConfig", upserted.id, { routePath: upserted.routePath });
  res.json({ success: true, data: upserted });
});

// Audit logs
adminRouter.get("/admin/audit-logs", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const logs = await db.activityLog.findMany({
    include: { actor: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json({ success: true, data: logs });
});
