"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import type { AgentSummary } from "@/lib/types";

export default function AgentsDirectoryPage() {
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [cityFilter, setCityFilter] = useState("");
  const currentUrl = cityFilter.trim()
    ? `/api/agents?city=${encodeURIComponent(cityFilter.trim())}`
    : "/api/agents";
  const loading = loadedUrl !== currentUrl;

  useEffect(() => {
    let active = true;
    apiFetch(currentUrl)
      .then(async (r) => {
        if (!r.ok || !active) return;
        const d = await r.json();
        if (active) setAgents(d.data ?? []);
      })
      .finally(() => {
        if (active) setLoadedUrl(currentUrl);
      });
    return () => {
      active = false;
    };
  }, [currentUrl]);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />
      <section className="bg-[#171815] text-white py-14 border-b border-[#d6c79d]/20">
        <div className="mx-auto w-[min(1240px,calc(100%-40px))]">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#d6c79d]">Advisory Network</p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl">
            Verified <em className="text-[#d6c79d]">Real Estate Agents</em>
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75">
            Connect with registered channel partners and RERA-licensed real estate advisors across India&apos;s prime property markets.
          </p>
        </div>
      </section>

      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <input
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Filter by operating city..."
            className="h-11 w-full max-w-xs rounded-lg border bg-white px-3.5 text-sm outline-none focus:border-[#087f5b]"
          />
          <Link
            href="/register"
            className="rounded-lg bg-[#171815] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
          >
            Join as Verified Agent
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl border bg-white" />
            ))}
          </div>
        ) : agents.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {agents.map((agent) => (
              <article key={agent.id} className="rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#171815]">{agent.agencyName}</h2>
                    <p className="mt-0.5 text-sm font-medium text-slate-600">{agent.name}</p>
                  </div>
                  {agent.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-[#087f5b]">
                      <CheckCircle2 size={13} /> Verified
                    </span>
                  )}
                </div>
                {agent.reraId && (
                  <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#087f5b]">
                    <ShieldCheck size={14} /> RERA: {agent.reraId}
                  </p>
                )}
                {agent.bio && <p className="mt-3 text-xs leading-5 text-slate-600">{agent.bio}</p>}
                {agent.operatingCities.length > 0 && (
                  <p className="mt-3 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={13} /> {agent.operatingCities.join(", ")}
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                  <span className="font-semibold text-slate-700">{agent.activeListings} Active Listings</span>
                  <Link href="/search" className="font-bold text-[#087f5b] hover:underline">
                    Browse Listings →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border bg-white p-12 text-center">
            <Building2 size={32} className="mx-auto text-[#9d8954]" />
            <h2 className="mt-3 text-lg font-bold">No registered agents in this filter yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Real estate agents can register and obtain verification through the administrator approval queue.
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
