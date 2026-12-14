import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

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

async function main(): Promise<void> {
  const roleIdMap = await seedRbac();
  await seedDevelopers();
  await seedLocationsAndAmenities();
  await seedCmsAndSeo();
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
