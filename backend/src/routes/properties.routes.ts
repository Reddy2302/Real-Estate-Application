import crypto from "node:crypto";
import { ConstructionStatus, Furnishing, ListingStatus, Prisma, Role, TransactionType } from "@prisma/client";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getDatabase } from "../db/prisma.js";
import {
  adminRoles,
  isAdmin,
  listingRoles,
  optionalAuth,
  recordAudit,
  requireAuth,
  requireRole,
} from "../middleware/security.js";
import { firstIssue, isAllowedImageUrl, isUniqueConstraintError, pathParam, slugify } from "../utils/helpers.js";
import { propertyInclude, serializeProperty } from "../utils/serializers.js";

export const propertiesRouter = Router();

const COMMERCIAL_CATEGORIES = ["Commercial", "Commercial Property", "Commercial Properties", "Office Space", "Office Spaces", "Shop", "Shops", "Retail Shop"];

const CATEGORY_SYNONYMS: Record<string, string[]> = {
  apartment: ["Apartment", "Apartments", "Luxury Apartment", "Flat"],
  apartments: ["Apartment", "Apartments", "Luxury Apartment", "Flat"],
  "luxury apartment": ["Luxury Apartment", "Apartment", "Apartments"],
  "luxury apartments": ["Luxury Apartment", "Apartment", "Apartments"],
  "independent house": ["Independent House", "Independent Houses", "House"],
  "independent houses": ["Independent House", "Independent Houses", "House"],
  villa: ["Villa", "Villas", "Independent Villa"],
  villas: ["Villa", "Villas", "Independent Villa"],
  "independent villa": ["Independent Villa", "Villa", "Villas"],
  plot: ["Plot", "Residential Plot", "Residential Plots", "Residential Land", "Land"],
  "residential plot": ["Plot", "Residential Plot", "Residential Plots", "Residential Land", "Land"],
  "residential plots": ["Plot", "Residential Plot", "Residential Plots", "Residential Land", "Land"],
  "residential land": ["Residential Land", "Residential Plot", "Plot", "Land"],
  commercial: COMMERCIAL_CATEGORIES,
  "commercial property": COMMERCIAL_CATEGORIES,
  "commercial properties": COMMERCIAL_CATEGORIES,
  "office space": ["Office Space", "Office Spaces", "Commercial Office"],
  "office spaces": ["Office Space", "Office Spaces", "Commercial Office"],
  shop: ["Shop", "Shops", "Retail Shop", "Showroom"],
  shops: ["Shop", "Shops", "Retail Shop", "Showroom"],
  "retail shop": ["Shop", "Shops", "Retail Shop", "Showroom"],
  pg: ["PG", "PG & Co-living", "PG and Co-living", "Co-living"],
  "pg and co-living": ["PG", "PG & Co-living", "PG and Co-living", "Co-living"],
  "pg & co-living": ["PG", "PG & Co-living", "PG and Co-living", "Co-living"],
  penthouse: ["Penthouse", "Premium Penthouse"],
};

export const propertyQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    q: z.string().trim().max(120).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    locality: z.string().trim().max(100).optional(),
    area: z.string().trim().max(100).optional(),
    landmark: z.string().trim().max(120).optional(),
    pinCode: z.string().trim().max(12).optional(),
    transactionType: z.enum(["SALE", "RENT", "LEASE", "COMMERCIAL"]).optional(),
    category: z.string().trim().max(120).optional(),
    bhk: z.string().trim().max(10).optional(),
    bathrooms: z.coerce.number().int().min(1).max(20).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minArea: z.coerce.number().min(0).optional(),
    maxArea: z.coerce.number().min(0).optional(),
    furnishing: z.nativeEnum(Furnishing).optional(),
    constructionStatus: z.nativeEnum(ConstructionStatus).optional(),
    readyToMove: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    underConstruction: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    newProjects: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    developer: z.string().trim().max(120).optional(),
    project: z.string().trim().max(120).optional(),
    reraNumber: z.string().trim().max(100).optional(),
    reraVerified: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    amenity: z.string().trim().max(80).optional(),
    amenities: z.string().trim().max(400).optional(),
    availability: z.enum(["AVAILABLE", "PUBLISHED", "SOLD", "RENTED", "ALL"]).optional(),
    featured: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    sort: z
      .enum(["newest", "price_asc", "price_desc", "updated", "recently_updated", "most_viewed"])
      .default("newest"),
  })
  .refine(
    (value) => value.minPrice === undefined || value.maxPrice === undefined || value.minPrice <= value.maxPrice,
    { message: "Minimum price must not exceed maximum price" },
  );

export function buildPublicPropertyWhere(filters: z.infer<typeof propertyQuerySchema>): Prisma.PropertyWhereInput {
  const statusFilter: Prisma.PropertyWhereInput =
    filters.availability === "SOLD"
      ? { status: ListingStatus.SOLD }
      : filters.availability === "RENTED"
        ? { status: ListingStatus.RENTED }
        : filters.availability === "ALL"
          ? { status: { in: [ListingStatus.PUBLISHED, ListingStatus.SOLD, ListingStatus.RENTED] } }
          : { status: ListingStatus.PUBLISHED };

  const where: Prisma.PropertyWhereInput = { ...statusFilter, deletedAt: null };
  const and: Prisma.PropertyWhereInput[] = [];

  if (filters.featured !== undefined) and.push({ featured: filters.featured });
  if (filters.city) {
    const cityNorm = filters.city.toLowerCase();
    if (cityNorm === "delhi ncr" || cityNorm === "delhi-ncr" || cityNorm === "ncr") {
      and.push({
        locality: {
          is: {
            city: {
              is: {
                OR: [
                  { name: { contains: "Gurugram", mode: "insensitive" } },
                  { name: { contains: "Delhi", mode: "insensitive" } },
                  { name: { contains: "Noida", mode: "insensitive" } },
                ],
              },
            },
          },
        },
      });
    } else if (cityNorm === "bangalore" || cityNorm === "bangaluru" || cityNorm === "bengalooru") {
      and.push({ locality: { is: { city: { is: { name: { contains: "Bengaluru", mode: "insensitive" } } } } } });
    } else {
      and.push({ locality: { is: { city: { is: { name: { contains: filters.city, mode: "insensitive" } } } } } });
    }
  }
  if (filters.state) {
    and.push({ locality: { is: { city: { is: { state: { contains: filters.state, mode: "insensitive" } } } } } });
  }
  if (filters.locality) {
    and.push({ locality: { is: { name: { contains: filters.locality, mode: "insensitive" } } } });
  }
  if (filters.area) {
    and.push({
      OR: [
        { address: { contains: filters.area, mode: "insensitive" } },
        { locality: { is: { name: { contains: filters.area, mode: "insensitive" } } } },
      ],
    });
  }
  if (filters.landmark) {
    and.push({
      OR: [
        { address: { contains: filters.landmark, mode: "insensitive" } },
        { description: { contains: filters.landmark, mode: "insensitive" } },
        { nearbyLandmarks: { has: filters.landmark } },
      ],
    });
  }
  if (filters.pinCode) and.push({ pinCode: { contains: filters.pinCode } });

  if (filters.transactionType === "COMMERCIAL") {
    and.push({
      OR: COMMERCIAL_CATEGORIES.map((cat) => ({ category: { equals: cat, mode: "insensitive" as const } })),
    });
  } else if (filters.transactionType) {
    and.push({ transactionType: filters.transactionType as TransactionType });
  }

  if (filters.category) {
    const normalized = filters.category.toLowerCase();
    const candidates = CATEGORY_SYNONYMS[normalized] ?? [filters.category];
    and.push({
      OR: candidates.map((cat) => ({ category: { equals: cat, mode: "insensitive" as const } })),
    });
  }

  if (filters.bhk) {
    if (filters.bhk.endsWith("+")) {
      const minBhk = Number(filters.bhk.slice(0, -1));
      if (Number.isFinite(minBhk)) and.push({ bhk: { gte: minBhk } });
    } else {
      const exactBhk = Number(filters.bhk);
      if (Number.isFinite(exactBhk)) {
        if (exactBhk >= 4 && filters.bhk === "4") {
          and.push({ bhk: { gte: 4 } });
        } else {
          and.push({ bhk: exactBhk });
        }
      }
    }
  }

  if (filters.bathrooms !== undefined) and.push({ bathrooms: { gte: filters.bathrooms } });
  if (filters.minArea !== undefined) {
    and.push({
      OR: [{ carpetArea: { gte: filters.minArea } }, { builtUpArea: { gte: filters.minArea } }, { plotArea: { gte: filters.minArea } }],
    });
  }
  if (filters.maxArea !== undefined) {
    and.push({
      OR: [{ carpetArea: { lte: filters.maxArea } }, { builtUpArea: { lte: filters.maxArea } }, { plotArea: { lte: filters.maxArea } }],
    });
  }
  if (filters.furnishing) and.push({ furnishing: filters.furnishing });

  if (filters.constructionStatus) {
    and.push({ constructionStatus: filters.constructionStatus });
  } else if (filters.readyToMove) {
    and.push({ constructionStatus: { in: [ConstructionStatus.READY_TO_MOVE, ConstructionStatus.COMPLETED] } });
  } else if (filters.underConstruction) {
    and.push({ constructionStatus: ConstructionStatus.UNDER_CONSTRUCTION });
  }

  if (filters.newProjects) {
    and.push({
      OR: [
        { isNewProject: true },
        { projectId: { not: null } },
        { constructionStatus: ConstructionStatus.NEW_LAUNCH },
      ],
    });
  }

  if (filters.developer) {
    and.push({
      developer: {
        is: {
          OR: [
            { id: filters.developer },
            { slug: filters.developer },
            { name: { contains: filters.developer, mode: "insensitive" } },
          ],
        },
      },
    });
  }

  if (filters.project) {
    and.push({
      project: {
        is: {
          OR: [
            { id: filters.project },
            { slug: filters.project },
            { name: { contains: filters.project, mode: "insensitive" } },
          ],
        },
      },
    });
  }

  if (filters.reraNumber) {
    and.push({ reraNumber: { contains: filters.reraNumber, mode: "insensitive" } });
  } else if (filters.reraVerified) {
    and.push({ reraNumber: { not: null } });
  }

  const amenityNames = [
    ...(filters.amenity ? [filters.amenity] : []),
    ...(filters.amenities
      ? filters.amenities
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean)
      : []),
  ];
  for (const name of amenityNames) {
    and.push({ amenities: { some: { amenity: { name: { equals: name, mode: "insensitive" } } } } });
  }

  if (filters.minPrice !== undefined) {
    and.push({
      OR: [
        { transactionType: TransactionType.RENT, monthlyRent: { gte: filters.minPrice } },
        { transactionType: { not: TransactionType.RENT }, price: { gte: filters.minPrice } },
      ],
    });
  }
  if (filters.maxPrice !== undefined) {
    and.push({
      OR: [
        { transactionType: TransactionType.RENT, monthlyRent: { lte: filters.maxPrice } },
        { transactionType: { not: TransactionType.RENT }, price: { lte: filters.maxPrice } },
      ],
    });
  }
  if (filters.q) {
    and.push({
      OR: [
        { title: { contains: filters.q, mode: "insensitive" } },
        { description: { contains: filters.q, mode: "insensitive" } },
        { address: { contains: filters.q, mode: "insensitive" } },
        { pinCode: { contains: filters.q } },
        { reraNumber: { contains: filters.q, mode: "insensitive" } },
        { locality: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
        { locality: { is: { city: { is: { name: { contains: filters.q, mode: "insensitive" } } } } } },
        { developer: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
        { project: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
      ],
    });
  }
  if (and.length) where.AND = and;
  return where;
}

async function handlePropertySearch(req: Request, res: Response): Promise<void> {
  const db = getDatabase(res);
  if (!db) return;
  const parsed = propertyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const filters = parsed.data;
  const where = buildPublicPropertyWhere(filters);
  const orderBy: Prisma.PropertyOrderByWithRelationInput =
    filters.sort === "price_asc"
      ? { price: "asc" }
      : filters.sort === "price_desc"
        ? { price: "desc" }
        : filters.sort === "updated" || filters.sort === "recently_updated"
          ? { updatedAt: "desc" }
          : filters.sort === "most_viewed"
            ? { viewCount: "desc" }
            : { createdAt: "desc" };

  const [items, total] = await Promise.all([
    db.property.findMany({
      where,
      include: propertyInclude,
      orderBy,
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    db.property.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map(serializeProperty),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    },
  });
}

propertiesRouter.get("/properties/mine", requireAuth, requireRole(...listingRoles), async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const items = await db.property.findMany({
    where: { ownerId: req.user.id, deletedAt: null },
    include: propertyInclude,
    orderBy: { updatedAt: "desc" },
  });
  res.json({ success: true, data: items.map(serializeProperty) });
});

propertiesRouter.get("/properties/recently-viewed", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const recent = await db.recentlyViewedProperty.findMany({
    where: {
      userId: req.user.id,
      property: { status: ListingStatus.PUBLISHED, deletedAt: null },
    },
    include: { property: { include: propertyInclude } },
    orderBy: { viewedAt: "desc" },
    take: 12,
  });
  res.json({
    success: true,
    data: recent.map((entry) => ({
      ...serializeProperty(entry.property),
      viewedAt: entry.viewedAt,
    })),
  });
});

propertiesRouter.get("/properties/featured", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));
  const items = await db.property.findMany({
    where: { status: ListingStatus.PUBLISHED, deletedAt: null, featured: true },
    include: propertyInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json({ success: true, data: items.map(serializeProperty) });
});

propertiesRouter.get("/properties/search", handlePropertySearch);
propertiesRouter.get("/properties", handlePropertySearch);

propertiesRouter.get("/search/suggestions", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const query = String(req.query.q ?? "").trim().slice(0, 100);
  if (!query) {
    res.json({ success: true, data: [] });
    return;
  }
  const [cities, localities, developers, projects] = await Promise.all([
    db.city.findMany({ where: { name: { contains: query, mode: "insensitive" } }, select: { name: true }, take: 5 }),
    db.locality.findMany({
      where: { name: { contains: query, mode: "insensitive" } },
      select: { name: true, city: { select: { name: true } } },
      take: 5,
    }),
    db.developer.findMany({
      where: { name: { contains: query, mode: "insensitive" }, active: true, deletedAt: null },
      select: { name: true },
      take: 4,
    }),
    db.project.findMany({
      where: { name: { contains: query, mode: "insensitive" }, status: ListingStatus.PUBLISHED, deletedAt: null },
      select: { name: true },
      take: 4,
    }),
  ]);
  const suggestions = [
    ...cities.map((c) => c.name),
    ...localities.map((l) => `${l.name}, ${l.city.name}`),
    ...developers.map((d) => d.name),
    ...projects.map((p) => p.name),
  ];
  res.json({ success: true, data: [...new Set(suggestions)].slice(0, 10) });
});

propertiesRouter.get("/locations", async (_req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const [cities, amenities, developers] = await Promise.all([
    db.city.findMany({
      include: { localities: { select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } } },
      orderBy: [{ featured: "desc" }, { name: "asc" }],
    }),
    db.amenity.findMany({ orderBy: { name: "asc" } }),
    db.developer.findMany({
      where: { active: true, deletedAt: null },
      select: { id: true, name: true, slug: true, headquarters: true, verified: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  res.json({ success: true, data: { cities, amenities, developers } });
});

propertiesRouter.get("/agents", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const city = typeof req.query.city === "string" ? req.query.city.trim() : undefined;
  const agents = await db.user.findMany({
    where: {
      role: Role.AGENT,
      suspended: false,
      deletedAt: null,
      ...(city ? { agentProfile: { is: { operatingCities: { has: city } } } } : {}),
    },
    select: {
      id: true,
      name: true,
      agentProfile: {
        select: {
          agencyName: true,
          reraId: true,
          yearsExperience: true,
          bio: true,
          operatingCities: true,
          specializations: true,
          verified: true,
        },
      },
      _count: {
        select: { properties: { where: { status: ListingStatus.PUBLISHED, deletedAt: null } } },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json({
    success: true,
    data: agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      agencyName: agent.agentProfile?.agencyName ?? `${agent.name} Realty`,
      reraId: agent.agentProfile?.reraId ?? null,
      yearsExperience: agent.agentProfile?.yearsExperience ?? null,
      bio: agent.agentProfile?.bio ?? null,
      operatingCities: agent.agentProfile?.operatingCities ?? [],
      specializations: agent.agentProfile?.specializations ?? [],
      verified: agent.agentProfile?.verified ?? false,
      activeListings: agent._count.properties,
    })),
  });
});

propertiesRouter.get("/properties/:id/similar", async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const base = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    include: { locality: { include: { city: true } } },
  });
  if (!base) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }

  const similar = await db.property.findMany({
    where: {
      id: { not: base.id },
      status: ListingStatus.PUBLISHED,
      deletedAt: null,
      OR: [
        { locality: { cityId: base.locality.cityId }, category: base.category },
        { locality: { cityId: base.locality.cityId } },
        { category: base.category, transactionType: base.transactionType },
      ],
    },
    include: propertyInclude,
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 4,
  });
  res.json({ success: true, data: similar.map(serializeProperty) });
});

propertiesRouter.get("/properties/:id", optionalAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    include: propertyInclude,
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const isPublic = new Set<ListingStatus>([ListingStatus.PUBLISHED, ListingStatus.SOLD, ListingStatus.RENTED]).has(property.status);
  const canPreview = req.user && (isAdmin(req.user.role) || property.ownerId === req.user.id);
  if (!isPublic && !canPreview) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  if (!isPublic) {
    res.json({ success: true, data: serializeProperty(property) });
    return;
  }

  const updated = await db.property.update({
    where: { id: property.id },
    data: { viewCount: { increment: 1 } },
    include: propertyInclude,
  });

  if (req.user) {
    await db.recentlyViewedProperty.upsert({
      where: { userId_propertyId: { userId: req.user.id, propertyId: property.id } },
      create: { userId: req.user.id, propertyId: property.id, viewedAt: new Date() },
      update: { viewedAt: new Date() },
    });
  }

  res.json({ success: true, data: serializeProperty(updated) });
});

export const propertyCreateSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(20).max(10000),
  category: z.string().trim().min(2).max(80),
  transactionType: z.nativeEnum(TransactionType),
  price: z.number().positive(),
  monthlyRent: z.number().positive().optional().nullable(),
  securityDeposit: z.number().min(0).optional().nullable(),
  address: z.string().trim().min(5).max(300),
  state: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  locality: z.string().trim().min(2).max(100),
  pinCode: z.string().trim().regex(/^[0-9A-Za-z -]{4,12}$/),
  nearbyLandmarks: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  bhk: z.number().int().min(0).max(20).optional().nullable(),
  bathrooms: z.number().int().min(0).max(30).optional().nullable(),
  balconies: z.number().int().min(0).max(30).optional().nullable(),
  carpetArea: z.number().positive().optional().nullable(),
  builtUpArea: z.number().positive().optional().nullable(),
  plotArea: z.number().positive().optional().nullable(),
  plotDimensions: z.string().trim().max(80).optional().nullable(),
  propertyCategory: z.string().trim().max(80).optional().nullable(),
  furnishing: z.nativeEnum(Furnishing).default(Furnishing.UNFURNISHED),
  floorNumber: z.number().int().min(-5).max(250).optional().nullable(),
  totalFloors: z.number().int().min(1).max(250).optional().nullable(),
  parking: z.number().int().min(0).max(50).default(0),
  facing: z.string().trim().max(60).optional().nullable(),
  roadAccess: z.string().trim().max(120).optional().nullable(),
  ownershipType: z.string().trim().max(80).optional().nullable(),
  propertyAge: z.number().int().min(0).max(300).optional().nullable(),
  possessionStatus: z.string().trim().max(80).optional().nullable(),
  possessionDate: z.string().datetime().optional().nullable(),
  constructionStatus: z.nativeEnum(ConstructionStatus).optional().nullable(),
  reraNumber: z.string().trim().max(100).optional().nullable(),
  isNewProject: z.boolean().default(false),
  isDemoData: z.boolean().optional(),
  developerId: z.string().trim().min(1).optional().nullable(),
  projectId: z.string().trim().min(1).optional().nullable(),
  negotiable: z.boolean().default(false),
  featured: z.boolean().optional(),
  status: z.nativeEnum(ListingStatus).optional(),
  amenities: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  images: z
    .array(z.string().trim().refine(isAllowedImageUrl, "Image URLs must use HTTPS or an uploaded media path"))
    .max(20)
    .default([]),
});

propertiesRouter.post("/properties", requireAuth, requireRole(...listingRoles), async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = propertyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const data = parsed.data;
  const slugBase = slugify(data.title) || "property";
  const adminActor = isAdmin(req.user.role);

  try {
    const property = await db.$transaction(async (tx) => {
      let resolvedDeveloperId: string | null = null;
      let resolvedProjectId: string | null = null;

      if (data.projectId) {
        const proj = await tx.project.findFirst({
          where: { OR: [{ id: data.projectId }, { slug: data.projectId }], deletedAt: null },
          select: { id: true, developerId: true },
        });
        if (!proj) throw new Error("INVALID_PROJECT");
        resolvedProjectId = proj.id;
        resolvedDeveloperId = proj.developerId;
      }
      if (data.developerId && !resolvedDeveloperId) {
        const dev = await tx.developer.findFirst({
          where: { OR: [{ id: data.developerId }, { slug: data.developerId }], deletedAt: null },
          select: { id: true },
        });
        if (!dev) throw new Error("INVALID_DEVELOPER");
        resolvedDeveloperId = dev.id;
      }

      const citySlug = slugify(data.city);
      const city = await tx.city.upsert({
        where: { name: data.city },
        create: { name: data.city, slug: citySlug, state: data.state },
        update: { state: data.state },
      });
      const localitySlug = slugify(data.locality);
      const locality = await tx.locality.upsert({
        where: { cityId_slug: { cityId: city.id, slug: localitySlug } },
        create: { name: data.locality, slug: localitySlug, cityId: city.id, pinCode: data.pinCode },
        update: { name: data.locality },
      });

      const initialStatus = adminActor ? (data.status ?? ListingStatus.PUBLISHED) : ListingStatus.PENDING_APPROVAL;
      const created = await tx.property.create({
        data: {
          title: data.title,
          slug: `${slugBase}-${crypto.randomBytes(4).toString("hex")}`,
          description: data.description,
          category: data.category,
          transactionType: data.transactionType,
          price: data.price,
          monthlyRent: data.monthlyRent ?? (data.transactionType === TransactionType.RENT ? data.price : null),
          securityDeposit: data.securityDeposit ?? null,
          address: data.address,
          pinCode: data.pinCode,
          nearbyLandmarks: data.nearbyLandmarks,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          bhk: data.bhk ?? null,
          bathrooms: data.bathrooms ?? null,
          balconies: data.balconies ?? null,
          carpetArea: data.carpetArea ?? null,
          builtUpArea: data.builtUpArea ?? null,
          plotArea: data.plotArea ?? null,
          plotDimensions: data.plotDimensions ?? null,
          propertyCategory: data.propertyCategory ?? null,
          furnishing: data.furnishing,
          floorNumber: data.floorNumber ?? null,
          totalFloors: data.totalFloors ?? null,
          parking: data.parking,
          facing: data.facing ?? null,
          roadAccess: data.roadAccess ?? null,
          ownershipType: data.ownershipType ?? null,
          propertyAge: data.propertyAge ?? null,
          possessionStatus: data.possessionStatus ?? null,
          possessionDate: data.possessionDate ? new Date(data.possessionDate) : null,
          constructionStatus: data.constructionStatus ?? null,
          reraNumber: data.reraNumber ?? null,
          isNewProject: data.isNewProject || Boolean(resolvedProjectId),
          isDemoData: adminActor ? Boolean(data.isDemoData) : false,
          negotiable: data.negotiable,
          featured: adminActor ? Boolean(data.featured) : false,
          verified: adminActor && initialStatus === ListingStatus.PUBLISHED,
          status: initialStatus,
          owner: { connect: { id: req.user!.id } },
          locality: { connect: { id: locality.id } },
          ...(resolvedDeveloperId ? { developer: { connect: { id: resolvedDeveloperId } } } : {}),
          ...(resolvedProjectId ? { project: { connect: { id: resolvedProjectId } } } : {}),
          images: {
            create: data.images.map((url, sortOrder) => ({ url, isCover: sortOrder === 0, sortOrder })),
          },
          amenities: {
            create: [...new Set(data.amenities)].map((name) => ({
              amenity: { connectOrCreate: { where: { name }, create: { name } } },
            })),
          },
        },
        include: propertyInclude,
      });

      if (!adminActor) {
        const admins = await tx.user.findMany({
          where: { role: { in: adminRoles }, suspended: false, deletedAt: null },
          select: { id: true },
        });
        if (admins.length) {
          await tx.notification.createMany({
            data: admins.map(({ id }) => ({
              userId: id,
              title: "Property awaiting approval",
              body: `"${created.title}" was submitted for review.`,
            })),
          });
        }
      }
      await recordAudit(tx, req, "PROPERTY_CREATED", "Property", created.id, { status: created.status });
      return created;
    });
    res.status(201).json({ success: true, data: serializeProperty(property) });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_PROJECT") {
      res.status(400).json({ success: false, error: "Selected project does not exist" });
      return;
    }
    if (error instanceof Error && error.message === "INVALID_DEVELOPER") {
      res.status(400).json({ success: false, error: "Selected developer does not exist" });
      return;
    }
    if (isUniqueConstraintError(error)) {
      res.status(409).json({ success: false, error: "A conflicting property record already exists" });
      return;
    }
    throw error;
  }
});

const propertyUpdateSchema = propertyCreateSchema.partial();

propertiesRouter.put("/properties/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = propertyUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  if (!Object.keys(parsed.data).length) {
    res.status(400).json({ success: false, error: "Provide at least one property field to update" });
    return;
  }

  const idOrSlug = pathParam(req, "id");
  const current = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    include: { locality: { include: { city: true } } },
  });
  if (!current) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const adminActor = isAdmin(req.user.role);
  if (!adminActor && current.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only edit your own property listings" });
    return;
  }

  const { images, amenities, city, state, locality, developerId, projectId, possessionDate, featured, status, ...scalarFields } =
    parsed.data;

  const updated = await db.$transaction(async (tx) => {
    let localityConnect: { id: string } | undefined;
    if (city || locality || state) {
      const nextCityName = city ?? current.locality.city.name;
      const nextStateName = state ?? current.locality.city.state;
      const nextLocalityName = locality ?? current.locality.name;
      const upsertedCity = await tx.city.upsert({
        where: { name: nextCityName },
        create: { name: nextCityName, slug: slugify(nextCityName), state: nextStateName },
        update: { state: nextStateName },
      });
      const upsertedLocality = await tx.locality.upsert({
        where: { cityId_slug: { cityId: upsertedCity.id, slug: slugify(nextLocalityName) } },
        create: { name: nextLocalityName, slug: slugify(nextLocalityName), cityId: upsertedCity.id },
        update: { name: nextLocalityName },
      });
      localityConnect = { id: upsertedLocality.id };
    }

    if (images !== undefined) {
      await tx.propertyImage.deleteMany({ where: { propertyId: current.id } });
    }
    if (amenities !== undefined) {
      await tx.propertyAmenity.deleteMany({ where: { propertyId: current.id } });
    }

    const result = await tx.property.update({
      where: { id: current.id },
      data: {
        ...scalarFields,
        ...(possessionDate !== undefined ? { possessionDate: possessionDate ? new Date(possessionDate) : null } : {}),
        ...(localityConnect ? { localityId: localityConnect.id } : {}),
        ...(developerId !== undefined ? { developerId: developerId || null } : {}),
        ...(projectId !== undefined ? { projectId: projectId || null } : {}),
        ...(adminActor
          ? {
              ...(featured !== undefined ? { featured } : {}),
              ...(status !== undefined ? { status } : {}),
            }
          : { status: ListingStatus.PENDING_APPROVAL, verified: false }),
        ...(images === undefined
          ? {}
          : {
              images: {
                create: images.map((url, sortOrder) => ({ url, isCover: sortOrder === 0, sortOrder })),
              },
            }),
        ...(amenities === undefined
          ? {}
          : {
              amenities: {
                create: [...new Set(amenities)].map((name) => ({
                  amenity: { connectOrCreate: { where: { name }, create: { name } } },
                })),
              },
            }),
      },
      include: propertyInclude,
    });
    await recordAudit(tx, req, "PROPERTY_UPDATED", "Property", current.id);
    return result;
  });

  res.json({ success: true, data: serializeProperty(updated) });
});

propertiesRouter.patch("/properties/:id/availability", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = z
    .object({
      status: z.enum(["PUBLISHED", "SOLD", "RENTED", "UNAVAILABLE", "ARCHIVED"]),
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
  const adminActor = isAdmin(req.user.role);
  if (!adminActor && current.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only update availability on your own listings" });
    return;
  }
  if (!adminActor && parsed.data.status === "PUBLISHED" && !current.verified) {
    res.status(403).json({ success: false, error: "Unverified listings require administrator approval before publishing" });
    return;
  }

  const updated = await db.property.update({
    where: { id: current.id },
    data: { status: parsed.data.status as ListingStatus },
    include: propertyInclude,
  });
  res.json({ success: true, data: serializeProperty(updated) });
});

propertiesRouter.delete("/properties/:id", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "id");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  if (!isAdmin(req.user.role) && property.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only remove your own property listings" });
    return;
  }
  await db.$transaction(async (tx) => {
    await tx.property.update({
      where: { id: property.id },
      data: { status: ListingStatus.ARCHIVED, deletedAt: new Date() },
    });
    await recordAudit(tx, req, "PROPERTY_ARCHIVED", "Property", property.id);
  });
  res.json({ success: true, data: { deleted: true } });
});

const propertyImageCategorySchema = z
  .enum([
    "MAIN",
    "LIVING_ROOM",
    "BEDROOM",
    "KITCHEN",
    "BATHROOM",
    "BALCONY",
    "EXTERIOR",
    "AMENITIES",
    "FLOOR_PLAN",
  ])
  .default("EXTERIOR");

const propertyImagesAddSchema = z.object({
  images: z
    .array(
      z.object({
        url: z.string().trim().refine(isAllowedImageUrl, "Image URLs must use HTTPS or an uploaded media path"),
        caption: z.string().trim().max(160).optional().nullable(),
        category: propertyImageCategorySchema,
        isCover: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(20),
});

propertiesRouter.get("/properties/:id/images", optionalAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db) return;
  const idOrSlug = pathParam(req, "id");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    select: {
      id: true,
      status: true,
      ownerId: true,
      images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
    },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  const isPublic = new Set<ListingStatus>([ListingStatus.PUBLISHED, ListingStatus.SOLD, ListingStatus.RENTED]).has(property.status);
  const canPreview = req.user && (isAdmin(req.user.role) || property.ownerId === req.user.id);
  if (!isPublic && !canPreview) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  res.json({ success: true, data: property.images });
});

propertiesRouter.post("/properties/:id/images", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const parsed = propertyImagesAddSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: firstIssue(parsed.error) });
    return;
  }
  const idOrSlug = pathParam(req, "id");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  if (!isAdmin(req.user.role) && property.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only manage images for your own listings" });
    return;
  }

  const startOrder = property.images.length ? Math.max(...property.images.map((i) => i.sortOrder)) + 1 : 0;
  const hasCoverRequest = parsed.data.images.some((i) => i.isCover);

  const images = await db.$transaction(async (tx) => {
    if (hasCoverRequest) {
      await tx.propertyImage.updateMany({
        where: { propertyId: property.id },
        data: { isCover: false },
      });
    }
    let coverAssigned = false;
    await tx.propertyImage.createMany({
      data: parsed.data.images.map((img, idx) => {
        const shouldBeCover = hasCoverRequest
          ? img.isCover && !coverAssigned
            ? ((coverAssigned = true), true)
            : false
          : property.images.length === 0 && idx === 0;
        return {
          propertyId: property.id,
          url: img.url,
          caption: img.caption ?? null,
          category: img.category,
          isCover: shouldBeCover,
          sortOrder: startOrder + idx,
        };
      }),
    });
    await recordAudit(tx, req, "PROPERTY_IMAGES_ADDED", "Property", property.id, { count: parsed.data.images.length });
    return tx.propertyImage.findMany({
      where: { propertyId: property.id },
      orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
    });
  });

  res.status(201).json({ success: true, data: images });
});

propertiesRouter.patch("/properties/:id/images/:imageId/cover", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "id");
  const imageId = pathParam(req, "imageId");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  if (!isAdmin(req.user.role) && property.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only manage images for your own listings" });
    return;
  }
  const target = await db.propertyImage.findFirst({ where: { id: imageId, propertyId: property.id } });
  if (!target) {
    res.status(404).json({ success: false, error: "Property image not found" });
    return;
  }
  const images = await db.$transaction(async (tx) => {
    await tx.propertyImage.updateMany({ where: { propertyId: property.id }, data: { isCover: false } });
    await tx.propertyImage.update({ where: { id: imageId }, data: { isCover: true, sortOrder: 0 } });
    return tx.propertyImage.findMany({
      where: { propertyId: property.id },
      orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
    });
  });
  res.json({ success: true, data: images });
});

propertiesRouter.delete("/properties/:id/images/:imageId", requireAuth, async (req, res) => {
  const db = getDatabase(res);
  if (!db || !req.user) return;
  const idOrSlug = pathParam(req, "id");
  const imageId = pathParam(req, "imageId");
  const property = await db.property.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
  });
  if (!property) {
    res.status(404).json({ success: false, error: "Property not found" });
    return;
  }
  if (!isAdmin(req.user.role) && property.ownerId !== req.user.id) {
    res.status(403).json({ success: false, error: "You may only manage images for your own listings" });
    return;
  }
  const deleted = await db.propertyImage.deleteMany({ where: { id: imageId, propertyId: property.id } });
  if (deleted.count === 0) {
    res.status(404).json({ success: false, error: "Property image not found" });
    return;
  }
  const remaining = await db.propertyImage.findMany({
    where: { propertyId: property.id },
    orderBy: { sortOrder: "asc" },
  });
  if (remaining.length > 0 && !remaining.some((i) => i.isCover)) {
    await db.propertyImage.update({ where: { id: remaining[0].id }, data: { isCover: true } });
    remaining[0].isCover = true;
  }
  res.json({ success: true, data: remaining });
});
