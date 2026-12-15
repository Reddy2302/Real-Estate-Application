"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Building2,
  CheckCircle2,
  MapPin,
  Quote,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import { DeveloperCard } from "@/components/DeveloperCard";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { PropertyCard } from "@/components/PropertyCard";
import { apiFetch } from "@/lib/api";
import {
  formatConstructionStatus,
  formatInrPrice,
  formatPropertyPrice,
  resolveMediaUrl,
} from "@/lib/format";
import type { BlogPost, CmsBanner, Developer, Project, Property, ReviewItem } from "@/lib/types";

const DEFAULT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=88";

const CATEGORIES = [
  ["Luxury Apartments", "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=85", "Apartment"],
  ["Independent Villas", "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85", "Villa"],
  ["Independent Houses", "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=85", "Independent House"],
  ["Residential Plots", "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85", "Plot"],
  ["Commercial & Offices", "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85", "Office Space"],
  ["PG & Co-living", "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=85", "PG"],
] as const;

const FALLBACK_CITIES = [
  { name: "Bengaluru", imageUrl: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=82" },
  { name: "Mumbai", imageUrl: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=800&q=82" },
  { name: "Gurugram", imageUrl: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=82" },
  { name: "Hyderabad", imageUrl: "https://images.unsplash.com/photo-1572431447238-425af66a273b?auto=format&fit=crop&w=800&q=82" },
  { name: "Pune", imageUrl: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=800&q=82" },
  { name: "Chennai", imageUrl: "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=82" },
];

export default function Home() {
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developersLoading, setDevelopersLoading] = useState(true);
  const [developerError, setDeveloperError] = useState("");

  const [properties, setProperties] = useState<Property[]>([]);
  const [collectionFilter, setCollectionFilter] = useState<"ALL" | "BUY" | "RENT" | "COMMERCIAL" | "PG">("ALL");
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [featuredProperty, setFeaturedProperty] = useState<Property | null>(null);
  const [recentProjects, setRecentProjects] = useState<Project[]>([]);
  const [propertyError, setPropertyError] = useState("");

  const [heroBanner, setHeroBanner] = useState<CmsBanner | null>(null);
  const [testimonials, setTestimonials] = useState<ReviewItem[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [cities, setCities] = useState<Array<{ name: string; imageUrl?: string | null }>>(FALLBACK_CITIES);

  const [tab, setTab] = useState<"BUY" | "RENT" | "LEASE" | "PG" | "COMMERCIAL" | "NEW PROJECTS">("BUY");
  const [city, setCity] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [propertyType, setPropertyType] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;

    apiFetch("/api/developers?featured=true&limit=5")
      .then(async (r) => {
        const data = await r.json();
        if (!active) return;
        if (r.ok) setDevelopers(data.data?.items ?? []);
        else setDeveloperError(data.error ?? "Unable to load featured developers.");
      })
      .catch(() => {
        if (active) setDeveloperError("Unable to reach the developer directory service.");
      })
      .finally(() => {
        if (active) setDevelopersLoading(false);
      });

    apiFetch("/api/properties?limit=12")
      .then(async (r) => {
        const data = await r.json();
        if (!active) return;
        if (r.ok) setProperties(data.data?.items ?? []);
        else setPropertyError(data.error ?? "Property listings are unavailable.");
      })
      .catch(() => {
        if (active) setPropertyError("Unable to reach the property service.");
      })
      .finally(() => {
        if (active) setPropertiesLoading(false);
      });

    apiFetch("/api/properties/featured?limit=1")
      .then(async (r) => {
        const data = await r.json();
        if (!active) return;
        if (r.ok) setFeaturedProperty(data.data?.[0] ?? null);
      })
      .catch(() => undefined);

    apiFetch("/api/projects?limit=3")
      .then(async (r) => {
        const data = await r.json();
        if (!active) return;
        if (r.ok) setRecentProjects(data.data?.items ?? []);
      })
      .catch(() => undefined);

    apiFetch("/api/content/home")
      .then(async (r) => {
        if (!r.ok) return;
        const data = await r.json();
        if (!active) return;
        const home = data.data;
        if (home?.banners?.length) setHeroBanner(home.banners[0]);
        if (home?.testimonials?.length) setTestimonials(home.testimonials);
        if (home?.blogs?.length) setBlogs(home.blogs);
        if (home?.cities?.length) setCities(home.cities);
      })
      .catch(() => undefined);

    if (window.localStorage.getItem("estatezen_token")) {
      apiFetch("/api/favourites")
        .then(async (r) => {
          if (!r.ok) return;
          const data = await r.json();
          if (active) setSavedIds(new Set((data.data ?? []).map((p: Property) => p.id)));
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = city.trim();
    if (trimmed.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      apiFetch(`/api/search/suggestions?q=${encodeURIComponent(trimmed)}`)
        .then(async (r) => {
          if (!r.ok || !active) return;
          const d = await r.json();
          if (active) setSuggestions(d.data ?? []);
        })
        .catch(() => undefined);
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [city]);

  const searchParams = new URLSearchParams();
  if (tab === "RENT") searchParams.set("transactionType", "RENT");
  else if (tab === "LEASE") searchParams.set("transactionType", "LEASE");
  else if (tab === "COMMERCIAL") searchParams.set("transactionType", "COMMERCIAL");
  else searchParams.set("transactionType", "SALE");

  if (tab === "NEW PROJECTS") searchParams.set("newProjects", "true");
  if (city.trim()) searchParams.set("city", city.trim().split(",")[0].trim());

  const resolvedCategory = tab === "PG" ? "PG" : propertyType;
  if (resolvedCategory) searchParams.set("category", resolvedCategory);
  if (minPrice) searchParams.set("minPrice", minPrice);
  if (maxPrice) searchParams.set("maxPrice", maxPrice);
  const searchUrl = `/search?${searchParams.toString()}`;

  const toggleSave = async (event: React.MouseEvent<HTMLButtonElement>, property: Property) => {
    event.preventDefault();
    event.stopPropagation();
    const saved = savedIds.has(property.id);
    try {
      const response = await apiFetch(saved ? `/api/favourites/${property.id}` : "/api/favourites", {
        method: saved ? "DELETE" : "POST",
        ...(saved
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId: property.id }) }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPropertyError(
          data.error ?? (response.status === 401 ? "Sign in to save properties." : "Unable to update saved properties."),
        );
        return;
      }
      setSavedIds((current) => {
        const next = new Set(current);
        if (saved) next.delete(property.id);
        else next.add(property.id);
        return next;
      });
    } catch {
      setPropertyError("Unable to reach the service. Please try again.");
    }
  };

  const heroImage = resolveMediaUrl(heroBanner?.imageUrl) || DEFAULT_HERO_IMAGE;

  return (
    <main className="elite-page">
      <Navbar transparentOnTop />

      {/* HERO & ADVANCED SEARCH */}
      <section className="elite-hero">
        <div className="hero-image" style={{ backgroundImage: `url(${heroImage})` }} />
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="eyebrow">
            <span /> {heroBanner?.eyebrow || "Curated addresses for exceptional lives"}
          </p>
          <h1>
            Discover Spaces
            <br />
            <em>That Define Your Lifestyle.</em>
          </h1>
          <p className="hero-subtitle">
            {heroBanner?.subtitle ||
              "Verified luxury residences, Grade-A commercial spaces, and India's leading real estate developers on one trusted platform."}
          </p>

          <div className="elite-search">
            <div className="search-tabs" role="tablist" aria-label="Property transaction tabs">
              {(["BUY", "RENT", "LEASE", "COMMERCIAL", "PG", "NEW PROJECTS"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={tab === t ? "active" : ""}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="search-fields relative">
              <label className="relative">
                <span>City / Locality</span>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  list="home-location-suggestions"
                  placeholder="Bengaluru, Mumbai, Gurugram..."
                />
                {suggestions.length > 0 && (
                  <datalist id="home-location-suggestions">
                    {suggestions.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                )}
              </label>
              <label>
                <span>Property Type</span>
                <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                  <option value="">All Property Types</option>
                  <option value="Apartment">Apartments</option>
                  <option value="Independent House">Independent Houses</option>
                  <option value="Villa">Villas</option>
                  <option value="Plot">Residential Plots</option>
                  <option value="Commercial">Commercial Properties</option>
                  <option value="Office Space">Office Spaces</option>
                  <option value="Shop">Retail Shops</option>
                  <option value="PG">PG &amp; Co-living</option>
                </select>
              </label>
              <label>
                <span>Budget</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const [min, max] = e.target.value.split("-");
                    setMinPrice(min ?? "");
                    setMaxPrice(max ?? "");
                  }}
                >
                  <option value="">Any Budget</option>
                  <option value="0-5000000">Under ₹50 Lakh</option>
                  <option value="5000000-10000000">₹50 Lakh – ₹1 Crore</option>
                  <option value="10000000-30000000">₹1 Crore – ₹3 Crore</option>
                  <option value="30000000-100000000">₹3 Crore – ₹10 Crore</option>
                  <option value="100000000-">Above ₹10 Crore</option>
                </select>
              </label>
              <Link href={searchUrl} className="search-submit">
                <Search size={18} /> Explore Properties
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-white/80">
            <span className="font-bold uppercase tracking-wider text-[#d6c79d]">Quick Explore:</span>
            <Link href="/developers" className="rounded-full border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
              Top 5 Developers in India
            </Link>
            <Link href="/search?readyToMove=true" className="rounded-full border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
              Ready to Move
            </Link>
            <Link href="/search?reraVerified=true" className="rounded-full border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
              RERA Registered
            </Link>
            <Link href="/projects" className="rounded-full border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
              Verified Projects
            </Link>
          </div>
        </div>
        <a className="scroll-cue" href="#developers">
          <span>Explore</span>
          <ArrowDown size={16} />
        </a>
      </section>

      {/* SECTION: INDIA'S LEADING REAL ESTATE DEVELOPERS */}
      <section id="developers" className="bg-[#f8f5ec] py-24">
        <div className="elite-container">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="section-kicker">Verified Institutional Builders</p>
              <h2 className="mt-2 font-serif text-4xl font-normal tracking-tight text-[#171815] sm:text-5xl">
                India&apos;s Leading <em>Real Estate Developers</em>
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Explore verified developer profiles, primary segments, operating corridors, and company-reported FY26 sales booking disclosures stored directly in our real-time registry.
              </p>
            </div>
            <Link href="/developers" className="text-link">
              Explore all developers <ArrowRight size={16} />
            </Link>
          </div>

          {developerError && (
            <p role="alert" className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {developerError}
            </p>
          )}

          {developersLoading ? (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="h-[430px] animate-pulse rounded-2xl border border-[#e6e0d2] bg-white p-6">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 rounded-xl bg-slate-200" />
                    <div className="space-y-2">
                      <div className="h-3 w-24 rounded bg-slate-200" />
                      <div className="h-5 w-40 rounded bg-slate-200" />
                    </div>
                  </div>
                  <div className="mt-6 h-4 w-48 rounded bg-slate-200" />
                  <div className="mt-4 h-16 w-full rounded bg-slate-100" />
                  <div className="mt-6 h-20 w-full rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          ) : developers.length > 0 ? (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {developers.map((developer, index) => (
                <DeveloperCard key={developer.id} developer={developer} rank={index + 1} />
              ))}
            </div>
          ) : (
            !developerError && (
              <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
                No featured developers are currently published. Administrators can configure featured developers from the dashboard.
              </div>
            )
          )}
        </div>
      </section>

      {/* CURATED PROPERTIES */}
      <section id="collections" className="collection-section">
        <div className="elite-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Curated Collection</p>
              <h2>
                Exceptional homes,
                <br />
                <em>selected for you.</em>
              </h2>
            </div>
            <Link href="/search" className="text-link">
              View all properties <ArrowRight size={16} />
            </Link>
          </div>

          <div className="mb-7 flex flex-wrap items-center gap-2">
            {(
              [
                ["ALL", "All Listings"],
                ["BUY", "Buy"],
                ["RENT", "Rent"],
                ["COMMERCIAL", "Commercial & Lease"],
                ["PG", "PG & Co-living"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCollectionFilter(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold tracking-wide transition ${
                  collectionFilter === key
                    ? "bg-[#171815] text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#087f5b] hover:text-[#087f5b]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {propertyError && (
            <p role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {propertyError}
            </p>
          )}

          {propertiesLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-96 animate-pulse rounded-2xl border bg-white" />
              ))}
            </div>
          ) : properties.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {properties
                .filter((property) => {
                  if (collectionFilter === "ALL") return true;
                  if (collectionFilter === "BUY") return property.transactionType === "SALE";
                  if (collectionFilter === "RENT") return property.transactionType === "RENT" && property.category !== "PG";
                  if (collectionFilter === "COMMERCIAL")
                    return (
                      property.transactionType === "LEASE" ||
                      ["Office Space", "Shop", "Commercial"].includes(property.category)
                    );
                  return property.category === "PG";
                })
                .slice(0, 8)
                .map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  saved={savedIds.has(property.id)}
                  onToggleSave={(e, p) => void toggleSave(e, p)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <Building2 size={32} className="mx-auto text-[#9d8954]" />
              <h3 className="mt-3 text-lg font-bold text-slate-900">No published properties are available yet</h3>
              <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">
                Property owners, licensed agents, builders, and administrators can submit verified listings to appear here.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <Link
                  href="/post-property"
                  className="rounded-lg bg-[#171815] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  Post a Property
                </Link>
                <Link
                  href="/developers"
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Browse Developers
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* FEATURED SPOTLIGHT */}
      {featuredProperty && (
        <section className="project-feature">
          <div className="project-stage">
            {featuredProperty.images.length > 0 ? (
              <img
                src={resolveMediaUrl(featuredProperty.images[0])}
                alt={featuredProperty.title}
                className="active"
              />
            ) : (
              <div className="project-stage-shade" />
            )}
            <div className="project-stage-shade" />
          </div>
          <div className="project-panel">
            <p className="section-kicker">Featured Listing</p>
            <h2>{featuredProperty.title}</h2>
            <p className="developer">
              {featuredProperty.locality}, {featuredProperty.city}
              {featuredProperty.state ? `, ${featuredProperty.state}` : ""}
            </p>
            <p className="project-description line-clamp-4">{featuredProperty.description}</p>
            <div className="project-stats">
              <div>
                <strong>{formatPropertyPrice(featuredProperty)}</strong>
                <span>{featuredProperty.transactionType === "RENT" ? "Monthly rent" : "Asking price"}</span>
              </div>
              <div>
                <strong>{featuredProperty.bhk ? `${featuredProperty.bhk} BHK` : featuredProperty.category}</strong>
                <span>Configuration</span>
              </div>
              <div>
                <strong>{featuredProperty.carpetArea ? `${featuredProperty.carpetArea} sq.ft` : "—"}</strong>
                <span>Carpet area</span>
              </div>
            </div>
            <div className="project-actions">
              <Link href={`/property/${featuredProperty.slug}`} className="gold-button">
                Explore Property
              </Link>
              <Link href="/search?sort=newest" className="outline-button">
                View All Listings
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* RECENTLY ADDED PROJECTS */}
      <section id="projects" className="bg-white py-24">
        <div className="elite-container">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="section-kicker">Verified Developments</p>
              <h2 className="mt-2 font-serif text-4xl font-normal tracking-tight text-[#171815] sm:text-5xl">
                Recently Added <em>Projects</em>
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Residential townships, luxury apartments, and Grade-A commercial developments submitted by authorized builders and administrators.
              </p>
            </div>
            <Link href="/projects" className="text-link">
              View all projects <ArrowRight size={16} />
            </Link>
          </div>

          {recentProjects.length > 0 ? (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {recentProjects.map((project) => (
                <article
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-[#fbfaf7] shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <Link href={`/projects/${project.slug}`} className="relative block h-52 bg-slate-200">
                    {project.images[0] ? (
                      <img
                        src={resolveMediaUrl(project.images[0])}
                        alt={project.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-xs text-slate-500">Project cover</div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-[#171815]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#d6c79d]">
                      {formatConstructionStatus(project.constructionStatus)}
                    </span>
                  </Link>
                  <div className="p-5">
                    <Link
                      href={`/developers/${project.developer.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#8c7742] hover:underline"
                    >
                      {project.developer.name}
                      {project.developer.verified && <CheckCircle2 size={12} className="text-[#087f5b]" />}
                    </Link>
                    <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#171815]">
                      <Link href={`/projects/${project.slug}`}>{project.name}</Link>
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={13} /> {project.locality}, {project.city}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 text-xs">
                      <span className="font-semibold text-slate-800">
                        {project.minPrice ? `From ${formatInrPrice(project.minPrice)}` : project.category}
                      </span>
                      <Link href={`/projects/${project.slug}`} className="font-bold uppercase tracking-wider text-[#087f5b]">
                        Explore →
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-2xl border border-[#e6e0d2] bg-[#fbfaf7] p-8 sm:flex sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8c7742]">
                  <Sparkles size={14} /> Verified Project Registry
                </span>
                <h3 className="mt-1 text-lg font-bold text-[#171815]">
                  Authorized developer projects appear here once published
                </h3>
                <p className="mt-1 max-w-xl text-sm text-slate-600">
                  We never display unverified or synthetic project inventory. Explore official developer profiles or add verified projects from the Admin Dashboard.
                </p>
              </div>
              <Link
                href="/developers"
                className="mt-4 inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-[#171815] px-5 text-xs font-bold uppercase tracking-wider text-white sm:mt-0"
              >
                Browse Developers <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* EXPLORE BY CATEGORY & REAL ESTATE SEGMENTS */}
      <section className="category-section">
        <div className="elite-container">
          <div className="section-heading compact">
            <div>
              <p className="section-kicker">Explore by Category</p>
              <h2>
                Luxury, residential &amp;
                <br />
                <em>commercial spaces.</em>
              </h2>
            </div>
            <div className="hidden gap-3 sm:flex">
              <Link
                href="/search?minPrice=30000000"
                className="rounded-full border border-[#171815]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#171815] hover:bg-[#171815] hover:text-white"
              >
                Luxury Homes
              </Link>
              <Link
                href="/search?transactionType=COMMERCIAL"
                className="rounded-full border border-[#171815]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#171815] hover:bg-[#171815] hover:text-white"
              >
                Commercial Real Estate
              </Link>
            </div>
          </div>
          <div className="category-grid">
            {CATEGORIES.map(([title, image, category]) => (
              <Link
                href={`/search?category=${encodeURIComponent(category)}`}
                className="category-card"
                key={title}
              >
                <img src={image} alt={title} loading="lazy" />
                <div />
                <h3>{title}</h3>
                <span>
                  <ArrowRight size={16} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* AMENITIES */}
      <section className="amenity-section">
        <div className="elite-container amenity-layout">
          <div>
            <p className="section-kicker">Life, elevated</p>
            <h2>
              A world of thoughtful
              <br />
              <em>experiences.</em>
            </h2>
            <p className="amenity-intro">
              Filter properties across India by wellness, sustainability, security, and lifestyle amenities designed for modern urban communities.
            </p>
          </div>
          <div className="amenity-list">
            {[
              "Infinity Swimming Pool",
              "Private Clubhouse",
              "Wellness & Yoga Studio",
              "Landscaped Gardens",
              "Children's Play Zone",
              "Sports & Fitness Center",
              "Co-working Lounge",
              "EV Charging",
            ].map((item, index) => (
              <Link
                key={item}
                href={`/search?amenity=${encodeURIComponent(item)}`}
                className="group flex min-h-[86px] items-center gap-4 border-b border-white/12 px-4 text-white no-underline transition hover:bg-white/5"
              >
                <span className="font-serif text-xs text-[#b8a16a]">{String(index + 1).padStart(2, "0")}</span>
                <strong className="font-serif text-lg font-normal group-hover:text-[#d6c79d]">{item}</strong>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR CITIES */}
      <section className="location-section">
        <div className="elite-container">
          <div className="section-heading compact">
            <div>
              <p className="section-kicker">Popular Destinations</p>
              <h2>
                Live where opportunity
                <br />
                <em>meets inspiration.</em>
              </h2>
            </div>
          </div>
          <div className="location-grid">
            {cities.slice(0, 6).map((c) => (
              <Link
                href={`/search?city=${encodeURIComponent(c.name)}`}
                className="location-card"
                key={c.name}
              >
                <img
                  src={
                    c.imageUrl ||
                    "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=82"
                  }
                  alt={c.name}
                  loading="lazy"
                />
                <div />
                <span>{c.name}</span>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CUSTOMER TESTIMONIALS (WHEN PUBLISHED IN CMS) & MARKET INSIGHTS */}
      {(testimonials.length > 0 || blogs.length > 0) && (
        <section className="bg-[#f8f5ec] py-20">
          <div className="elite-container space-y-20">
            {testimonials.length > 0 && (
              <div>
                <p className="section-kicker">Client Stories</p>
                <h2 className="mt-2 font-serif text-4xl font-normal text-[#171815]">
                  Trusted by discerning <em>homebuyers &amp; investors.</em>
                </h2>
                <div className="mt-10 grid gap-6 md:grid-cols-3">
                  {testimonials.map((t) => (
                    <article key={t.id} className="rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm">
                      <div className="flex items-center justify-between">
                        <Quote size={22} className="text-[#b8a16a]" />
                        <div className="flex gap-0.5 text-amber-500">
                          {Array.from({ length: t.rating }).map((_, i) => (
                            <Star key={i} size={14} fill="currentColor" />
                          ))}
                        </div>
                      </div>
                      {t.title && <h3 className="mt-4 font-bold text-slate-900">{t.title}</h3>}
                      <p className="mt-2 text-sm leading-6 text-slate-600">{t.comment}</p>
                      <div className="mt-5 border-t pt-3">
                        <p className="text-sm font-bold text-[#171815]">{t.authorName}</p>
                        {t.authorRole && <p className="text-xs text-slate-500">{t.authorRole}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {blogs.length > 0 && (
              <div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="section-kicker">Editorial &amp; Research</p>
                    <h2 className="mt-2 font-serif text-4xl font-normal text-[#171815]">
                      Market <em>Insights</em>
                    </h2>
                  </div>
                  <Link href="/insights" className="text-link">
                    All articles <ArrowRight size={15} />
                  </Link>
                </div>
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {blogs.map((post) => (
                    <article key={post.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                      {post.coverImageUrl && (
                        <img
                          src={resolveMediaUrl(post.coverImageUrl)}
                          alt={post.title}
                          loading="lazy"
                          className="h-44 w-full object-cover"
                        />
                      )}
                      <div className="p-5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#087f5b]">
                          {post.category}
                        </span>
                        <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                          <Link href={`/insights/${post.slug}`}>{post.title}</Link>
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{post.excerpt}</p>
                        <Link
                          href={`/insights/${post.slug}`}
                          className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-[#171815]"
                        >
                          Read Insight →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* FINAL CTA */}
      <section className="final-cta">
        <div>
          <p className="section-kicker">Begin your search</p>
          <h2>
            Your Next Chapter Starts
            <br />
            With the <em>Right Address.</em>
          </h2>
        </div>
        <div className="cta-actions">
          <Link href="/search" className="gold-button">
            Explore Properties
          </Link>
          <Link href="/post-property" className="light-button">
            List Your Property
          </Link>
          <Link href="/contact" className="text-button">
            Contact Our Advisory Team <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
