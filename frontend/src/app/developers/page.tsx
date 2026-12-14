"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Info, Search, SlidersHorizontal, TrendingUp } from "lucide-react";
import { DeveloperCard } from "@/components/DeveloperCard";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import type { Developer } from "@/lib/types";

export default function DevelopersDirectoryPage() {
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [hqFilter, setHqFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch("/api/developers?limit=50")
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) setDevelopers(d.data?.items ?? []);
        else setError(d.error ?? "Unable to load developer profiles.");
      })
      .catch(() => {
        if (active) setError("Unable to reach the developer registry service.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const headquartersOptions = useMemo(
    () => [...new Set(developers.map((d) => d.headquarters))].sort(),
    [developers],
  );

  const cityOptions = useMemo(
    () => [...new Set(developers.flatMap((d) => [d.headquarters, ...d.operatingLocations]))].sort(),
    [developers],
  );

  const filtered = useMemo(() => {
    return developers.filter((dev) => {
      if (verifiedOnly && !dev.verified) return false;
      if (hqFilter && dev.headquarters.toLowerCase() !== hqFilter.toLowerCase()) return false;
      if (
        cityFilter &&
        dev.headquarters.toLowerCase() !== cityFilter.toLowerCase() &&
        !dev.operatingLocations.some((loc) => loc.toLowerCase() === cityFilter.toLowerCase())
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = [
          dev.name,
          dev.headquarters,
          dev.primarySegment,
          dev.description,
          ...dev.segments,
          ...dev.operatingLocations,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [developers, query, hqFilter, cityFilter, verifiedOnly]);

  const maxBookings = useMemo(() => {
    return Math.max(
      1,
      ...filtered.map((d) => d.fy26SalesBookings?.numericValue ?? 0),
    );
  }, [filtered]);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />

      {/* Header Banner */}
      <section className="bg-[#171815] text-white py-16 border-b border-[#d6c79d]/20">
        <div className="mx-auto w-[min(1240px,calc(100%-40px))]">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#d6c79d]">
            Verified Builder Registry
          </p>
          <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight sm:text-5xl">
            India&apos;s Leading <em className="text-[#d6c79d]">Real Estate Developers</em>
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">
            Inspect verified corporate profiles, headquarters, primary real estate segments, operating corridors, and company-reported FY26 sales booking disclosures across India&apos;s premier developers.
          </p>
        </div>
      </section>

      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-10">
        {/* Filter Bar */}
        <div className="rounded-2xl border border-[#e6e0d2] bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-4">
            <label className="relative block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Search Developer</span>
              <div className="relative mt-1.5">
                <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, segment, or market..."
                  className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[#b8a16a]"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Headquarters</span>
              <select
                value={hqFilter}
                onChange={(e) => setHqFilter(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#b8a16a]"
              >
                <option value="">All Headquarters</option>
                {headquartersOptions.map((hq) => (
                  <option key={hq} value={hq}>
                    {hq}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Operating Market</span>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#b8a16a]"
              >
                <option value="">All Cities &amp; Corridors</option>
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end justify-between gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3.5 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                />
                <CheckCircle2 size={14} className="text-[#087f5b]" />
                Verified Only
              </label>

              {(query || hqFilter || cityFilter || verifiedOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setHqFilter("");
                    setCityFilter("");
                    setVerifiedOnly(false);
                  }}
                  className="h-10 text-xs font-bold text-[#8c7742] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* FY26 Company-Reported Sales Bookings Comparison Strip */}
        {!loading && filtered.some((d) => d.fy26SalesBookings?.numericValue) && (
          <section className="mt-8 rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-[#8c7742]" />
                <h2 className="font-serif text-xl font-semibold text-[#171815]">
                  FY26 Sales Bookings Overview (Company-Reported)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
                <Info size={13} /> Pre-sales booking values · Not recognized accounting revenue
              </span>
            </div>

            <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
              {filtered
                .filter((d) => d.fy26SalesBookings)
                .slice(0, 5)
                .map((dev) => {
                  const num = dev.fy26SalesBookings?.numericValue ?? 0;
                  const pct = Math.max(12, Math.round((num / maxBookings) * 100));
                  return (
                    <div key={dev.id} className="rounded-xl border border-slate-100 bg-[#faf8f3] p-3.5">
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{dev.name}</p>
                      <p className="mt-1 font-serif text-lg font-bold text-[#171815]">
                        {dev.fy26SalesBookings?.value}
                      </p>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full rounded-full bg-[#b8a16a]" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1.5 text-[10px] text-slate-500">HQ: {dev.headquarters}</p>
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {error}
          </p>
        )}

        {/* Cards Grid */}
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <SlidersHorizontal size={15} />
              {loading ? "Loading developers..." : `${filtered.length} developer profiles`}
            </span>
          </div>

          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-[430px] animate-pulse rounded-2xl border bg-white" />
              ))}
            </div>
          ) : filtered.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((dev, idx) => (
                <DeveloperCard key={dev.id} developer={dev} rank={idx + 1} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border bg-white p-12 text-center">
              <Building2 size={32} className="mx-auto text-slate-400" />
              <h2 className="mt-3 text-lg font-bold">No matching developers found</h2>
              <p className="mt-1 text-sm text-slate-500">Try clearing your headquarters or city filter.</p>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
