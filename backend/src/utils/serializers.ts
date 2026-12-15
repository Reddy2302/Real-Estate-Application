import { Prisma } from "@prisma/client";
import { decimalToNumber } from "./helpers.js";

export const propertyInclude = {
  locality: { include: { city: true } },
  images: { orderBy: { sortOrder: "asc" as const } },
  amenities: { include: { amenity: true } },
  developer: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      headquarters: true,
      verified: true,
    },
  },
  project: {
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      projectType: true,
      constructionStatus: true,
      reraNumber: true,
      possessionDate: true,
    },
  },
  owner: {
    select: {
      id: true,
      name: true,
      role: true,
      agentProfile: {
        select: {
          agencyName: true,
          reraId: true,
          verified: true,
          yearsExperience: true,
        },
      },
    },
  },
} satisfies Prisma.PropertyInclude;

export type PropertyWithRelations = Prisma.PropertyGetPayload<{ include: typeof propertyInclude }>;

export function serializeProperty(property: PropertyWithRelations) {
  return {
    id: property.id,
    slug: property.slug,
    title: property.title,
    description: property.description,
    category: property.category,
    transactionType: property.transactionType,
    price: decimalToNumber(property.price) ?? 0,
    monthlyRent: decimalToNumber(property.monthlyRent),
    securityDeposit: decimalToNumber(property.securityDeposit),
    address: property.address,
    locality: property.locality.name,
    city: property.locality.city.name,
    state: property.locality.city.state,
    pinCode: property.pinCode,
    nearbyLandmarks: property.nearbyLandmarks ?? [],
    latitude: property.latitude ?? property.locality.latitude ?? property.locality.city.latitude ?? null,
    longitude: property.longitude ?? property.locality.longitude ?? property.locality.city.longitude ?? null,
    bhk: property.bhk,
    bathrooms: property.bathrooms,
    balconies: property.balconies,
    carpetArea: decimalToNumber(property.carpetArea),
    builtUpArea: decimalToNumber(property.builtUpArea),
    plotArea: decimalToNumber(property.plotArea),
    plotDimensions: property.plotDimensions ?? null,
    propertyCategory: property.propertyCategory ?? null,
    furnishing: property.furnishing,
    floorNumber: property.floorNumber,
    totalFloors: property.totalFloors,
    parking: property.parking,
    facing: property.facing ?? null,
    roadAccess: property.roadAccess ?? null,
    ownershipType: property.ownershipType ?? null,
    propertyAge: property.propertyAge,
    negotiable: property.negotiable,
    possessionStatus: property.possessionStatus,
    possessionDate: property.possessionDate,
    constructionStatus: property.constructionStatus,
    reraNumber: property.reraNumber,
    isNewProject: property.isNewProject,
    isDemoData: property.isDemoData,
    status: property.status,
    verified: property.verified,
    featured: property.featured,
    viewCount: property.viewCount,
    amenities: property.amenities.map(({ amenity }) => amenity.name),
    featuredImage: property.images.find((img) => img.isCover)?.url ?? property.images[0]?.url ?? null,
    images: property.images.map(({ url }) => url),
    imageItems: property.images.map(({ id, url, caption, category, isCover, sortOrder }) => ({
      id,
      url,
      caption,
      category,
      isCover,
      sortOrder,
    })),
    developerId: property.developerId,
    developer: property.developer,
    projectId: property.projectId,
    project: property.project,
    seller: {
      id: property.owner.id,
      name: property.owner.name,
      role: property.owner.role,
      agencyName: property.owner.agentProfile?.agencyName ?? null,
      reraId: property.owner.agentProfile?.reraId ?? null,
      verifiedAgent: property.owner.agentProfile?.verified ?? false,
      yearsExperience: property.owner.agentProfile?.yearsExperience ?? null,
    },
    createdAt: property.createdAt,
    updatedAt: property.updatedAt,
  };
}

export const developerInclude = {
  metrics: {
    orderBy: [{ financialYear: "desc" as const }, { reportingDate: "desc" as const }],
  },
  _count: {
    select: {
      projects: { where: { deletedAt: null, status: "PUBLISHED" as const } },
      properties: { where: { deletedAt: null, status: "PUBLISHED" as const } },
    },
  },
} satisfies Prisma.DeveloperInclude;

export type DeveloperWithRelations = Prisma.DeveloperGetPayload<{ include: typeof developerInclude }>;

export function serializeMetric(metric: DeveloperWithRelations["metrics"][number]) {
  return {
    id: metric.id,
    developerId: metric.developerId,
    financialYear: metric.financialYear,
    metricType: metric.metricType,
    metricName: metric.metricName,
    displayValue: metric.displayValue,
    numericValue: decimalToNumber(metric.numericValue),
    currency: metric.currency,
    unit: metric.unit,
    isCompanyReported: metric.isCompanyReported,
    source: metric.source,
    sourceUrl: metric.sourceUrl,
    reportingDate: metric.reportingDate,
    asOfDate: metric.asOfDate,
    verified: metric.verified,
    notes: metric.notes,
  };
}

export function serializeDeveloper(developer: DeveloperWithRelations) {
  const metrics = developer.metrics.map(serializeMetric);
  const fy26SalesMetric =
    metrics.find((m) => m.financialYear === "FY26" && m.metricType === "SALES_BOOKINGS") ??
    metrics.find((m) => m.metricType === "SALES_BOOKINGS") ??
    null;
  const verifiedMarketCap =
    metrics.find((m) => m.metricType === "MARKET_CAP" && m.verified && Boolean(m.source) && Boolean(m.asOfDate)) ??
    null;

  return {
    id: developer.id,
    name: developer.name,
    slug: developer.slug,
    logoUrl: developer.logoUrl,
    bannerUrl: developer.bannerUrl,
    headquarters: developer.headquarters,
    description: developer.description,
    keyStrength: developer.keyStrength,
    primarySegment: developer.primarySegment,
    segments: developer.segments,
    operatingLocations: developer.operatingLocations,
    highlights: developer.highlights,
    websiteUrl: developer.websiteUrl,
    contactEmail: developer.contactEmail,
    contactPhone: developer.contactPhone,
    foundedYear: developer.foundedYear,
    verified: developer.verified,
    featured: developer.featured,
    active: developer.active,
    displayOrder: developer.displayOrder,
    managerUserId: developer.managerUserId,
    fy26SalesBookings: fy26SalesMetric
      ? {
          financialYear: fy26SalesMetric.financialYear,
          metricName: fy26SalesMetric.metricName,
          value: fy26SalesMetric.displayValue,
          numericValue: fy26SalesMetric.numericValue,
          unit: fy26SalesMetric.unit,
          currency: fy26SalesMetric.currency,
          isCompanyReported: fy26SalesMetric.isCompanyReported,
          source: fy26SalesMetric.source,
          reportingDate: fy26SalesMetric.reportingDate,
        }
      : null,
    marketCap: verifiedMarketCap
      ? {
          value: verifiedMarketCap.displayValue,
          numericValue: verifiedMarketCap.numericValue,
          source: verifiedMarketCap.source,
          sourceUrl: verifiedMarketCap.sourceUrl,
          asOfDate: verifiedMarketCap.asOfDate,
        }
      : null,
    metrics,
    projectCount: developer._count.projects,
    propertyCount: developer._count.properties,
    createdAt: developer.createdAt,
    updatedAt: developer.updatedAt,
  };
}

export const projectInclude = {
  developer: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      headquarters: true,
      verified: true,
      websiteUrl: true,
    },
  },
  images: { orderBy: { sortOrder: "asc" as const } },
  _count: {
    select: {
      properties: { where: { deletedAt: null, status: "PUBLISHED" as const } },
    },
  },
} satisfies Prisma.ProjectInclude;

export type ProjectWithRelations = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

export function serializeProject(project: ProjectWithRelations) {
  return {
    id: project.id,
    name: project.name,
    slug: project.slug,
    developerId: project.developerId,
    developer: project.developer,
    city: project.city,
    state: project.state,
    locality: project.localityName,
    address: project.address,
    pinCode: project.pinCode,
    latitude: project.latitude,
    longitude: project.longitude,
    nearbyLandmarks: project.nearbyLandmarks,
    category: project.category,
    projectType: project.projectType,
    description: project.description,
    highlights: project.highlights,
    amenities: project.amenities,
    constructionStatus: project.constructionStatus,
    launchDate: project.launchDate,
    possessionDate: project.possessionDate,
    reraNumber: project.reraNumber,
    minPrice: decimalToNumber(project.minPrice),
    maxPrice: decimalToNumber(project.maxPrice),
    totalUnits: project.totalUnits,
    availableUnits: project.availableUnits,
    brochureUrl: project.brochureUrl,
    featured: project.featured,
    verified: project.verified,
    status: project.status,
    images: project.images.map((img) => img.url),
    imageItems: project.images.map((img) => ({
      id: img.id,
      url: img.url,
      caption: img.caption,
      isCover: img.isCover,
      sortOrder: img.sortOrder,
    })),
    publishedPropertyCount: project._count.properties,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}
