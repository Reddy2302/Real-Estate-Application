import { ListingStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { getDatabase } from "../db/prisma.js";
import { firstIssue, pathParam } from "../utils/helpers.js";
import {
  developerInclude,
  projectInclude,
  propertyInclude,
  serializeDeveloper,
  serializeMetric,
  serializeProject,
  serializeProperty,
} from "../utils/serializers.js";

export const developersRouter = Router();

const developerQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  featured: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  verified: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  headquarters: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  segment: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
});

developersRouter.get("/developers", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = developerQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const { page, limit, featured, verified, headquarters, city, segment, q } = parsed.data;
  const where: Prisma.DeveloperWhereInput = { active: true, deletedAt: null };
  const and: Prisma.DeveloperWhereInput[] = [];

  if (featured !== undefined) and.push({ featured });
  if (verified !== undefined) and.push({ verified });
  if (headquarters) and.push({ headquarters: { contains: headquarters, mode: "insensitive" } });
  if (city) {
    and.push({
      OR: [
        { headquarters: { contains: city, mode: "insensitive" } },
        { operatingLocations: { has: city } },
      ],
    });
  }
  if (segment) {
    and.push({
      OR: [
        { primarySegment: { contains: segment, mode: "insensitive" } },
        { segments: { has: segment } },
      ],
    });
  }
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { headquarters: { contains: q, mode: "insensitive" } },
        { primarySegment: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (and.length) where.AND = and;

  const [items, total] = await Promise.all([
    db.developer.findMany({
      where,
      include: developerInclude,
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.developer.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map(serializeDeveloper),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    },
  });
});

developersRouter.get("/developers/:id", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const developer = await db.developer.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      active: true,
      deletedAt: null,
    },
    include: developerInclude,
  });
  if (!developer) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }

  const [projects, properties, reviews] = await Promise.all([
    db.project.findMany({
      where: { developerId: developer.id, status: ListingStatus.PUBLISHED, deletedAt: null },
      include: projectInclude,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    }),
    db.property.findMany({
      where: { developerId: developer.id, status: ListingStatus.PUBLISHED, deletedAt: null },
      include: propertyInclude,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 24,
    }),
    db.review.findMany({
      where: { developerId: developer.id, approved: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const serializedProjects = projects.map(serializeProject);
  const residentialProjects = serializedProjects.filter(
    (p) => p.projectType === "RESIDENTIAL" || p.projectType === "PLOTTED" || p.projectType === "MIXED_USE",
  );
  const commercialProjects = serializedProjects.filter(
    (p) => p.projectType === "COMMERCIAL" || p.projectType === "MIXED_USE",
  );

  const projectsByCategory: Record<string, typeof serializedProjects> = {};
  for (const project of serializedProjects) {
    const key = project.category || "Residential Projects";
    if (!projectsByCategory[key]) projectsByCategory[key] = [];
    projectsByCategory[key].push(project);
  }

  const gallery = serializedProjects.flatMap((p) =>
    p.imageItems.map((img) => ({
      id: img.id,
      url: img.url,
      caption: img.caption ?? p.name,
      projectSlug: p.slug,
      projectName: p.name,
    })),
  );

  res.json({
    success: true,
    data: {
      ...serializeDeveloper(developer),
      projects: serializedProjects,
      residentialProjects,
      commercialProjects,
      projectsByCategory,
      properties: properties.map(serializeProperty),
      projectGallery: gallery,
      reviews,
    },
  });
});

developersRouter.get("/developers/:id/projects", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const developer = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], active: true, deletedAt: null },
    select: { id: true, name: true, slug: true },
  });
  if (!developer) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }

  const projectType = typeof req.query.projectType === "string" ? req.query.projectType.trim().toUpperCase() : undefined;
  const category = typeof req.query.category === "string" ? req.query.category.trim() : undefined;

  const where: Prisma.ProjectWhereInput = {
    developerId: developer.id,
    status: ListingStatus.PUBLISHED,
    deletedAt: null,
  };
  if (projectType && ["RESIDENTIAL", "COMMERCIAL", "MIXED_USE", "PLOTTED"].includes(projectType)) {
    where.projectType = projectType as Prisma.EnumProjectTypeFilter["equals"];
  }
  if (category) {
    where.category = { equals: category, mode: "insensitive" };
  }

  const projects = await db.project.findMany({
    where,
    include: projectInclude,
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });

  res.json({
    success: true,
    data: {
      developer,
      items: projects.map(serializeProject),
    },
  });
});

developersRouter.get("/developers/:id/metrics", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const developer = await db.developer.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], active: true, deletedAt: null },
    select: { id: true, name: true, slug: true },
  });
  if (!developer) {
    res.status(404).json({ success: false, error: "Developer not found" });
    return;
  }
  const metrics = await db.developerMetric.findMany({
    where: { developerId: developer.id },
    orderBy: [{ financialYear: "desc" }, { reportingDate: "desc" }],
  });
  res.json({
    success: true,
    data: {
      developer,
      items: metrics.map(serializeMetric),
    },
  });
});
