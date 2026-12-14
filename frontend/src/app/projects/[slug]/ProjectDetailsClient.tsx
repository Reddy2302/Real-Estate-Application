"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { GoogleMapEmbed } from "@/components/GoogleMapEmbed";
import { Navbar } from "@/components/Navbar";
import { PropertyCard } from "@/components/PropertyCard";
import { apiFetch, getStoredUser } from "@/lib/api";
import {
  formatConstructionStatus,
  formatDate,
  formatInrPrice,
  resolveMediaUrl,
} from "@/lib/format";
import type { Project } from "@/lib/types";

export function ProjectDetailsClient() {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const loading = loadedSlug !== slug;

  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const storedUser = typeof window !== "undefined" ? getStoredUser() : null;

  useEffect(() => {
    let active = true;
    apiFetch(`/api/projects/${slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) {
          setProject(d.data);
          setActiveImageIdx(0);
          setLoadError("");
        } else {
          setProject(null);
          setLoadError(d.error ?? "Project not found.");
        }
      })
      .catch(() => {
        if (active) setLoadError("Unable to load project details.");
      })
      .finally(() => {
        if (active) setLoadedSlug(slug);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function submitEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    setFormError("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const r = await apiFetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryType: "PROJECT",
          projectId: project.id,
          developerId: project.developerId,
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          message: form.get("message"),
        }),
      });
      const d = await r.json();
      if (r.ok) setSent(true);
      else setFormError(d.error ?? "Unable to submit enquiry.");
    } catch {
      setFormError("Unable to reach the service. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
        <Navbar />
        <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
        <Navbar />
        <main className="grid flex-1 place-items-center p-10 text-center">
          <div>
            <Building2 size={40} className="mx-auto text-slate-400" />
            <h1 className="mt-4 font-serif text-3xl font-semibold">{loadError || "Project unavailable"}</h1>
            <Link
              href="/projects"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#171815] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
            >
              <ArrowLeft size={14} /> Browse Projects
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const coverUrl = resolveMediaUrl(project.images[activeImageIdx] ?? project.images[0]);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />

      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-8">
        <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link href="/projects" className="font-semibold hover:text-slate-900">
            Projects
          </Link>
          <span>/</span>
          <Link href={`/developers/${project.developer.slug}`} className="font-semibold hover:text-slate-900">
            {project.developer.name}
          </Link>
          <span>/</span>
          <span className="text-slate-800">{project.name}</span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_370px]">
          <div className="space-y-8">
            {/* Gallery */}
            <div className="overflow-hidden rounded-2xl border bg-white p-3 shadow-sm">
              <div className="relative h-[420px] overflow-hidden rounded-xl bg-slate-100">
                {coverUrl ? (
                  <img src={coverUrl} alt={project.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-sm text-slate-400">No project image uploaded</div>
                )}
                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#171815]/90 px-3 py-1 text-xs font-bold text-[#d6c79d]">
                    {formatConstructionStatus(project.constructionStatus)}
                  </span>
                  {project.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#087f5b]">
                      <ShieldCheck size={14} /> Verified Project
                    </span>
                  )}
                </div>
              </div>
              {project.images.length > 1 && (
                <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                  {project.images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                        idx === activeImageIdx ? "border-[#b8a16a]" : "border-transparent opacity-70"
                      }`}
                    >
                      <img src={resolveMediaUrl(img)} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Header & Specs */}
            <section className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <Link
                    href={`/developers/${project.developer.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8c7742] hover:underline"
                  >
                    By {project.developer.name}
                    {project.developer.verified && <CheckCircle2 size={14} className="text-[#087f5b]" />}
                  </Link>
                  <h1 className="mt-1 font-serif text-3xl font-semibold text-[#171815] sm:text-4xl">
                    {project.name}
                  </h1>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin size={16} className="text-[#087f5b]" />
                    {project.address}, {project.locality}, {project.city}, {project.state} {project.pinCode ?? ""}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Indicative Price Band</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-[#087f5b]">
                    {project.minPrice
                      ? project.maxPrice
                        ? `${formatInrPrice(project.minPrice)} – ${formatInrPrice(project.maxPrice)}`
                        : `From ${formatInrPrice(project.minPrice)}`
                      : "Price on Request"}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-100 py-5 sm:grid-cols-4">
                <div>
                  <span className="text-xs text-slate-400">Project Segment</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{project.category}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Status</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {formatConstructionStatus(project.constructionStatus)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Possession Target</span>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                    <Calendar size={14} className="text-slate-400" />
                    {formatDate(project.possessionDate)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Units Inventory</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {project.availableUnits !== null && project.availableUnits !== undefined
                      ? `${project.availableUnits} available${project.totalUnits ? ` / ${project.totalUnits} total` : ""}`
                      : project.totalUnits
                        ? `${project.totalUnits} total units`
                        : "Contact desk"}
                  </p>
                </div>
              </div>

              {project.reraNumber && (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
                  <strong>RERA Registration Number:</strong> {project.reraNumber}
                </div>
              )}

              <h2 className="mt-6 text-lg font-bold text-slate-900">Project Overview</h2>
              <p className="mt-2.5 text-sm leading-7 text-slate-700">{project.description}</p>

              {project.highlights.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">Key Highlights</h3>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {project.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#087f5b]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {project.amenities.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">Project Amenities</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {project.amenities.map((amenity) => (
                      <span key={amenity} className="rounded-lg border bg-[#faf8f3] px-3 py-1.5 text-xs font-medium text-slate-800">
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Available Units / Properties in this Project */}
            <section className="rounded-2xl border border-[#e6e0d2] bg-white p-7 shadow-sm">
              <h2 className="font-serif text-2xl font-semibold text-[#171815]">
                Available Units &amp; Properties ({project.properties?.length ?? 0})
              </h2>
              {project.properties && project.properties.length > 0 ? (
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  {project.properties.map((prop) => (
                    <PropertyCard key={prop.id} property={prop} />
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-600">
                  Individual unit listings for {project.name} have not been published separately yet. Request the unit availability sheet using the enquiry form.
                </p>
              )}
            </section>

            {/* Google Map */}
            <section>
              <h2 className="mb-3 font-serif text-2xl font-semibold text-[#171815]">Location &amp; Connectivity</h2>
              <GoogleMapEmbed
                title={project.name}
                address={`${project.address}, ${project.locality}, ${project.city}, ${project.state}`}
                latitude={project.latitude}
                longitude={project.longitude}
              />
            </section>
          </div>

          {/* Right Sidebar */}
          <aside className="h-fit space-y-6 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm">
              <h2 className="font-serif text-xl font-semibold text-[#171815]">Enquire About {project.name}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Receive verified floor plans, payment schedules, and site visit assistance.
              </p>

              {sent ? (
                <div role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-[#087f5b]">
                  Your project enquiry has been logged. Our advisory desk will contact you shortly.
                </div>
              ) : (
                <form onSubmit={submitEnquiry} className="mt-4 space-y-3">
                  <input
                    name="name"
                    required
                    defaultValue={storedUser?.name ?? ""}
                    placeholder="Your full name"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                  <input
                    name="email"
                    type="email"
                    required
                    defaultValue={storedUser?.email ?? ""}
                    placeholder="Email address"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                  <input
                    name="phone"
                    type="tel"
                    required
                    defaultValue={storedUser?.phone ?? ""}
                    placeholder="Phone number"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#b8a16a]"
                  />
                  <textarea
                    name="message"
                    required
                    defaultValue={`Please share floor plans, RERA details, and unit availability for ${project.name}.`}
                    className="min-h-24 w-full rounded-lg border p-3 text-sm outline-none focus:border-[#b8a16a]"
                  />
                  {formError && (
                    <p role="alert" className="text-xs text-red-700">
                      {formError}
                    </p>
                  )}
                  <button
                    disabled={submitting}
                    className="h-11 w-full rounded-lg bg-[#171815] text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60"
                  >
                    {submitting ? "Sending..." : "Request Project Brochure & Callback"}
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-[#e6e0d2] bg-white p-5 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Developer Profile</p>
              <Link
                href={`/developers/${project.developer.slug}`}
                className="mt-3 flex items-center gap-3 hover:opacity-90"
              >
                <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border bg-[#faf8f3]">
                  {project.developer.logoUrl ? (
                    <img
                      src={resolveMediaUrl(project.developer.logoUrl)}
                      alt={project.developer.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2 size={22} />
                  )}
                </div>
                <div>
                  <p className="font-bold text-slate-900">{project.developer.name}</p>
                  <p className="text-xs text-slate-500">HQ: {project.developer.headquarters}</p>
                </div>
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
