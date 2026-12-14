import crypto from "node:crypto";
import { ConstructionStatus, ListingStatus, Prisma, ProjectType, Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { getDatabase } from "../db/prisma.js";
import { isAdmin, optionalAuth, recordAudit, requireAuth, requireRole } from "../middleware/security.js";
import { firstIssue, isAllowedImageUrl, pathParam, slugify } from "../utils/helpers.js";
import {
  projectInclude,
  propertyInclude,
  serializeProject,
  serializeProperty,
} from "../utils/serializers.js";

export const projectsRouter = Router();

const projectQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  q: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  developer: z.string().trim().max(100).optional(),
  projectType: z.nativeEnum(ProjectType).optional(),
  category: z.string().trim().max(100).optional(),
  constructionStatus: z.nativeEnum(ConstructionStatus).optional(),
  reraNumber: z.string().trim().max(80).optional(),
  featured: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
});

projectsRouter.get("/projects/mine", requireAuth, requireRole(Role.DEVELOPER, Role.ADMIN, Role.SUPER_ADMIN), async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const where: Prisma.ProjectWhereInput = { deletedAt: null };
  if (!isAdmin(req.user.role)) {
    where.developer = { managerUserId: req.user.id };
  }
  const items = await db.project.findMany({
    where,
    include: projectInclude,
    orderBy: { updatedAt: "desc" },
  });
  res.json({ success: true, data: items.map(serializeProject) });
});

projectsRouter.get("/projects", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = projectQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const filters = parsed.data;
  const where: Prisma.ProjectWhereInput = { status: ListingStatus.PUBLISHED, deletedAt: null };
  const and: Prisma.ProjectWhereInput[] = [];

  if (filters.city) and.push({ city: { contains: filters.city, mode: "insensitive" } });
  if (filters.state) and.push({ state: { contains: filters.state, mode: "insensitive" } });
  if (filters.projectType) and.push({ projectType: filters.projectType });
  if (filters.category) and.push({ category: { contains: filters.category, mode: "insensitive" } });
  if (filters.constructionStatus) and.push({ constructionStatus: filters.constructionStatus });
  if (filters.reraNumber) and.push({ reraNumber: { contains: filters.reraNumber, mode: "insensitive" } });
  if (filters.featured !== undefined) and.push({ featured: filters.featured });
  if (filters.developer) {
    and.push({
      developer: {
        OR: [
          { id: filters.developer },
          { slug: filters.developer },
          { name: { contains: filters.developer, mode: "insensitive" } },
        ],
      },
    });
  }
  if (filters.q) {
    and.push({
      OR: [
        { name: { contains: filters.q, mode: "insensitive" } },
        { description: { contains: filters.q, mode: "insensitive" } },
        { city: { contains: filters.q, mode: "insensitive" } },
        { localityName: { contains: filters.q, mode: "insensitive" } },
        { developer: { name: { contains: filters.q, mode: "insensitive" } } },
      ],
    });
  }
  if (and.length) where.AND = and;

  const orderBy: Prisma.ProjectOrderByWithRelationInput =
    filters.sort === "price_asc"
      ? { minPrice: "asc" }
      : filters.sort === "price_desc"
        ? { minPrice: "desc" }
        : { createdAt: "desc" };

  const [items, total] = await Promise.all([
    db.project.findMany({
      where,
      include: projectInclude,
      orderBy,
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    db.project.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map(serializeProject),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    },
  });
});

projectsRouter.get("/projects/:id", optionalAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const project = await db.project.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    include: {
      ...projectInclude,
      developer: {
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
          headquarters: true,
          primarySegment: true,
          verified: true,
          websiteUrl: true,
          managerUserId: true,
        },
      },
    },
  });
  if (!project) {
    res.status(404).json({ success: false, error: "Project not found" });
    return;
  }

  const isPublic = project.status === ListingStatus.PUBLISHED;
  const canPreview =
    req.user && (isAdmin(req.user.role) || project.developer.managerUserId === req.user.id);
  if (!isPublic && !canPreview) {
    res.status(404).json({ success: false, error: "Project not found" });
    return;
  }

  const [properties, similarProjects] = await Promise.all([
    db.property.findMany({
      where: { projectId: project.id, status: ListingStatus.PUBLISHED, deletedAt: null },
      include: propertyInclude,
      orderBy: { price: "asc" },
    }),
    db.project.findMany({
      where: {
        id: { not: project.id },
        status: ListingStatus.PUBLISHED,
        deletedAt: null,
        OR: [{ developerId: project.developerId }, { city: project.city }],
      },
      include: projectInclude,
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  res.json({
    success: true,
    data: {
      ...serializeProject(project),
      properties: properties.map(serializeProperty),
      similarProjects: similarProjects.map(serializeProject),
    },
  });
});

export const projectWriteSchema = z.object({
  name: z.string().trim().min(3).max(160),
  developerId: z.string().min(1),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  locality: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  pinCode: z.string().trim().max(12).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  nearbyLandmarks: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  category: z.string().trim().min(2).max(100).default("Residential Projects"),
  projectType: z.nativeEnum(ProjectType).default(ProjectType.RESIDENTIAL),
  description: z.string().trim().min(20).max(10000),
  highlights: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  amenities: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  constructionStatus: z.nativeEnum(ConstructionStatus).default(ConstructionStatus.UNDER_CONSTRUCTION),
  launchDate: z.string().datetime().optional().nullable(),
  possessionDate: z.string().datetime().optional().nullable(),
  reraNumber: z.string().trim().max(100).optional().nullable(),
  minPrice: z.number().positive().optional().nullable(),
  maxPrice: z.number().positive().optional().nullable(),
  totalUnits: z.number().int().min(0).optional().nullable(),
  availableUnits: z.number().int().min(0).optional().nullable(),
  brochureUrl: z.string().url().optional().nullable(),
  featured: z.boolean().default(false),
  verified: z.boolean().default(false),
  status: z.nativeEnum(ListingStatus).optional(),
  images: z
    .array(z.string().trim().refine(isAllowedImageUrl, "Provide valid HTTPS or uploaded image URLs"))
    .max(20)
    .default([]),
});

projectsRouter.post(
  "/projects",
  requireAuth,
  requireRole(Role.DEVELOPER, Role.ADMIN, Role.SUPER_ADMIN),
  async (req, res) => {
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
      res.status(404).json({ success: false, error: "Assigned developer was not found" });
      return;
    }
    if (!isAdmin(req.user.role) && developer.managerUserId !== req.user.id) {
      res.status(403).json({ success: false, error: "You may only create projects for your assigned developer account" });
      return;
    }

    const baseSlug = slugify(`${developer.name}-${data.name}`) || "project";
    const existingSlug = await db.project.findUnique({ where: { slug: baseSlug }, select: { id: true } });
    const slug = existingSlug ? `${baseSlug}-${crypto.randomBytes(3).toString("hex")}` : baseSlug;
    const adminActor = isAdmin(req.user.role);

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

      const project = await tx.project.create({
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
          featured: adminActor ? data.featured : false,
          verified: adminActor ? data.verified : false,
          status: adminActor ? (data.status ?? ListingStatus.PUBLISHED) : ListingStatus.PENDING_APPROVAL,
          images: {
            create: data.images.map((url, sortOrder) => ({
              url,
              isCover: sortOrder === 0,
              sortOrder,
            })),
          },
        },
        include: projectInclude,
      });
      await recordAudit(tx, req, "PROJECT_CREATED", "Project", project.id, { developerId: developer.id });
      return project;
    });

    res.status(201).json({ success: true, data: serializeProject(created) });
  },
);
