"use client";

import Link from "next/link";
import { ArrowRight, Bath, BedDouble, Building2, Camera, GitCompareArrows, Heart, MapPin, ShieldCheck, Square } from "lucide-react";
import {
  formatConstructionStatus,
  formatPricePerSqft,
  formatPropertyPrice,
  resolveMediaUrl,
} from "@/lib/format";
import type { Property } from "@/lib/types";

type PropertyCardProps = {
  property: Property;
  saved?: boolean;
  compared?: boolean;
  onToggleSave?: (event: React.MouseEvent<HTMLButtonElement>, property: Property) => void;
  onToggleCompare?: (property: Property) => void;
};

export function PropertyCard({
  property,
  saved = false,
  compared = false,
  onToggleSave,
  onToggleCompare,
}: PropertyCardProps) {
  const coverUrl = resolveMediaUrl(property.featuredImage ?? property.images[0]);
  const primaryArea = property.builtUpArea ?? property.carpetArea ?? property.plotArea;
  const perSqft =
    property.transactionType === "SALE"
      ? formatPricePerSqft(property.price, primaryArea)
      : null;

  return (
    <article className="property-card flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div>
        <div className="relative h-56 w-full overflow-hidden bg-slate-100">
          <Link href={`/properties/${property.slug}`} className="block h-full w-full">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={property.title}
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 hover:scale-105"
              />
            ) : (
              <div className="grid h-full place-items-center text-slate-400">
                <div className="flex flex-col items-center gap-1.5 text-xs">
                  <Building2 size={28} />
                  <span>Property preview</span>
                </div>
              </div>
            )}
          </Link>

          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
            {property.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#087f5b] shadow-sm">
                <ShieldCheck size={12} /> Verified
              </span>
            )}
            {property.isDemoData && !property.verified && (
              <span className="rounded-full bg-amber-100/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-900 shadow-sm">
                Demo Data
              </span>
            )}
            {property.reraNumber && (
              <span className="rounded-full bg-[#171815]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#d6c79d]">
                RERA
              </span>
            )}
            {property.constructionStatus && (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                {formatConstructionStatus(property.constructionStatus)}
              </span>
            )}
          </div>

          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => onToggleSave(e, property)}
              aria-label={saved ? "Remove saved property" : "Save property"}
              aria-pressed={saved}
              className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-sm transition ${
                saved ? "text-rose-600" : "text-slate-700 hover:text-rose-600"
              }`}
            >
              <Heart size={17} fill={saved ? "currentColor" : "none"} />
            </button>
          )}
          {property.images.length > 0 && (
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white">
              <Camera size={12} /> {property.images.length}
            </span>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-serif text-xl font-bold text-[#087f5b]">{formatPropertyPrice(property)}</p>
            {perSqft && <span className="text-xs font-medium text-slate-400">{perSqft}</span>}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>{property.category}</span>
            <span>·</span>
            <span>{property.transactionType === "SALE" ? "Buy" : property.transactionType}</span>
            {property.developer && (
              <>
                <span>·</span>
                <Link href={`/developers/${property.developer.slug}`} className="text-[#8d7843] hover:underline">
                  {property.developer.name}
                </Link>
              </>
            )}
          </div>

          <h3 className="mt-2 line-clamp-1 text-lg font-bold text-slate-900 hover:text-[#087f5b]">
            <Link href={`/properties/${property.slug}`}>{property.title}</Link>
          </h3>

          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
            <MapPin size={13} className="shrink-0 text-slate-400" />
            <span className="line-clamp-1">
              {property.locality}, {property.city}
              {property.state ? `, ${property.state}` : ""}
            </span>
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
            {property.bhk ? (
              <span className="inline-flex items-center gap-1">
                <BedDouble size={14} className="text-slate-400" /> {property.bhk} BHK
              </span>
            ) : null}
            {property.bathrooms ? (
              <span className="inline-flex items-center gap-1">
                <Bath size={14} className="text-slate-400" /> {property.bathrooms} Baths
              </span>
            ) : null}
            {primaryArea ? (
              <span className="inline-flex items-center gap-1">
                <Square size={14} className="text-slate-400" /> {primaryArea.toLocaleString("en-IN")} sq.ft
              </span>
            ) : null}
            {property.plotDimensions ? (
              <span className="text-slate-500">{property.plotDimensions}</span>
            ) : null}
          </div>

          {property.amenities?.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {property.amenities.slice(0, 3).map((amenity) => (
                <span key={amenity} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {amenity}
                </span>
              ))}
              {property.amenities.length > 3 && (
                <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                  +{property.amenities.length - 3} more
                </span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <div className="flex items-center gap-3">
          {onToggleCompare ? (
            <button
              type="button"
              onClick={() => onToggleCompare(property)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                compared ? "text-[#087f5b]" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <GitCompareArrows size={14} />
              {compared ? "In Compare" : "Compare"}
            </button>
          ) : null}
          <Link
            href={`/properties/${property.slug}#enquiry`}
            className="rounded-lg border border-[#087f5b]/25 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-[#087f5b] transition hover:bg-[#087f5b] hover:text-white"
          >
            Contact Seller
          </Link>
        </div>
        <Link
          href={`/properties/${property.slug}`}
          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#171815] hover:text-[#087f5b]"
        >
          View Details <ArrowRight size={13} />
        </Link>
      </div>
    </article>
  );
}
