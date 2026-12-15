export type RoleCode = "BUYER" | "OWNER" | "AGENT" | "DEVELOPER" | "ADMIN" | "SUPER_ADMIN";

export type DeveloperSalesSummary = {
  financialYear: string;
  metricName: string;
  value: string;
  numericValue: number | null;
  unit: string | null;
  currency: string;
  isCompanyReported: boolean;
  source: string;
  reportingDate: string;
};

export type DeveloperMarketCapSummary = {
  value: string;
  numericValue: number | null;
  source: string;
  sourceUrl?: string | null;
  asOfDate: string;
};

export type DeveloperMetric = {
  id: string;
  developerId: string;
  financialYear: string;
  metricType: string;
  metricName: string;
  displayValue: string;
  numericValue: number | null;
  currency: string;
  unit: string | null;
  isCompanyReported: boolean;
  source: string;
  sourceUrl?: string | null;
  reportingDate: string;
  asOfDate?: string | null;
  verified: boolean;
  notes?: string | null;
};

export type Developer = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  headquarters: string;
  description: string;
  keyStrength: string;
  primarySegment: string;
  segments: string[];
  operatingLocations: string[];
  highlights: string[];
  websiteUrl: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  foundedYear: number | null;
  verified: boolean;
  featured: boolean;
  active: boolean;
  displayOrder: number;
  managerUserId?: string | null;
  fy26SalesBookings: DeveloperSalesSummary | null;
  marketCap: DeveloperMarketCapSummary | null;
  metrics: DeveloperMetric[];
  projectCount: number;
  propertyCount: number;
  createdAt?: string;
  updatedAt?: string;
};

export type DeveloperDetail = Developer & {
  projects: Project[];
  residentialProjects: Project[];
  commercialProjects: Project[];
  projectsByCategory: Record<string, Project[]>;
  properties: Property[];
  projectGallery: Array<{
    id: string;
    url: string;
    caption: string;
    projectSlug: string;
    projectName: string;
  }>;
  reviews: ReviewItem[];
};

export type Project = {
  id: string;
  name: string;
  slug: string;
  developerId: string;
  developer: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    headquarters: string;
    primarySegment?: string;
    verified: boolean;
    websiteUrl?: string | null;
  };
  city: string;
  state: string;
  locality: string;
  address: string;
  pinCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  nearbyLandmarks: string[];
  category: string;
  projectType: "RESIDENTIAL" | "COMMERCIAL" | "MIXED_USE" | "PLOTTED";
  description: string;
  highlights: string[];
  amenities: string[];
  constructionStatus: "NEW_LAUNCH" | "UNDER_CONSTRUCTION" | "READY_TO_MOVE" | "COMPLETED";
  launchDate?: string | null;
  possessionDate?: string | null;
  reraNumber?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  totalUnits?: number | null;
  availableUnits?: number | null;
  brochureUrl?: string | null;
  featured: boolean;
  verified: boolean;
  status: string;
  images: string[];
  imageItems?: Array<{ id: string; url: string; caption?: string | null; isCover: boolean; sortOrder: number }>;
  publishedPropertyCount: number;
  properties?: Property[];
  similarProjects?: Project[];
  createdAt?: string;
  updatedAt?: string;
};

export type Property = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  transactionType: "SALE" | "RENT" | "LEASE";
  price: number;
  monthlyRent?: number | null;
  securityDeposit?: number | null;
  address: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  nearbyLandmarks?: string[];
  latitude?: number | null;
  longitude?: number | null;
  bhk?: number | null;
  bathrooms?: number | null;
  balconies?: number | null;
  carpetArea?: number | null;
  builtUpArea?: number | null;
  plotArea?: number | null;
  plotDimensions?: string | null;
  propertyCategory?: string | null;
  furnishing?: "UNFURNISHED" | "SEMIFURNISHED" | "FURNISHED";
  floorNumber?: number | null;
  totalFloors?: number | null;
  parking?: number;
  facing?: string | null;
  roadAccess?: string | null;
  ownershipType?: string | null;
  propertyAge?: number | null;
  negotiable?: boolean;
  possessionStatus?: string | null;
  possessionDate?: string | null;
  constructionStatus?: "NEW_LAUNCH" | "UNDER_CONSTRUCTION" | "READY_TO_MOVE" | "COMPLETED" | "AVAILABLE_FOR_PURCHASE" | null;
  reraNumber?: string | null;
  isNewProject?: boolean;
  isDemoData?: boolean;
  status: string;
  verified: boolean;
  featured?: boolean;
  viewCount: number;
  amenities: string[];
  featuredImage?: string | null;
  images: string[];
  imageItems?: Array<{
    id: string;
    url: string;
    caption?: string | null;
    category?: string | null;
    isCover: boolean;
    sortOrder: number;
  }>;
  developerId?: string | null;
  developer?: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    headquarters: string;
    verified: boolean;
  } | null;
  projectId?: string | null;
  project?: {
    id: string;
    name: string;
    slug: string;
    category: string;
    projectType: string;
    constructionStatus: string;
    reraNumber?: string | null;
    possessionDate?: string | null;
  } | null;
  seller?: {
    id: string;
    name: string;
    role: string;
    agencyName?: string | null;
    reraId?: string | null;
    verifiedAgent?: boolean;
    yearsExperience?: number | null;
  };
  owner?: {
    id: string;
    name: string;
    email: string;
    role?: string;
  };
  viewedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type SavedSearch = {
  id: string;
  name: string;
  queryParams: Record<string, string | number | boolean>;
  alertFrequency: string;
  createdAt: string;
};

export type ReviewItem = {
  id: string;
  authorName: string;
  authorRole?: string | null;
  rating: number;
  title?: string | null;
  comment: string;
  isTestimonial: boolean;
  approved: boolean;
  featured: boolean;
  createdAt: string;
};

export type CmsBanner = {
  id: string;
  title: string;
  subtitle?: string | null;
  eyebrow?: string | null;
  imageUrl: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  placement: string;
  active: boolean;
  sortOrder: number;
};

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content?: string;
  coverImageUrl?: string | null;
  category: string;
  tags: string[];
  published: boolean;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  author?: { name: string } | null;
  createdAt: string;
};

export type SeoConfig = {
  id: string;
  routePath: string;
  title: string;
  description: string;
  keywords?: string | null;
  ogImageUrl?: string | null;
  canonicalUrl?: string | null;
};

export type AgentSummary = {
  id: string;
  name: string;
  agencyName: string;
  reraId: string | null;
  yearsExperience: number | null;
  bio: string | null;
  operatingCities: string[];
  specializations: string[];
  verified: boolean;
  activeListings: number;
};
