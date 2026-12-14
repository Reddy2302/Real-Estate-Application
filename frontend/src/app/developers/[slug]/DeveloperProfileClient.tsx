"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FolderTree,
  Globe,
  Images,
  Info,
  Layers,
  MapPin,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { PropertyCard } from "@/components/PropertyCard";
import { apiFetch, getStoredUser } from "@/lib/api";
import {
  formatConstructionStatus,
  formatDate,
  formatInrPrice,
  resolveMediaUrl,
} from "@/lib/format";
import type { DeveloperDetail, Project } from "@/lib/types";

export function DeveloperProfileClient() {
  const { slug } = useParams<{ slug: string }>();
  const [developer, setDeveloper] = useState<DeveloperDetail | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const loading = loadedSlug !== slug;

  const [selectedSegmentTab, setSelectedSegmentTab] = useState<string>("ALL");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const [enquirySent, setEnquirySent] = useState(false);
  const [enquiryError, setEnquiryError] = useState("");
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  const storedUser = typeof window !== "undefined" ? getStoredUser() : null;

  useEffect(() => {
    let active = true;
    apiFetch(`/api/developers/${slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) {
          setDeveloper(d.data);
          setLoadError("");
        } else {
          setDeveloper(null);
          setLoadError(d.error ?? "Developer profile not found.");
        }
      })
      .catch(() => {
        if (active) setLoadError("Unable to reach the developer profile service.");
      })
      .finally(() => {
        if (active) setLoadedSlug(slug);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const dynamicProjectTabs = useMemo(() => {
    if (!developer) return ["ALL"];
    const categories = Object.keys(developer.projectsByCategory ?? {});
    const tabs = ["ALL", "RESIDENTIAL", "COMMERCIAL", ...categories];
    return [...new Set(tabs)];
  }, [developer]);

  const displayedProjects = useMemo<Project[]>(() => {
    if (!developer) return [];
    if (selectedSegmentTab === "ALL") return developer.projects;
    if (selectedSegmentTab === "RESIDENTIAL") return developer.residentialProjects;
    if (selectedSegmentTab === "COMMERCIAL") return developer.commercialProjects;
    return developer.projectsByCategory[selectedSegmentTab] ?? [];
  }, [developer, selectedSegmentTab]);

  async function submitDeveloperEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!developer) return;
    setEnquiryError("");
    setSubmittingEnquiry(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await apiFetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryType: "DEVELOPER",
          developerId: developer.id,
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          preferredContactMethod: form.get("preferredContactMethod"),
          message: form.get("message"),
        }),
      });
      const result = await response.json();
      if (response.ok) setEnquirySent(true);
      else setEnquiryError(result.error ?? "Unable to submit your enquiry.");
    } catch {
      setEnquiryError("Unable to reach the service. Please try again.");
    } finally {
      setSubmittingEnquiry(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
        <Navbar />
        <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-12 space-y-6">
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-96 animate-pulse rounded-2xl bg-white lg:col-span-2" />
            <div className="h-96 animate-pulse rounded-2xl bg-white" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!developer) {
    return (
      <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
        <Navbar />
        <main className="grid flex-1 place-items-center px-6 py-20 text-center">
          <div>
            <Building2 size={42} className="mx-auto text-slate-400" />
            <h1 className="mt-4 font-serif text-3xl font-semibold text-[#171815]">
              {loadError || "Developer not found"}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Return to the verified developer directory to explore India&apos;s leading builders.
            </p>
            <Link
              href="/developers"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#171815] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white"
            >
              <ArrowLeft size={14} /> All Developers
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const logoSrc = resolveMediaUrl(developer.logoUrl);
  const bannerSrc =
    resolveMediaUrl(developer.bannerUrl) ||
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1800&q=85";

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: developer.name,
    description: developer.description,
    url: developer.websiteUrl ?? undefined,
    logo: logoSrc || undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: developer.headquarters,
      addressCountry: "IN",
    },
  };

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />

      {/* Hero Banner & Company Branding */}
      <section className="relative overflow-hidden bg-[#171815] text-white">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30"
          style={{ backgroundImage: `url(${bannerSrc})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#171815] via-[#171815]/90 to-[#171815]/60" />

        <div className="relative mx-auto w-[min(1240px,calc(100%-40px))] py-14">
          <Link
            href="/developers"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#d6c79d] hover:underline"
          >
            <ArrowLeft size={14} /> India&apos;s Leading Developers
          </Link>

          <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-[#b8a16a] bg-white p-1 shadow-xl">
                {logoSrc ? (
                  <img src={logoSrc} alt={`${developer.name} logo`} className="h-full w-full rounded-xl object-cover" />
                ) : (
                  <Building2 size={36} className="text-[#171815]" />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded bg-[#b8a16a]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#d6c79d]">
                    {developer.primarySegment}
                  </span>
                  {developer.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                      <CheckCircle2 size={14} /> Verified Company
                    </span>
                  )}
                </div>
                <h1 className="mt-2 font-serif text-4xl font-normal tracking-tight sm:text-5xl">
                  {developer.name}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-[#d6c79d]" />
                    Headquarters: <strong className="text-white">{developer.headquarters}</strong>
                  </span>
                  {developer.foundedYear && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} className="text-[#d6c79d]" />
                      Est. <strong className="text-white">{developer.foundedYear}</strong>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Layers size={14} className="text-[#d6c79d]" />
                    <strong className="text-white">{developer.projects.length}</strong> Verified Projects ·{" "}
                    <strong className="text-white">{developer.properties.length}</strong> Active Properties
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {developer.websiteUrl && (
                <a
                  href={developer.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20"
                >
                  <Globe size={15} /> Official Website <ExternalLink size={13} />
                </a>
              )}
              <a
                href="#developer-enquiry"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#b8a16a] px-5 text-xs font-bold uppercase tracking-wider text-[#171815] hover:bg-[#cbb57d]"
              >
                Enquire Now
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-12">
        <div className="grid gap-8 lg:grid-cols-[1fr_370px]">
          {/* Left Column */}
          <div className="space-y-10">
            {/* 1. Overview & Key Highlights */}
            <section className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9d8954]">
                Company Overview
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171815]">
                About {developer.name}
              </h2>
              <p className="mt-4 text-sm leading-7 text-slate-700">{developer.description}</p>

              <div className="mt-5 rounded-xl border border-[#e9e2d0] bg-[#faf8f3] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#7c6838]">Key Competitive Strength</p>
                <p className="mt-1 text-sm font-medium text-[#171815]">{developer.keyStrength}</p>
              </div>

              {developer.highlights.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">Company Highlights</h3>
                  <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {developer.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-700">
                        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#087f5b]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Segments & Operating Cities */}
              <div className="mt-7 grid gap-6 border-t border-slate-100 pt-6 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Primary Business Segments
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {developer.segments.map((seg) => (
                      <span
                        key={seg}
                        className="rounded-lg border border-[#e6e0d2] bg-[#fcfaf5] px-3 py-1.5 text-xs font-semibold text-[#171815]"
                      >
                        {seg}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Major Operating Cities
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {developer.operatingLocations.map((city) => (
                      <Link
                        key={city}
                        href={`/search?developer=${encodeURIComponent(developer.slug)}&city=${encodeURIComponent(city)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#087f5b] hover:text-[#087f5b]"
                      >
                        <MapPin size={12} /> {city}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Financial Disclosures & Company-Reported Metrics */}
            <section className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9d8954]">
                    Operational &amp; Financial Disclosures
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171815]">
                    Sales Bookings &amp; Verified Metrics
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                  <Info size={13} /> Company-Reported Figures (Not Accounting Revenue)
                </span>
              </div>

              {developer.metrics.length > 0 ? (
                <div className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {developer.metrics.map((metric) => (
                      <div
                        key={metric.id}
                        className="rounded-xl border border-[#e9e2d0] bg-gradient-to-br from-[#fcfaf5] to-[#f4efe1] p-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#7c6838]">
                            <TrendingUp size={14} />
                            {metric.financialYear} · {metric.metricName}
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {metric.isCompanyReported ? "Company-Reported" : "Verified Data"}
                          </span>
                        </div>
                        <p className="mt-2 font-serif text-3xl font-bold text-[#171815]">{metric.displayValue}</p>
                        <dl className="mt-3 space-y-1 border-t border-[#e5decb] pt-2.5 text-xs text-slate-600">
                          <div>
                            <dt className="inline font-semibold text-slate-700">Source: </dt>
                            <dd className="inline">{metric.source}</dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-slate-700">Reporting Date: </dt>
                            <dd className="inline">{formatDate(metric.reportingDate)}</dd>
                          </div>
                          {metric.asOfDate && (
                            <div>
                              <dt className="inline font-semibold text-slate-700">As-of Date: </dt>
                              <dd className="inline">{formatDate(metric.asOfDate)}</dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No financial metrics have been recorded yet.</p>
              )}
            </section>

            {/* 3. Dynamic Portfolio Hierarchy & Associated Projects */}
            <section id="projects" className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9d8954]">
                    Portfolio Architecture
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171815]">
                    {developer.name} Projects &amp; Developments
                  </h2>
                </div>
                <Link
                  href={`/search?developer=${encodeURIComponent(developer.slug)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#087f5b] hover:underline"
                >
                  Filter all properties by {developer.name} <ArrowRight size={14} />
                </Link>
              </div>

              {/* Dynamic Hierarchy Tree View */}
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <FolderTree size={15} className="text-[#8c7742]" />
                  <span>{developer.name}</span>
                </div>
                <div className="mt-2 ml-3 space-y-1.5 border-l-2 border-[#d6c79d] pl-4 text-slate-700">
                  <div className="flex items-center justify-between">
                    <span>├── Residential Projects</span>
                    <span className="font-semibold">{developer.residentialProjects.length} verified</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>├── Commercial Developments</span>
                    <span className="font-semibold">{developer.commercialProjects.length} verified</span>
                  </div>
                  {Object.entries(developer.projectsByCategory)
                    .filter(([cat]) => !["Residential Projects", "Commercial Developments"].includes(cat))
                    .map(([cat, list]) => (
                      <div key={cat} className="flex items-center justify-between">
                        <span>├── {cat}</span>
                        <span className="font-semibold">{list.length} verified</span>
                      </div>
                    ))}
                  <div className="flex items-center justify-between">
                    <span>└── Available Properties</span>
                    <span className="font-semibold">{developer.properties.length} active units</span>
                  </div>
                </div>
              </div>

              {/* Segment Filter Pills */}
              <div className="mt-5 flex flex-wrap gap-2">
                {dynamicProjectTabs.map((tabKey) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setSelectedSegmentTab(tabKey)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      selectedSegmentTab === tabKey
                        ? "bg-[#171815] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {tabKey === "ALL"
                      ? `All Projects (${developer.projects.length})`
                      : tabKey === "RESIDENTIAL"
                        ? `Residential (${developer.residentialProjects.length})`
                        : tabKey === "COMMERCIAL"
                          ? `Commercial (${developer.commercialProjects.length})`
                          : `${tabKey} (${developer.projectsByCategory[tabKey]?.length ?? 0})`}
                  </button>
                ))}
              </div>

              {displayedProjects.length > 0 ? (
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {displayedProjects.map((project) => (
                    <article
                      key={project.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-[#fbfaf7] transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <Link href={`/projects/${project.slug}`} className="relative block h-48 bg-slate-200">
                        {project.images[0] ? (
                          <img
                            src={resolveMediaUrl(project.images[0])}
                            alt={project.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-xs text-slate-500">Project image</div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-[#171815]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#d6c79d]">
                          {formatConstructionStatus(project.constructionStatus)}
                        </span>
                      </Link>
                      <div className="p-4">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#8c7742]">
                          <span>{project.category}</span>
                          {project.reraNumber && <span className="text-[#087f5b]">RERA: {project.reraNumber}</span>}
                        </div>
                        <h3 className="mt-1 font-serif text-xl font-semibold text-[#171815]">
                          <Link href={`/projects/${project.slug}`}>{project.name}</Link>
                        </h3>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin size={12} /> {project.locality}, {project.city}, {project.state}
                        </p>
                        <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                          <span className="font-bold text-slate-800">
                            {project.minPrice ? `From ${formatInrPrice(project.minPrice)}` : "Price on Request"}
                          </span>
                          <Link
                            href={`/projects/${project.slug}`}
                            className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#087f5b]"
                          >
                            Project Details <ArrowRight size={13} />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-[#fbfaf7] p-8 text-center">
                  <Building2 size={28} className="mx-auto text-[#9d8954]" />
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    No verified projects published in this category yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-slate-600">
                    In accordance with data-integrity standards, EstateHub Elite displays only verified project records entered by authorized administrators or developer representatives.
                  </p>
                </div>
              )}
            </section>

            {/* 4. Available Properties */}
            <section id="available-properties" className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9d8954]">
                    Active Inventory
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171815]">
                    Available Properties ({developer.properties.length})
                  </h2>
                </div>
                {developer.properties.length > 0 && (
                  <Link
                    href={`/search?developer=${encodeURIComponent(developer.slug)}`}
                    className="text-xs font-bold uppercase tracking-wider text-[#087f5b] hover:underline"
                  >
                    Search all →
                  </Link>
                )}
              </div>

              {developer.properties.length > 0 ? (
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {developer.properties.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-600">
                  No individual units or resale listings are currently active for {developer.name}. Submit an enquiry on this page to be notified of upcoming inventory.
                </p>
              )}
            </section>

            {/* 5. Project Gallery */}
            {developer.projectGallery.length > 0 && (
              <section className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
                <div className="flex items-center gap-2">
                  <Images size={18} className="text-[#9d8954]" />
                  <h2 className="font-serif text-2xl font-semibold text-[#171815]">Project Gallery</h2>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {developer.projectGallery.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setLightboxImage(resolveMediaUrl(img.url))}
                      className="group relative h-40 overflow-hidden rounded-xl bg-slate-100 text-left"
                    >
                      <img
                        src={resolveMediaUrl(img.url)}
                        alt={img.caption}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2.5 text-[11px] font-semibold text-white">
                        {img.projectName}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Sticky Developer Contact & Enquiry */}
          <aside id="developer-enquiry" className="h-fit rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm lg:sticky lg:top-24">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#9d8954]">
              Developer Advisory Desk
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171815]">
              Connect Regarding {developer.name}
            </h2>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Request verified project brochures, floor plans, pricing sheets, or schedule a private consultation.
            </p>

            {enquirySent ? (
              <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <strong className="block font-bold">Enquiry received</strong>
                <span className="mt-1 block text-xs">
                  Our advisory desk has logged your request for {developer.name} and will connect with you shortly.
                </span>
              </div>
            ) : (
              <form onSubmit={submitDeveloperEnquiry} className="mt-5 space-y-3.5">
                <label className="block text-xs font-bold text-slate-700">
                  Full Name
                  <input
                    name="name"
                    required
                    defaultValue={storedUser?.name ?? ""}
                    placeholder="Your name"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Email Address
                  <input
                    name="email"
                    type="email"
                    required
                    defaultValue={storedUser?.email ?? ""}
                    placeholder="you@example.com"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Phone Number
                  <input
                    name="phone"
                    type="tel"
                    required
                    defaultValue={storedUser?.phone ?? ""}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Preferred Contact Channel
                  <select
                    name="preferredContactMethod"
                    defaultValue="PHONE"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#b8a16a]"
                  >
                    <option value="PHONE">Phone Call</option>
                    <option value="EMAIL">Email</option>
                    <option value="WHATSAPP">WhatsApp</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Your Requirement
                  <textarea
                    name="message"
                    required
                    minLength={5}
                    defaultValue={`I would like information on verified residential/commercial projects by ${developer.name}.`}
                    className="mt-1.5 min-h-24 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-[#b8a16a]"
                  />
                </label>

                {enquiryError && (
                  <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700">
                    {enquiryError}
                  </p>
                )}

                <button
                  disabled={submittingEnquiry}
                  className="h-11 w-full rounded-lg bg-[#171815] text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#2a2c26] disabled:opacity-60"
                >
                  {submittingEnquiry ? "Submitting..." : "Submit Developer Enquiry"}
                </button>
              </form>
            )}

            {developer.websiteUrl && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <a
                  href={developer.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-[#171815]"
                >
                  <span>Visit Official Corporate Website</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            )}
          </aside>
        </div>
      </main>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-6"
        >
          <img src={lightboxImage} alt="Project gallery full view" className="max-h-[86vh] max-w-full rounded-xl" />
        </div>
      )}

      <Footer />
    </div>
  );
}
