"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, MapPin, Search } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { formatConstructionStatus, formatInrPrice, resolveMediaUrl } from "@/lib/format";
import type { Developer, Project } from "@/lib/types";

function ProjectsDirectoryContent() {
  const searchParams = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [developer, setDeveloper] = useState(searchParams.get("developer") ?? "");
  const [projectType, setProjectType] = useState(searchParams.get("projectType") ?? "");
  const [constructionStatus, setConstructionStatus] = useState(searchParams.get("constructionStatus") ?? "");

  const requestKey = `${q}|${city}|${developer}|${projectType}|${constructionStatus}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    apiFetch("/api/developers?limit=50")
      .then(async (r) => {
        if (!r.ok || !active) return;
        const d = await r.json();
        if (active) setDevelopers(d.data?.items ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    query.set("limit", "30");
    if (q.trim()) query.set("q", q.trim());
    if (city.trim()) query.set("city", city.trim());
    if (developer) query.set("developer", developer);
    if (projectType) query.set("projectType", projectType);
    if (constructionStatus) query.set("constructionStatus", constructionStatus);

    apiFetch(`/api/projects?${query.toString()}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) {
          setProjects(d.data?.items ?? []);
          setError("");
        } else {
          setError(d.error ?? "Unable to load projects.");
        }
      })
      .catch(() => {
        if (active) setError("Unable to reach the project directory service.");
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey, q, city, developer, projectType, constructionStatus]);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />

      <section className="bg-[#171815] text-white py-14 border-b border-[#d6c79d]/20">
        <div className="mx-auto w-[min(1240px,calc(100%-40px))]">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#d6c79d]">
            Verified Developments
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl">
            Residential &amp; Commercial <em className="text-[#d6c79d]">Projects</em>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">
            Explore verified residential townships, luxury apartment enclaves, IT parks, and mixed-use developments linked directly to authorized builders.
          </p>
        </div>
      </section>

      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-10">
        <div className="rounded-2xl border border-[#e6e0d2] bg-white p-5 shadow-sm">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Keyword</span>
              <div className="relative mt-1.5">
                <Search size={15} className="absolute left-3 top-3 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Project or locality..."
                  className="h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none focus:border-[#b8a16a]"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">City</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru, Mumbai..."
                className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#b8a16a]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Developer</span>
              <select
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#b8a16a]"
              >
                <option value="">All Developers</option>
                {developers.map((d) => (
                  <option key={d.id} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Segment</span>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#b8a16a]"
              >
                <option value="">All Segments</option>
                <option value="RESIDENTIAL">Residential</option>
                <option value="COMMERCIAL">Commercial</option>
                <option value="MIXED_USE">Mixed-Use</option>
                <option value="PLOTTED">Plotted</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Status</span>
              <select
                value={constructionStatus}
                onChange={(e) => setConstructionStatus(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#b8a16a]"
              >
                <option value="">Any Status</option>
                <option value="NEW_LAUNCH">New Launch</option>
                <option value="UNDER_CONSTRUCTION">Under Construction</option>
                <option value="READY_TO_MOVE">Ready to Move</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            {error}
          </p>
        )}

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl border bg-white" />
              ))}
            </div>
          ) : projects.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#e6e0d2] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div>
                    <Link href={`/projects/${project.slug}`} className="relative block h-52 bg-slate-200">
                      {project.images[0] ? (
                        <img
                          src={resolveMediaUrl(project.images[0])}
                          alt={project.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-xs text-slate-500">Project preview</div>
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
                      <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#171815]">
                        <Link href={`/projects/${project.slug}`}>{project.name}</Link>
                      </h2>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin size={13} /> {project.locality}, {project.city}, {project.state}
                      </p>
                      <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-600">{project.description}</p>
                      {project.reraNumber && (
                        <p className="mt-2 text-[11px] font-semibold text-[#087f5b]">RERA: {project.reraNumber}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs">
                    <span className="font-bold text-slate-900">
                      {project.minPrice ? `From ${formatInrPrice(project.minPrice)}` : project.category}
                    </span>
                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#171815] hover:text-[#087f5b]"
                    >
                      View Project <ArrowRight size={13} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#e6e0d2] bg-white p-12 text-center">
              <Building2 size={36} className="mx-auto text-[#9d8954]" />
              <h2 className="mt-3 font-serif text-2xl font-semibold text-[#171815]">
                No verified projects match your current filters
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                Project listings are added exclusively through verified administrator or authorized builder submissions. Explore our verified developer profiles or clear filters.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link
                  href="/developers"
                  className="rounded-lg bg-[#171815] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  Explore Developers
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#fbfaf7]">Loading projects...</main>}>
      <ProjectsDirectoryContent />
    </Suspense>
  );
}
