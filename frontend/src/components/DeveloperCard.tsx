import Link from "next/link";
import { ArrowUpRight, Building2, CheckCircle2, Layers, MapPin, TrendingUp } from "lucide-react";
import { formatDate, resolveMediaUrl } from "@/lib/format";
import type { Developer } from "@/lib/types";

type DeveloperCardProps = {
  developer: Developer;
  rank?: number;
};

export function DeveloperCard({ developer, rank }: DeveloperCardProps) {
  const logoSrc = resolveMediaUrl(developer.logoUrl);
  const fy26 = developer.fy26SalesBookings;

  return (
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#e6e0d2] bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#b8a16a] hover:shadow-xl">
      <div>
        {/* Top Row: Logo, Name, HQ & Verified Badge */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#e8e2d3] bg-[#faf8f3]">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={`${developer.name} logo`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="text-[#9d8954]" size={26} />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {rank !== undefined && (
                  <span className="rounded bg-[#f4efe3] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#887341]">
                    #{rank}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <MapPin size={12} className="text-[#9d8954]" />
                  HQ: {developer.headquarters}
                </span>
              </div>
              <h3 className="mt-1 font-serif text-xl font-semibold text-[#171815] group-hover:text-[#7c6838]">
                <Link href={`/developers/${developer.slug}`}>{developer.name}</Link>
              </h3>
            </div>
          </div>

          {developer.verified && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#087f5b]"
              title="Verified Real Estate Developer Profile"
            >
              <CheckCircle2 size={13} />
              Verified
            </span>
          )}
        </div>

        {/* Primary Segment */}
        <div className="mt-4">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#171815] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#e5d7b0]">
            <Layers size={12} />
            {developer.primarySegment}
          </span>
        </div>

        {/* Description & Key Strength */}
        <p className="mt-3.5 line-clamp-3 text-sm leading-6 text-slate-600">{developer.description}</p>
        <p className="mt-2.5 rounded-lg bg-[#faf8f3] px-3 py-2 text-xs leading-5 text-slate-700">
          <strong className="font-semibold text-[#171815]">Key Strength: </strong>
          {developer.keyStrength}
        </p>

        {/* Operating Locations */}
        {developer.operatingLocations.length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
              Major Operating Markets
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {developer.operatingLocations.slice(0, 5).map((loc) => (
                <span
                  key={loc}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {loc}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Financial Disclosure & Action Buttons */}
      <div className="mt-5 border-t border-[#ece7db] pt-4">
        {fy26 ? (
          <div className="rounded-xl border border-[#e9e2d0] bg-gradient-to-r from-[#fcfaf5] to-[#f6f1e4] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#7c6838]">
                <TrendingUp size={13} />
                {fy26.financialYear} {fy26.metricName}
              </span>
              <span className="rounded bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                Company-Reported
              </span>
            </div>
            <p className="mt-1 font-serif text-2xl font-bold text-[#171815]">{fy26.value}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Pre-sales bookings (not revenue) · Reported {formatDate(fy26.reportingDate)}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-500">
            Financial booking disclosures pending administrator update.
          </div>
        )}

        {developer.marketCap && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
            <span className="text-slate-500">
              Market Cap (as of {formatDate(developer.marketCap.asOfDate)})
            </span>
            <strong className="text-slate-800">{developer.marketCap.value}</strong>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link
            href={`/developers/${developer.slug}#projects`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#171815] bg-white px-3 text-xs font-bold uppercase tracking-wider text-[#171815] transition hover:bg-slate-50"
          >
            View Projects
          </Link>
          <Link
            href={`/developers/${developer.slug}`}
            className="inline-flex h-10 items-center justify-center gap-1 rounded-lg bg-[#171815] px-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#2d2f29]"
          >
            Explore Developer <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
