"use client";

import { ExternalLink, MapPin, Navigation } from "lucide-react";

type GoogleMapEmbedProps = {
  title: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  heightClass?: string;
};

const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

export function GoogleMapEmbed({
  title,
  address,
  latitude,
  longitude,
  heightClass = "h-80",
}: GoogleMapEmbedProps) {
  const hasCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const queryTarget = hasCoords ? `${latitude},${longitude}` : address;
  const encodedTarget = encodeURIComponent(queryTarget);

  const iframeSrc = googleMapsApiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(googleMapsApiKey)}&q=${encodedTarget}&zoom=15`
    : `https://maps.google.com/maps?q=${encodedTarget}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodedTarget}`;
  const openMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodedTarget}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <MapPin size={16} className="text-[#087f5b]" />
          <span className="line-clamp-1">{address}</span>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f5b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#066649]"
          >
            <Navigation size={13} /> Directions for Site Visit
          </a>
          <a
            href={openMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            Open in Google Maps <ExternalLink size={12} />
          </a>
        </div>
      </div>
      <iframe
        title={`Map location for ${title}`}
        src={iframeSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className={`w-full border-0 ${heightClass}`}
      />
    </div>
  );
}
