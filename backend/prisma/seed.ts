import "dotenv/config";
import bcrypt from "bcryptjs";
import { ConstructionStatus, Furnishing, ListingStatus, PrismaClient, Role, TransactionType } from "@prisma/client";

const prisma = new PrismaClient();

const PERMISSIONS = [
  { key: "properties:read", name: "View Properties", module: "Properties", description: "Browse and inspect published property listings." },
  { key: "properties:create", name: "Create Properties", module: "Properties", description: "Submit new property listings." },
  { key: "properties:edit_own", name: "Edit Own Properties", module: "Properties", description: "Update or archive owned property listings." },
  { key: "properties:manage_all", name: "Manage All Properties", module: "Properties", description: "Approve, reject, feature, edit, or archive any property." },
  { key: "developers:manage", name: "Manage Developers", module: "Developers", description: "Create, update, verify, feature, and archive developer profiles and financial metrics." },
  { key: "projects:create_own", name: "Create Developer Projects", module: "Projects", description: "Create and update projects belonging to the user's assigned developer." },
  { key: "projects:manage_all", name: "Manage All Projects", module: "Projects", description: "Create, assign, update, and archive projects across all developers." },
  { key: "enquiries:create", name: "Create Enquiries", module: "Enquiries", description: "Submit property, callback, project, and developer enquiries." },
  { key: "enquiries:manage", name: "Manage Enquiries & Visits", module: "Enquiries", description: "Assign leads, update statuses, record follow-ups, and manage site visits." },
  { key: "users:manage", name: "Manage Users", module: "Users", description: "View, suspend, reactivate users and manage permissions." },
  { key: "users:assign_roles", name: "Assign Roles", module: "Users", description: "Promote or change system user roles." },
  { key: "cms:manage", name: "Manage Content & SEO", module: "Content", description: "Manage homepage banners, testimonials, blog posts, and SEO metadata." },
] as const;

const ROLE_DEFINITIONS: Array<{
  code: Role;
  name: string;
  description: string;
  permissionKeys: string[];
}> = [
  {
    code: Role.BUYER,
    name: "Registered Customer",
    description: "Homebuyer, tenant, or investor browsing properties, saving searches, and scheduling site visits.",
    permissionKeys: ["properties:read", "enquiries:create"],
  },
  {
    code: Role.OWNER,
    name: "Property Owner",
    description: "Individual property owner listing properties for sale, rent, or lease.",
    permissionKeys: ["properties:read", "properties:create", "properties:edit_own", "enquiries:create"],
  },
  {
    code: Role.AGENT,
    name: "Real Estate Agent",
    description: "Licensed real estate broker or channel partner managing listings and assigned client enquiries.",
    permissionKeys: ["properties:read", "properties:create", "properties:edit_own", "enquiries:create"],
  },
  {
    code: Role.DEVELOPER,
    name: "Builder / Developer",
    description: "Authorized real estate developer representative managing residential and commercial projects and inventory.",
    permissionKeys: ["properties:read", "properties:create", "properties:edit_own", "projects:create_own", "enquiries:create"],
  },
  {
    code: Role.ADMIN,
    name: "Administrator",
    description: "Platform administrator overseeing developers, projects, property approvals, enquiries, users, and CMS.",
    permissionKeys: [
      "properties:read",
      "properties:create",
      "properties:edit_own",
      "properties:manage_all",
      "developers:manage",
      "projects:create_own",
      "projects:manage_all",
      "enquiries:create",
      "enquiries:manage",
      "users:manage",
      "cms:manage",
    ],
  },
  {
    code: Role.SUPER_ADMIN,
    name: "Super Administrator",
    description: "Full platform authority including role administration, security governance, and system operations.",
    permissionKeys: PERMISSIONS.map((p) => p.key),
  },
];

const FEATURED_DEVELOPERS = [
  {
    name: "DLF Limited",
    slug: "dlf-limited",
    logoUrl: "/developers/dlf-limited.svg",
    bannerUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1800&q=85",
    headquarters: "Gurugram",
    primarySegment: "Luxury Residential & Commercial Real Estate",
    segments: [
      "Luxury residential properties",
      "Commercial real estate",
      "Premium apartments",
      "Office spaces",
      "Retail developments",
    ],
    operatingLocations: ["Delhi-NCR", "Gurugram", "New Delhi", "Chandigarh", "Chennai"],
    keyStrength: "Strong presence in Delhi-NCR, luxury residential developments, and commercial leasing.",
    description:
      "DLF Limited is a leading Indian real estate developer renowned for master-planned urban neighbourhoods, luxury residential communities, Grade-A commercial office campuses, and premier retail destinations with an anchor footprint across Delhi-NCR.",
    highlights: [
      "Headquartered in Gurugram with an established leadership footprint across Delhi-NCR",
      "Integrated portfolio across luxury residences, Grade-A commercial workspaces, and destination retail",
      "Track record of large-format urban ecosystems and institutional-grade office leasing",
    ],
    websiteUrl: "https://www.dlf.in",
    foundedYear: 1946,
    verified: true,
    featured: true,
    active: true,
    displayOrder: 1,
    fy26SalesBookingsCrore: 20143,
    fy26DisplayValue: "₹20,143 Crore",
  },
  {
    name: "Lodha Developers",
    slug: "lodha-developers",
    logoUrl: "/developers/lodha-developers.svg",
    bannerUrl: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1800&q=85",
    headquarters: "Mumbai",
    primarySegment: "Residential Townships, Luxury Apartments & Logistics",
    segments: [
      "Residential townships",
      "Luxury apartments",
      "Premium residential communities",
      "Commercial developments",
      "Logistics and warehousing",
    ],
    operatingLocations: ["Mumbai Metropolitan Region", "Mumbai", "Pune", "Bengaluru"],
    keyStrength: "Strong footprint in Mumbai Metropolitan Region, Pune, Bengaluru, and other major markets.",
    description:
      "Lodha Developers builds landmark residential townships, luxury high-rise apartments, premium gated communities, commercial developments, and industrial logistics and warehousing infrastructure across India's key metropolitan corridors.",
    highlights: [
      "Deep market presence across Mumbai Metropolitan Region (MMR), Pune, and Bengaluru",
      "Multi-segment delivery spanning luxury towers, integrated townships, and digital/logistics parks",
      "Focus on sustainable urban planning, design excellence, and timely execution",
    ],
    websiteUrl: "https://www.lodhagroup.com",
    foundedYear: 1980,
    verified: true,
    featured: true,
    active: true,
    displayOrder: 2,
    fy26SalesBookingsCrore: 20530,
    fy26DisplayValue: "₹20,530 Crore",
  },
  {
    name: "Godrej Properties",
    slug: "godrej-properties",
    logoUrl: "/developers/godrej-properties.svg",
    bannerUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85",
    headquarters: "Mumbai",
    primarySegment: "Pan-India Residential & Integrated Townships",
    segments: [
      "Residential developments",
      "Luxury apartments",
      "Integrated townships",
      "Sustainable residential communities",
      "Joint-venture developments",
    ],
    operatingLocations: ["Bengaluru", "Mumbai", "Delhi-NCR", "Pune", "Hyderabad"],
    keyStrength: "Pan-India residential presence, particularly in Bengaluru, Mumbai, NCR, and Pune.",
    description:
      "Godrej Properties combines the Godrej Group heritage of trust and excellence with contemporary architecture and green building practices across residential developments, luxury apartments, integrated townships, and joint-venture communities nationwide.",
    highlights: [
      "Expansive pan-India residential scale across Bengaluru, Mumbai, Delhi-NCR, and Pune",
      "Industry focus on sustainable residential communities and green-certified developments",
      "Strong capital-efficient expansion through strategic land acquisitions and joint-venture developments",
    ],
    websiteUrl: "https://www.godrejproperties.com",
    foundedYear: 1990,
    verified: true,
    featured: true,
    active: true,
    displayOrder: 3,
    fy26SalesBookingsCrore: 34171,
    fy26DisplayValue: "₹34,171 Crore",
  },
  {
    name: "Prestige Estates Projects",
    slug: "prestige-estates",
    logoUrl: "/developers/prestige-estates.svg",
    bannerUrl: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1800&q=85",
    headquarters: "Bengaluru",
    primarySegment: "Residential Townships, Tech Parks, Retail & Hospitality",
    segments: [
      "Residential townships",
      "Commercial developments",
      "IT parks",
      "Shopping malls",
      "Hospitality",
      "Mixed-use developments",
    ],
    operatingLocations: ["Bengaluru", "Hyderabad", "Chennai", "Mumbai", "Kochi"],
    keyStrength: "Diversified developments across Bengaluru, Hyderabad, Chennai, and Mumbai.",
    description:
      "Prestige Estates Projects is a diversified real estate developer headquartered in Bengaluru, delivering large-scale residential townships, IT parks, commercial workspaces, shopping malls, hospitality assets, and mixed-use urban landmarks.",
    highlights: [
      "Multi-city execution strength across Bengaluru, Hyderabad, Chennai, and Mumbai",
      "Balanced asset portfolio covering residential townships, IT parks, retail malls, and hospitality",
      "Decades of architectural delivery across South and West India's prime growth corridors",
    ],
    websiteUrl: "https://www.prestigeconstructions.com",
    foundedYear: 1986,
    verified: true,
    featured: true,
    active: true,
    displayOrder: 4,
    fy26SalesBookingsCrore: 30024,
    fy26DisplayValue: "₹30,024 Crore",
  },
  {
    name: "Oberoi Realty",
    slug: "oberoi-realty",
    logoUrl: "/developers/oberoi-realty.svg",
    bannerUrl: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85",
    headquarters: "Mumbai",
    primarySegment: "Ultra-Luxury Residential & Grade-A Commercial",
    segments: [
      "Ultra-luxury residential developments",
      "Premium apartments",
      "Grade-A commercial properties",
      "Luxury retail",
      "Hospitality developments",
    ],
    operatingLocations: ["Mumbai", "Mumbai Metropolitan Region", "Thane", "Gurugram"],
    keyStrength: "Specializes in premium residential and commercial projects, particularly in Mumbai.",
    description:
      "Oberoi Realty specializes in ultra-luxury residential developments, premium high-rise apartments, Grade-A commercial properties, luxury retail spaces, and five-star hospitality developments anchored in Mumbai.",
    highlights: [
      "Design-led ultra-luxury residential and lifestyle developments in Mumbai",
      "Complementary portfolio of Grade-A commercial offices, luxury retail, and hospitality",
      "Recognized for premium construction quality, master-planned urban enclaves, and strong balance-sheet discipline",
    ],
    websiteUrl: "https://www.oberoirealty.com",
    foundedYear: 1998,
    verified: true,
    featured: true,
    active: true,
    displayOrder: 5,
    fy26SalesBookingsCrore: 5447,
    fy26DisplayValue: "₹5,447 Crore",
  },
] as const;

const CITIES = [
  { name: "Bengaluru", slug: "bengaluru", state: "Karnataka", featured: true, latitude: 12.9716, longitude: 77.5946, imageUrl: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=82" },
  { name: "Mumbai", slug: "mumbai", state: "Maharashtra", featured: true, latitude: 19.076, longitude: 72.8777, imageUrl: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=800&q=82" },
  { name: "Gurugram", slug: "gurugram", state: "Haryana", featured: true, latitude: 28.4595, longitude: 77.0266, imageUrl: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=82" },
  { name: "Hyderabad", slug: "hyderabad", state: "Telangana", featured: true, latitude: 17.385, longitude: 78.4867, imageUrl: "https://images.unsplash.com/photo-1572431447238-425af66a273b?auto=format&fit=crop&w=800&q=82" },
  { name: "Pune", slug: "pune", state: "Maharashtra", featured: true, latitude: 18.5204, longitude: 73.8567, imageUrl: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=800&q=82" },
  { name: "Chennai", slug: "chennai", state: "Tamil Nadu", featured: true, latitude: 13.0827, longitude: 80.2707, imageUrl: "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=82" },
  { name: "New Delhi", slug: "new-delhi", state: "Delhi", featured: false, latitude: 28.6139, longitude: 77.209, imageUrl: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=82" },
  { name: "Ahmedabad", slug: "ahmedabad", state: "Gujarat", featured: false, latitude: 23.0225, longitude: 72.5714, imageUrl: "https://images.unsplash.com/photo-1598091927241-0ebcb5ba0e43?auto=format&fit=crop&w=800&q=82" },
] as const;

const AMENITIES = [
  { name: "Infinity Swimming Pool", category: "Lifestyle" },
  { name: "Private Clubhouse", category: "Lifestyle" },
  { name: "Wellness & Yoga Studio", category: "Wellness" },
  { name: "Landscaped Gardens", category: "Outdoors" },
  { name: "Children's Play Zone", category: "Family" },
  { name: "Sports & Fitness Center", category: "Wellness" },
  { name: "Co-working Lounge", category: "Work" },
  { name: "EV Charging", category: "Sustainability" },
  { name: "24x7 Concierge & Security", category: "Security" },
  { name: "Power Backup", category: "Utilities" },
  { name: "Covered Parking", category: "Utilities" },
  { name: "Rainwater Harvesting", category: "Sustainability" },
] as const;

const SEO_DEFAULTS = [
  {
    routePath: "/",
    title: "EstateHub Elite | Luxury Homes, Commercial Real Estate & India's Leading Developers",
    description: "Explore verified residential and commercial properties, new launches, and India's top real estate developers including DLF, Lodha, Godrej Properties, Prestige Estates, and Oberoi Realty.",
    keywords: "real estate India, buy property, rent apartments, DLF Limited, Lodha Developers, Godrej Properties, Prestige Estates, Oberoi Realty",
  },
  {
    routePath: "/developers",
    title: "India's Leading Real Estate Developers | EstateHub Elite",
    description: "Compare verified profiles, headquarters, operating markets, and company-reported FY26 sales bookings of India's leading real estate developers.",
    keywords: "top real estate developers India, DLF, Lodha, Godrej Properties, Prestige Estates, Oberoi Realty",
  },
  {
    routePath: "/search",
    title: "Search Verified Properties for Sale, Rent & Lease | EstateHub Elite",
    description: "Filter apartments, villas, residential plots, Grade-A offices, retail shops, and PG co-living spaces across major Indian cities.",
    keywords: "property search India, apartments for sale, villas, commercial office lease, RERA verified properties",
  },
  {
    routePath: "/projects",
    title: "Residential & Commercial Real Estate Projects | EstateHub Elite",
    description: "Discover verified residential townships, luxury apartments, and commercial developments from authorized developers.",
    keywords: "new real estate projects India, residential townships, commercial projects",
  },
] as const;

async function seedRbac(): Promise<Map<Role, string>> {
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      create: perm,
      update: { name: perm.name, module: perm.module, description: perm.description },
    });
    permissionMap.set(perm.key, record.id);
  }

  const roleIdMap = new Map<Role, string>();
  for (const roleDef of ROLE_DEFINITIONS) {
    const roleRecord = await prisma.roleDefinition.upsert({
      where: { code: roleDef.code },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
        isSystem: true,
      },
      update: {
        name: roleDef.name,
        description: roleDef.description,
      },
    });
    roleIdMap.set(roleDef.code, roleRecord.id);

    for (const permKey of roleDef.permissionKeys) {
      const permissionId = permissionMap.get(permKey);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: roleRecord.id, permissionId } },
        create: { roleId: roleRecord.id, permissionId },
        update: {},
      });
    }
  }
  return roleIdMap;
}

async function seedDevelopers(): Promise<void> {
  const fy26ReportingDate = new Date("2026-05-30T00:00:00.000Z");

  for (const dev of FEATURED_DEVELOPERS) {
    const { fy26SalesBookingsCrore, fy26DisplayValue, ...developerFields } = dev;
    const developer = await prisma.developer.upsert({
      where: { slug: dev.slug },
      create: {
        ...developerFields,
        segments: [...dev.segments],
        operatingLocations: [...dev.operatingLocations],
        highlights: [...dev.highlights],
      },
      update: {
        ...developerFields,
        segments: [...dev.segments],
        operatingLocations: [...dev.operatingLocations],
        highlights: [...dev.highlights],
        deletedAt: null,
      },
    });

    await prisma.developerMetric.upsert({
      where: {
        developerId_financialYear_metricType_metricName: {
          developerId: developer.id,
          financialYear: "FY26",
          metricType: "SALES_BOOKINGS",
          metricName: "Sales Bookings",
        },
      },
      create: {
        developerId: developer.id,
        financialYear: "FY26",
        metricType: "SALES_BOOKINGS",
        metricName: "Sales Bookings",
        displayValue: fy26DisplayValue,
        numericValue: fy26SalesBookingsCrore,
        currency: "INR",
        unit: "Crore",
        isCompanyReported: true,
        source: "Company-reported FY26 operational update / investor disclosure (pre-sales bookings, not accounting revenue)",
        reportingDate: fy26ReportingDate,
        verified: true,
        notes: "Company-reported FY26 sales booking value. Distinct from recognized accounting revenue.",
      },
      update: {
        displayValue: fy26DisplayValue,
        numericValue: fy26SalesBookingsCrore,
        currency: "INR",
        unit: "Crore",
        isCompanyReported: true,
        source: "Company-reported FY26 operational update / investor disclosure (pre-sales bookings, not accounting revenue)",
        reportingDate: fy26ReportingDate,
        verified: true,
      },
    });
  }
}

async function seedLocationsAndAmenities(): Promise<void> {
  for (const city of CITIES) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      create: city,
      update: {
        state: city.state,
        featured: city.featured,
        latitude: city.latitude,
        longitude: city.longitude,
        imageUrl: city.imageUrl,
      },
    });
  }

  for (const amenity of AMENITIES) {
    await prisma.amenity.upsert({
      where: { name: amenity.name },
      create: amenity,
      update: { category: amenity.category },
    });
  }
}

async function seedCmsAndSeo(): Promise<void> {
  for (const seo of SEO_DEFAULTS) {
    await prisma.seoConfig.upsert({
      where: { routePath: seo.routePath },
      create: seo,
      update: {
        title: seo.title,
        description: seo.description,
        keywords: seo.keywords,
      },
    });
  }

  const existingBanners = await prisma.cmsBanner.count();
  if (existingBanners === 0) {
    await prisma.cmsBanner.create({
      data: {
        eyebrow: "Curated addresses for exceptional lives",
        title: "Discover Spaces That Define Your Lifestyle.",
        subtitle: "Verified luxury residences, commercial landmarks, and India's leading real estate developers on one trusted platform.",
        imageUrl: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=88",
        ctaLabel: "Explore Properties",
        ctaUrl: "/search",
        placement: "HOME_HERO",
        active: true,
        sortOrder: 0,
      },
    });
  }
}

async function seedOptionalSuperAdmin(roleIdMap: Map<Role, string>): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const name = process.env.SUPER_ADMIN_NAME?.trim() || "Super Admin";

  if (!email && !password) {
    console.log("SUPER_ADMIN_EMAIL not set; skipping super-admin account bootstrap (RBAC, developers, locations, and SEO seeded).");
    return;
  }

  if (!email || !password || password.length < 20) {
    throw new Error("When bootstrapping a super-admin, set both SUPER_ADMIN_EMAIL and a SUPER_ADMIN_PASSWORD of at least 20 characters.");
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  let superAdminId: string;

  if (existing) {
    if (existing.role !== Role.SUPER_ADMIN) {
      throw new Error("The configured super-admin email already belongs to a non-super-admin account.");
    }
    superAdminId = existing.id;
    console.log("Configured super-admin account already exists; verified role binding.");
  } else {
    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        role: Role.SUPER_ADMIN,
        emailVerified: true,
      },
    });
    superAdminId = created.id;
    console.log("Initial super-admin account created.");
  }

  const superAdminRoleId = roleIdMap.get(Role.SUPER_ADMIN);
  if (superAdminRoleId) {
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: superAdminId, roleId: superAdminRoleId } },
      create: { userId: superAdminId, roleId: superAdminRoleId },
      update: {},
    });
  }
}

const DEMO_PROPERTIES = [
  {
    title: "Prestige Luxury Residency",
    slug: "prestige-luxury-residency",
    description:
      "Sample demo listing: Spacious 3 BHK luxury apartment in Whitefield featuring an open living-dining layout, two airy balconies, modern kitchen, two covered parking spaces, and access to resort-style clubhouse and wellness amenities.",
    category: "Luxury Apartment",
    propertyCategory: "Residential Apartment",
    transactionType: TransactionType.SALE,
    price: 16500000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Whitefield",
    pinCode: "560066",
    address: "Whitefield Main Road, Whitefield, Bengaluru, Karnataka",
    latitude: 12.9698,
    longitude: 77.75,
    bhk: 3,
    bathrooms: 3,
    balconies: 2,
    builtUpArea: 1850,
    carpetArea: 1520,
    plotArea: null,
    plotDimensions: null,
    parking: 2,
    furnishing: Furnishing.SEMIFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "East",
    roadAccess: "60 ft Main Road",
    ownershipType: "Freehold",
    amenities: [
      "Swimming Pool",
      "Gymnasium",
      "Clubhouse",
      "Children's Play Area",
      "24/7 Security",
      "CCTV Surveillance",
      "Power Backup",
      "Lift",
      "Covered Parking",
      "Landscaped Garden",
    ],
    images: [
      { url: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Main property view (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Living room (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=80", category: "BEDROOM", caption: "Master bedroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=80", category: "KITCHEN", caption: "Modular kitchen (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=80", category: "BATHROOM", caption: "Bathroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80", category: "BALCONY", caption: "Balcony (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Tower exterior (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1200&q=80", category: "AMENITIES", caption: "Swimming pool & clubhouse (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80", category: "FLOOR_PLAN", caption: "3 BHK floor plan concept (Demo)", isCover: false },
    ],
  },
  {
    title: "Green Valley Villas",
    slug: "green-valley-villas",
    description:
      "Sample demo listing: 4 BHK independent villa along Sarjapur Road set on a 2,400 sq.ft plot with 2,800 sq.ft built-up area, private garden, 3 balconies, 2-car parking, and gated community clubhouse amenities.",
    category: "Independent Villa",
    propertyCategory: "Residential Villa",
    transactionType: TransactionType.SALE,
    price: 28000000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Sarjapur Road",
    pinCode: "560035",
    address: "Sarjapur Main Road, Bengaluru, Karnataka",
    latitude: 12.9081,
    longitude: 77.695,
    bhk: 4,
    bathrooms: 4,
    balconies: 3,
    builtUpArea: 2800,
    carpetArea: 2350,
    plotArea: 2400,
    plotDimensions: "40 × 60 Feet",
    parking: 2,
    furnishing: Furnishing.UNFURNISHED,
    constructionStatus: ConstructionStatus.UNDER_CONSTRUCTION,
    facing: "North",
    roadAccess: "40 ft Internal Boulevard",
    ownershipType: "Freehold",
    amenities: [
      "Private Garden",
      "Swimming Pool",
      "Gymnasium",
      "Clubhouse",
      "Children's Play Area",
      "Gated Community",
      "Security",
      "Visitor Parking",
      "Rainwater Harvesting",
    ],
    images: [
      { url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Main villa facade (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Double-height living room (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=80", category: "BEDROOM", caption: "Villa bedroom suite (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=1200&q=80", category: "KITCHEN", caption: "Kitchen space (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1200&q=80", category: "BATHROOM", caption: "En-suite bathroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80", category: "BALCONY", caption: "Terrace balcony (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Private garden exterior (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1575429198097-0414ec08e8cd?auto=format&fit=crop&w=1200&q=80", category: "AMENITIES", caption: "Community pool & lawn (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80", category: "FLOOR_PLAN", caption: "4 BHK villa floor plan concept (Demo)", isCover: false },
    ],
  },
  {
    title: "Urban Heights",
    slug: "urban-heights",
    description:
      "Sample demo listing: Modern 2 BHK ready-to-move apartment in Electronic City offering 1,200 sq.ft built-up area, semi-furnished interiors, covered parking, lift access, power backup, and family-friendly community facilities.",
    category: "Apartment",
    propertyCategory: "Residential Apartment",
    transactionType: TransactionType.SALE,
    price: 8500000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Electronic City",
    pinCode: "560100",
    address: "Electronic City Phase 1, Bengaluru, Karnataka",
    latitude: 12.8452,
    longitude: 77.6602,
    bhk: 2,
    bathrooms: 2,
    balconies: 1,
    builtUpArea: 1200,
    carpetArea: 980,
    plotArea: null,
    plotDimensions: null,
    parking: 1,
    furnishing: Furnishing.SEMIFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "West",
    roadAccess: "40 ft Paved Road",
    ownershipType: "Freehold",
    amenities: [
      "Gymnasium",
      "Lift",
      "Covered Parking",
      "Children's Play Area",
      "Security",
      "CCTV Surveillance",
      "Power Backup",
      "Community Hall",
      "Water Supply",
    ],
    images: [
      { url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Main apartment interior (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Living area (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1200&q=80", category: "BEDROOM", caption: "Bedroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1556912172-45b7abe8b7e1?auto=format&fit=crop&w=1200&q=80", category: "KITCHEN", caption: "Kitchen (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80", category: "BATHROOM", caption: "Bathroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80", category: "BALCONY", caption: "Balcony view (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Building exterior (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80", category: "AMENITIES", caption: "Fitness center (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80", category: "FLOOR_PLAN", caption: "2 BHK floor plan concept (Demo)", isCover: false },
    ],
  },
  {
    title: "Royal Orchid Residency",
    slug: "royal-orchid-residency",
    description:
      "Sample demo listing: Fully furnished 3 BHK luxury apartment in Hebbal with 1,750 sq.ft built-up area, 3 bathrooms, 2 balconies, 2 covered parking spaces, and landscaped garden & clubhouse access.",
    category: "Luxury Apartment",
    propertyCategory: "Residential Apartment",
    transactionType: TransactionType.SALE,
    price: 19500000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Hebbal",
    pinCode: "560024",
    address: "Hebbal Ring Road, Bengaluru, Karnataka",
    latitude: 13.0358,
    longitude: 77.597,
    bhk: 3,
    bathrooms: 3,
    balconies: 2,
    builtUpArea: 1750,
    carpetArea: 1460,
    plotArea: null,
    plotDimensions: null,
    parking: 2,
    furnishing: Furnishing.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "North-East",
    roadAccess: "60 ft Arterial Road",
    ownershipType: "Freehold",
    amenities: [
      "Clubhouse",
      "Swimming Pool",
      "Gymnasium",
      "CCTV Surveillance",
      "24/7 Security",
      "Power Backup",
      "Children's Play Area",
      "Indoor Games",
      "Landscaped Garden",
      "Lift",
    ],
    images: [
      { url: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Main residence view (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Furnished living lounge (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=1200&q=80", category: "BEDROOM", caption: "Furnished bedroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80", category: "KITCHEN", caption: "Equipped kitchen (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=80", category: "BATHROOM", caption: "Modern bathroom (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80", category: "BALCONY", caption: "Scenic balcony (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Residency exterior (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=1200&q=80", category: "AMENITIES", caption: "Gym & indoor club (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80", category: "FLOOR_PLAN", caption: "3 BHK layout concept (Demo)", isCover: false },
    ],
  },
  {
    title: "Green Meadows Estate",
    slug: "green-meadows-estate",
    description:
      "Sample demo listing: 1,500 sq.ft (30 × 50 Feet) residential plot in Devanahalli within a gated plotted community featuring internal blacktop roads, underground drainage, street lighting, water supply, and rainwater harvesting.",
    category: "Residential Plot",
    propertyCategory: "Residential Land",
    transactionType: TransactionType.SALE,
    price: 6500000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Devanahalli",
    pinCode: "562110",
    address: "Devanahalli Airport Corridor, Bengaluru, Karnataka",
    latitude: 13.2473,
    longitude: 77.713,
    bhk: null,
    bathrooms: null,
    balconies: null,
    builtUpArea: null,
    carpetArea: null,
    plotArea: 1500,
    plotDimensions: "30 × 50 Feet",
    parking: 0,
    furnishing: Furnishing.UNFURNISHED,
    constructionStatus: ConstructionStatus.AVAILABLE_FOR_PURCHASE,
    facing: "East",
    roadAccess: "40 ft Blacktop Internal Road",
    ownershipType: "Freehold",
    amenities: [
      "Gated Community",
      "Water Supply",
      "Electricity",
      "Internal Roads",
      "Security",
      "Street Lighting",
      "Drainage System",
      "Rainwater Harvesting",
    ],
    images: [
      { url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Plotted enclave landscape (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Green meadows estate view (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80", category: "AMENITIES", caption: "Park & internal avenue (Demo)", isCover: false },
      { url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80", category: "FLOOR_PLAN", caption: "30 × 50 ft plot layout concept (Demo)", isCover: false },
    ],
  },
  {
    title: "Bandra Seafront Residences",
    slug: "bandra-seafront-residences",
    description:
      "Sample demo listing: Furnished 3 BHK sea-facing apartment in Bandra West, Mumbai for monthly rent featuring spacious balconies, modular kitchen, 24/7 security, and covered parking.",
    category: "Luxury Apartment",
    propertyCategory: "Residential Apartment",
    transactionType: TransactionType.RENT,
    price: 125000,
    city: "Mumbai",
    state: "Maharashtra",
    locality: "Bandra West",
    pinCode: "400050",
    address: "Carter Road, Bandra West, Mumbai, Maharashtra",
    latitude: 19.0607,
    longitude: 72.8266,
    bhk: 3,
    bathrooms: 3,
    balconies: 2,
    builtUpArea: 1680,
    carpetArea: 1400,
    plotArea: null,
    plotDimensions: null,
    parking: 2,
    furnishing: Furnishing.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "West",
    roadAccess: "45 ft Seaface Road",
    ownershipType: "Leasehold",
    amenities: ["Swimming Pool", "Gymnasium", "24/7 Security", "CCTV Surveillance", "Lift", "Covered Parking", "Power Backup"],
    images: [
      { url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Seafront apartment exterior (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Living room (Demo)", isCover: false },
    ],
  },
  {
    title: "Cyberhub Executive Suites",
    slug: "cyberhub-executive-suites",
    description:
      "Sample demo listing: Semi-furnished 2 BHK rental apartment in DLF Phase 2, Gurugram close to CyberHub offices, rapid metro, clubhouse, and fitness center.",
    category: "Apartment",
    propertyCategory: "Residential Apartment",
    transactionType: TransactionType.RENT,
    price: 75000,
    city: "Gurugram",
    state: "Haryana",
    locality: "DLF Phase 2",
    pinCode: "122002",
    address: "DLF Phase 2, Sector 25, Gurugram, Haryana",
    latitude: 28.4946,
    longitude: 77.089,
    bhk: 2,
    bathrooms: 2,
    balconies: 2,
    builtUpArea: 1350,
    carpetArea: 1120,
    plotArea: null,
    plotDimensions: null,
    parking: 1,
    furnishing: Furnishing.SEMIFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "North",
    roadAccess: "40 ft Sector Road",
    ownershipType: "Freehold",
    amenities: ["Gymnasium", "Clubhouse", "24/7 Security", "Power Backup", "Lift", "Covered Parking"],
    images: [
      { url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Executive tower (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80", category: "LIVING_ROOM", caption: "Living room (Demo)", isCover: false },
    ],
  },
  {
    title: "Outer Ring Road Grade-A Tech Hub",
    slug: "orr-grade-a-tech-hub",
    description:
      "Sample demo listing: Grade-A commercial office space on Outer Ring Road, Bellandur, Bengaluru available for corporate lease with 4,200 sq.ft floorplate, 100% power backup, and high-speed elevators.",
    category: "Office Space",
    propertyCategory: "Commercial Office",
    transactionType: TransactionType.LEASE,
    price: 320000,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Bellandur",
    pinCode: "560103",
    address: "Outer Ring Road, Bellandur, Bengaluru, Karnataka",
    latitude: 12.9279,
    longitude: 77.6762,
    bhk: null,
    bathrooms: 4,
    balconies: null,
    builtUpArea: 4200,
    carpetArea: 3600,
    plotArea: null,
    plotDimensions: null,
    parking: 8,
    furnishing: Furnishing.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "East",
    roadAccess: "100 ft Outer Ring Road",
    ownershipType: "Commercial Lease",
    amenities: ["Power Backup", "Lift", "24/7 Security", "CCTV Surveillance", "Covered Parking", "Co-working Lounge"],
    images: [
      { url: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Grade-A commercial workspace (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Business park facade (Demo)", isCover: false },
    ],
  },
  {
    title: "Lower Parel High-Street Retail",
    slug: "lower-parel-high-street-retail",
    description:
      "Sample demo listing: Prime ground-floor retail shop in Lower Parel, Mumbai featuring wide frontage, high footfall, dedicated visitor parking, and 24/7 security.",
    category: "Shop",
    propertyCategory: "Commercial Retail",
    transactionType: TransactionType.SALE,
    price: 34000000,
    city: "Mumbai",
    state: "Maharashtra",
    locality: "Lower Parel",
    pinCode: "400013",
    address: "Senapati Bapat Marg, Lower Parel, Mumbai, Maharashtra",
    latitude: 18.9977,
    longitude: 72.8304,
    bhk: null,
    bathrooms: 2,
    balconies: null,
    builtUpArea: 1450,
    carpetArea: 1220,
    plotArea: null,
    plotDimensions: null,
    parking: 2,
    furnishing: Furnishing.UNFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "North-East",
    roadAccess: "80 ft Main Arterial Road",
    ownershipType: "Freehold",
    amenities: ["24/7 Security", "CCTV Surveillance", "Power Backup", "Visitor Parking", "Water Supply"],
    images: [
      { url: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "High-street retail frontage (Demo)", isCover: true },
    ],
  },
  {
    title: "Koramangala Prime Co-Living",
    slug: "koramangala-prime-coliving",
    description:
      "Sample demo listing: Fully furnished PG and co-living private studio suite in Koramangala 4th Block, Bengaluru with housekeeping, high-speed Wi-Fi, fitness zone, and 24/7 security.",
    category: "PG",
    propertyCategory: "PG & Co-living",
    transactionType: TransactionType.RENT,
    price: 18500,
    city: "Bengaluru",
    state: "Karnataka",
    locality: "Koramangala",
    pinCode: "560034",
    address: "Koramangala 4th Block, Bengaluru, Karnataka",
    latitude: 12.9352,
    longitude: 77.6245,
    bhk: 1,
    bathrooms: 1,
    balconies: 1,
    builtUpArea: 360,
    carpetArea: 310,
    plotArea: null,
    plotDimensions: null,
    parking: 1,
    furnishing: Furnishing.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "North",
    roadAccess: "40 ft Residential Avenue",
    ownershipType: "Monthly Rental",
    amenities: ["Gymnasium", "24/7 Security", "CCTV Surveillance", "Power Backup", "Lift", "Water Supply"],
    images: [
      { url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Furnished co-living suite (Demo)", isCover: true },
    ],
  },
  {
    title: "Jubilee Hills Heritage Home",
    slug: "jubilee-hills-heritage-home",
    description:
      "Sample demo listing: 4 BHK independent house in Jubilee Hills, Hyderabad with landscaped private courtyard, 3,400 sq.ft built-up area, 3-car parking, and rainwater harvesting.",
    category: "Independent House",
    propertyCategory: "Residential House",
    transactionType: TransactionType.SALE,
    price: 42500000,
    city: "Hyderabad",
    state: "Telangana",
    locality: "Jubilee Hills",
    pinCode: "500033",
    address: "Road No. 36, Jubilee Hills, Hyderabad, Telangana",
    latitude: 17.4319,
    longitude: 78.4071,
    bhk: 4,
    bathrooms: 4,
    balconies: 3,
    builtUpArea: 3400,
    carpetArea: 2950,
    plotArea: 3200,
    plotDimensions: "40 × 80 Feet",
    parking: 3,
    furnishing: Furnishing.SEMIFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    facing: "East",
    roadAccess: "50 ft Avenue Road",
    ownershipType: "Freehold",
    amenities: ["Private Garden", "24/7 Security", "CCTV Surveillance", "Power Backup", "Rainwater Harvesting", "Covered Parking"],
    images: [
      { url: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=85", category: "MAIN", caption: "Independent house exterior (Demo)", isCover: true },
      { url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80", category: "EXTERIOR", caption: "Private courtyard (Demo)", isCover: false },
    ],
  },
] as const;

async function seedDemoProperties(roleIdMap: Map<Role, string>): Promise<void> {
  const demoOwnerEmail = "demo.listings@estatehub.local";
  let demoOwner = await prisma.user.findUnique({ where: { email: demoOwnerEmail }, select: { id: true } });
  if (!demoOwner) {
    demoOwner = await prisma.user.create({
      data: {
        name: "EstateHub Demo Catalog",
        email: demoOwnerEmail,
        passwordHash: await bcrypt.hash("DemoOwner#NotForLogin!2026", 10),
        role: Role.OWNER,
        emailVerified: true,
      },
      select: { id: true },
    });
  }
  const ownerRoleId = roleIdMap.get(Role.OWNER);
  if (ownerRoleId) {
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: demoOwner.id, roleId: ownerRoleId } },
      create: { userId: demoOwner.id, roleId: ownerRoleId },
      update: {},
    });
  }

  for (const prop of DEMO_PROPERTIES) {
    const cityRecord = await prisma.city.upsert({
      where: { name: prop.city },
      create: {
        name: prop.city,
        slug: prop.city.toLowerCase().replace(/\s+/g, "-"),
        state: prop.state,
        featured: true,
        latitude: prop.latitude,
        longitude: prop.longitude,
      },
      update: { state: prop.state },
    });

    const localitySlug = prop.locality.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const localityRecord = await prisma.locality.upsert({
      where: { cityId_slug: { cityId: cityRecord.id, slug: localitySlug } },
      create: {
        name: prop.locality,
        slug: localitySlug,
        cityId: cityRecord.id,
        pinCode: prop.pinCode,
        latitude: prop.latitude,
        longitude: prop.longitude,
      },
      update: { name: prop.locality, pinCode: prop.pinCode },
    });

    const existing = await prisma.property.findUnique({
      where: { slug: prop.slug },
      include: { images: true, amenities: true },
    });

    if (!existing) {
      await prisma.property.create({
        data: {
          title: prop.title,
          slug: prop.slug,
          description: prop.description,
          category: prop.category,
          propertyCategory: prop.propertyCategory,
          transactionType: prop.transactionType,
          price: prop.price,
          monthlyRent:
            prop.transactionType === TransactionType.RENT || prop.transactionType === TransactionType.LEASE
              ? prop.price
              : null,
          address: prop.address,
          pinCode: prop.pinCode,
          latitude: prop.latitude,
          longitude: prop.longitude,
          bhk: prop.bhk,
          bathrooms: prop.bathrooms,
          balconies: prop.balconies,
          carpetArea: prop.carpetArea,
          builtUpArea: prop.builtUpArea,
          plotArea: prop.plotArea,
          plotDimensions: prop.plotDimensions,
          parking: prop.parking,
          furnishing: prop.furnishing,
          constructionStatus: prop.constructionStatus,
          facing: prop.facing,
          roadAccess: prop.roadAccess,
          ownershipType: prop.ownershipType,
          status: ListingStatus.PUBLISHED,
          verified: false,
          featured: true,
          isDemoData: true,
          owner: { connect: { id: demoOwner.id } },
          locality: { connect: { id: localityRecord.id } },
          images: {
            create: prop.images.map((img, idx) => ({
              url: img.url,
              caption: img.caption,
              category: img.category,
              isCover: img.isCover,
              sortOrder: idx,
            })),
          },
          amenities: {
            create: prop.amenities.map((name) => ({
              amenity: { connectOrCreate: { where: { name }, create: { name } } },
            })),
          },
        },
      });
    } else {
      await prisma.property.update({
        where: { id: existing.id },
        data: {
          isDemoData: existing.verified ? false : true,
          deletedAt: null,
        },
      });
      if (existing.images.length === 0) {
        await prisma.propertyImage.createMany({
          data: prop.images.map((img, idx) => ({
            propertyId: existing.id,
            url: img.url,
            caption: img.caption,
            category: img.category,
            isCover: img.isCover,
            sortOrder: idx,
          })),
        });
      }
      if (existing.amenities.length === 0) {
        for (const name of prop.amenities) {
          const am = await prisma.amenity.upsert({ where: { name }, create: { name }, update: {} });
          await prisma.propertyAmenity.upsert({
            where: { propertyId_amenityId: { propertyId: existing.id, amenityId: am.id } },
            create: { propertyId: existing.id, amenityId: am.id },
            update: {},
          });
        }
      }
    }
  }
}

async function main(): Promise<void> {
  const roleIdMap = await seedRbac();
  await seedDevelopers();
  await seedLocationsAndAmenities();
  await seedCmsAndSeo();
  await seedDemoProperties(roleIdMap);
  await seedOptionalSuperAdmin(roleIdMap);
  console.log("Database seed completed successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
