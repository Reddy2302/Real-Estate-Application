"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Bath,
  BedDouble,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  Eye,
  Heart,
  Layers,
  MapPin,
  PhoneCall,
  Share2,
  ShieldCheck,
  Square,
  UserCheck,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { GoogleMapEmbed } from "@/components/GoogleMapEmbed";
import { Navbar } from "@/components/Navbar";
import { PropertyCard } from "@/components/PropertyCard";
import { apiFetch, getStoredUser } from "@/lib/api";
import {
  formatConstructionStatus,
  formatDate,
  formatFurnishing,
  formatInrPrice,
  formatPricePerSqft,
  formatPropertyPrice,
  resolveMediaUrl,
} from "@/lib/format";
import type { Property } from "@/lib/types";

export function PropertyDetailsClient() {
  const { slug } = useParams<{ slug: string }>();
  const [property, setProperty] = useState<Property | null>(null);
  const [similar, setSimilar] = useState<Property[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [galleryCategory, setGalleryCategory] = useState<string>("ALL");
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [saved, setSaved] = useState(false);
  const [shareToast, setShareToast] = useState("");
  const [loadError, setLoadError] = useState("");

  const [contactMode, setContactMode] = useState<"ENQUIRY" | "CALLBACK" | "VISIT">("ENQUIRY");
  const [sentMessage, setSentMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const storedUser = typeof window !== "undefined" ? getStoredUser() : null;

  useEffect(() => {
    let active = true;
    apiFetch(`/api/properties/${slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) {
          setProperty(d.data);
          setActiveImageIdx(0);
          setLoadError("");
        } else {
          setLoadError(d.error ?? "Property unavailable");
        }
      })
      .catch(() => {
        if (active) setLoadError("Unable to load this property. Please try again.");
      });

    apiFetch(`/api/properties/${slug}/similar`)
      .then(async (r) => {
        if (!r.ok || !active) return;
        const d = await r.json();
        if (active) setSimilar(d.data ?? []);
      })
      .catch(() => undefined);

    if (window.localStorage.getItem("estatezen_token")) {
      apiFetch("/api/favourites")
        .then(async (r) => {
          if (!r.ok || !active) return;
          const d = await r.json();
          if (active) {
            const items: Property[] = d.data ?? [];
            setSaved(items.some((item) => item.slug === slug || item.id === slug));
          }
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [slug]);

  async function toggleFavourite() {
    if (!property) return;
    setFormError("");
    try {
      const response = await apiFetch(saved ? `/api/favourites/${property.id}` : "/api/favourites", {
        method: saved ? "DELETE" : "POST",
        ...(saved
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId: property.id }) }),
      });
      if (response.status === 401) {
        setFormError("Please sign in to save properties to your favourites.");
        return;
      }
      if (response.ok) setSaved((prev) => !prev);
    } catch {
      setFormError("Unable to update saved status.");
    }
  }

  async function handleShare() {
    if (!property) return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: property.title, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast("Property link copied to clipboard");
      window.setTimeout(() => setShareToast(""), 2800);
    } catch {
      setShareToast(shareUrl);
    }
  }

  async function submitEnquiryOrCallback(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!property) return;
    setFormError("");
    setSentMessage("");
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    const isCallback = contactMode === "CALLBACK";
    try {
      const r = await apiFetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryType: isCallback ? "CALLBACK" : "PROPERTY",
          propertyId: property.id,
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          preferredContactMethod: isCallback ? "PHONE" : form.get("preferredContactMethod") || "PHONE",
          preferredContactTime: form.get("preferredContactTime") || undefined,
          message:
            form.get("message") ||
            (isCallback
              ? `Callback requested for ${property.title}.`
              : `I am interested in ${property.title}. Please share complete details.`),
        }),
      });
      const d = await r.json();
      if (r.ok) {
        setSentMessage(
          isCallback
            ? "Callback request registered. The seller/advisor will call you in your preferred window."
            : "Your enquiry has been sent to the seller successfully.",
        );
      } else {
        setFormError(d.error ?? "Unable to send your request.");
      }
    } catch {
      setFormError("Unable to reach the service. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestVisit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!property) return;
    setFormError("");
    setSentMessage("");
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    const date = String(form.get("date") ?? "");
    try {
      const r = await apiFetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          date: new Date(`${date}T00:00:00.000Z`).toISOString(),
          timeSlot: form.get("timeSlot"),
          notes: form.get("notes") || undefined,
        }),
      });
      const d = await r.json();
      if (r.ok) {
        setSentMessage("Site visit scheduled for confirmation. Track status in your dashboard.");
      } else {
        setFormError(
          r.status === 401
            ? "Please sign in before scheduling a site visit."
            : d.error ?? "Unable to schedule this visit.",
        );
      }
    } catch {
      setFormError("Unable to reach the service. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
        <Navbar />
        <main className="grid flex-1 place-items-center p-10 text-center">
          <div>
            <p className="text-base font-semibold text-slate-700">{loadError || "Loading property details..."}</p>
            {loadError && (
              <Link
                href="/search"
                className="mt-4 inline-block rounded-lg bg-[#087f5b] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
              >
                Browse Properties
              </Link>
            )}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const priceDisplay = formatPropertyPrice(property);
  const primaryArea = property.builtUpArea ?? property.carpetArea ?? property.plotArea;
  const perSqft =
    property.transactionType === "SALE"
      ? formatPricePerSqft(property.price, primaryArea)
      : null;

  const rawGalleryItems = property.imageItems?.length
    ? property.imageItems
    : property.images.map((url, idx) => ({ id: `${idx}`, url, caption: null, category: "MAIN", isCover: idx === 0, sortOrder: idx }));
  const availableCategories = Array.from(new Set(rawGalleryItems.map((i) => i.category || "MAIN")));
  const filteredGallery =
    galleryCategory === "ALL"
      ? rawGalleryItems
      : rawGalleryItems.filter((i) => (i.category || "MAIN") === galleryCategory);
  const safeImageIdx = activeImageIdx < filteredGallery.length ? activeImageIdx : 0;
  const activeImage = resolveMediaUrl(filteredGallery[safeImageIdx]?.url ?? property.images[0]);

  const listingJsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    description: property.description,
    image: property.images.map(resolveMediaUrl),
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: property.transactionType === "RENT" ? (property.monthlyRent ?? property.price) : property.price,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: property.address,
      addressLocality: property.locality,
      addressRegion: property.state || property.city,
      postalCode: property.pinCode,
      addressCountry: "IN",
    },
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(listingJsonLd) }} />

      <main className="mx-auto w-[min(1260px,calc(100%-36px))] flex-1 py-8">
        {/* Breadcrumb & Quick Actions */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-slate-900">
              Home
            </Link>
            <span>/</span>
            <Link href={`/search?city=${encodeURIComponent(property.city)}`} className="hover:text-slate-900">
              {property.city}
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800 line-clamp-1">{property.title}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {shareToast && (
              <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">{shareToast}</span>
            )}
            <button
              type="button"
              onClick={() => void toggleFavourite()}
              aria-pressed={saved}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border bg-white px-3.5 text-xs font-bold transition ${
                saved ? "border-rose-200 text-rose-600" : "border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <Heart size={15} fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-slate-300"
            >
              <Share2 size={15} /> Share
            </button>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* LEFT MAIN SECTION */}
          <div className="space-y-7">
            {/* Demo Data Banner (until verified by Admin) */}
            {property.isDemoData && !property.verified && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                <strong className="font-bold uppercase tracking-wider">Sample Demo Listing:</strong> This property is fictional demo data for testing and development until verified by an administrator.
              </div>
            )}

            {/* Responsive Image Gallery */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {availableCategories.length > 1 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {["ALL", ...availableCategories].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setGalleryCategory(cat);
                        setActiveImageIdx(0);
                      }}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                        galleryCategory === cat
                          ? "bg-[#171815] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              )}
              <div className="relative h-[430px] overflow-hidden rounded-xl bg-slate-100">
                {activeImage ? (
                  <img
                    src={activeImage}
                    alt={filteredGallery[safeImageIdx]?.caption || property.title}
                    onClick={() => setLightboxOpen(true)}
                    className="h-full w-full cursor-zoom-in object-cover"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-slate-400">No property image available</div>
                )}

                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  {property.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#087f5b] shadow-sm">
                      <ShieldCheck size={14} /> Verified Listing
                    </span>
                  )}
                  {property.isDemoData && !property.verified && (
                    <span className="rounded-full bg-amber-100/95 px-3 py-1 text-xs font-bold text-amber-900 shadow-sm">
                      Demo Data
                    </span>
                  )}
                  {property.reraNumber && (
                    <span className="rounded-full bg-[#171815]/90 px-3 py-1 text-xs font-bold text-[#d6c79d]">
                      RERA Registered
                    </span>
                  )}
                  {property.constructionStatus && (
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-800">
                      {formatConstructionStatus(property.constructionStatus)}
                    </span>
                  )}
                </div>

                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1 text-xs text-white">
                  <Eye size={13} /> {property.viewCount} views
                </span>
              </div>

              {filteredGallery.length > 1 && (
                <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                  {filteredGallery.map((img, idx) => (
                    <button
                      key={`${img.id}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        idx === safeImageIdx ? "border-[#087f5b]" : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={resolveMediaUrl(img.url)}
                        alt={img.caption || `${property.title} image ${idx + 1}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Title, Price & Key Specifications */}
            <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <span>{property.category}</span>
                    <span>·</span>
                    <span>For {property.transactionType === "SALE" ? "Sale" : property.transactionType}</span>
                    {property.negotiable && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[#087f5b]">Negotiable</span>
                    )}
                  </div>
                  <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{property.title}</h1>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin size={16} className="shrink-0 text-[#087f5b]" />
                    <span>
                      {property.address}, {property.locality}, {property.city}
                      {property.state ? `, ${property.state}` : ""} — {property.pinCode}
                    </span>
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-serif text-3xl font-bold text-[#087f5b]">{priceDisplay}</p>
                  {perSqft && <p className="mt-0.5 text-xs font-semibold text-slate-500">{perSqft}</p>}
                  {property.securityDeposit ? (
                    <p className="mt-0.5 text-xs text-slate-500">
                      Security deposit: {formatInrPrice(property.securityDeposit)}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Primary Highlight Strip */}
              <div className="mt-6 grid grid-cols-2 gap-3 border-y border-slate-100 py-5 sm:grid-cols-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-700">
                    <BedDouble size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-bold">{property.bhk ? `${property.bhk} BHK` : property.category}</p>
                    <p className="text-xs text-slate-500">Configuration</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-700">
                    <Bath size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-bold">
                      {property.bathrooms ?? "—"} Baths
                      {property.balconies ? ` · ${property.balconies} Balc.` : ""}
                    </p>
                    <p className="text-xs text-slate-500">Baths &amp; Balconies</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-700">
                    <Square size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-bold">
                      {property.builtUpArea
                        ? `${property.builtUpArea.toLocaleString("en-IN")} sq.ft`
                        : property.carpetArea
                          ? `${property.carpetArea.toLocaleString("en-IN")} sq.ft`
                          : property.plotArea
                            ? `${property.plotArea.toLocaleString("en-IN")} sq.ft`
                            : "—"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {property.plotArea && !property.builtUpArea ? "Plot Area" : "Built-up Area"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-700">
                    <Car size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-bold">{property.parking ? `${property.parking} Covered` : "Available"}</p>
                    <p className="text-xs text-slate-500">Parking</p>
                  </div>
                </div>
              </div>

              {/* Detailed Technical Grid */}
              <div className="mt-6 grid gap-4 sm:grid-cols-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">Built-up Area</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {property.builtUpArea ? `${property.builtUpArea} sq.ft` : property.carpetArea ? `${property.carpetArea} sq.ft` : "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">Floor Information</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {property.floorNumber !== null && property.floorNumber !== undefined
                      ? `Floor ${property.floorNumber}${property.totalFloors ? ` of ${property.totalFloors}` : ""}`
                      : property.totalFloors
                        ? `${property.totalFloors} Total Floors`
                        : "Standard"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">Furnishing Details</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">{formatFurnishing(property.furnishing)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">Construction Status</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {formatConstructionStatus(property.constructionStatus ?? property.possessionStatus)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">Possession Date</span>
                  <p className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                    <Calendar size={13} className="text-slate-400" />
                    {property.possessionDate
                      ? formatDate(property.possessionDate)
                      : property.possessionStatus || "Immediate / Ready"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <span className="text-slate-500">RERA Registration</span>
                  <p className="mt-1 text-sm font-bold text-[#087f5b]">
                    {property.reraNumber || property.project?.reraNumber || "Not Applicable"}
                  </p>
                </div>
                {property.plotArea && (
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-slate-500">Plot Area</span>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {property.plotArea.toLocaleString("en-IN")} sq.ft
                      {property.plotDimensions ? ` (${property.plotDimensions})` : ""}
                    </p>
                  </div>
                )}
                {property.propertyCategory && (
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-slate-500">Property Category</span>
                    <p className="mt-1 text-sm font-bold text-slate-900">{property.propertyCategory}</p>
                  </div>
                )}
                {property.facing && (
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-slate-500">Facing</span>
                    <p className="mt-1 text-sm font-bold text-slate-900">{property.facing}</p>
                  </div>
                )}
                {property.roadAccess && (
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-slate-500">Road Access</span>
                    <p className="mt-1 text-sm font-bold text-slate-900">{property.roadAccess}</p>
                  </div>
                )}
                {property.ownershipType && (
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-slate-500">Ownership Type</span>
                    <p className="mt-1 text-sm font-bold text-slate-900">{property.ownershipType}</p>
                  </div>
                )}
              </div>

              <h2 className="mt-7 text-lg font-bold text-slate-900">About This Property</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{property.description}</p>

              {property.nearbyLandmarks && property.nearbyLandmarks.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-bold text-slate-900">Nearby Landmarks</h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {property.nearbyLandmarks.map((lm) => (
                      <span key={lm} className="rounded-full border bg-slate-50 px-3 py-1 text-xs text-slate-700">
                        {lm}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {property.amenities.length > 0 && (
                <div className="mt-7">
                  <h2 className="text-lg font-bold text-slate-900">Amenities &amp; Lifestyle Features</h2>
                  <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {property.amenities.map((a) => (
                      <span
                        key={a}
                        className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700"
                      >
                        <CheckCircle2 size={14} className="shrink-0 text-[#087f5b]" />
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Developer & Project Cards (when linked) */}
            {(property.developer || property.project) && (
              <section className="grid gap-4 sm:grid-cols-2">
                {property.developer && (
                  <div className="rounded-2xl border border-[#e6e0d2] bg-white p-5 shadow-sm">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9d8954]">
                      Developer Information
                    </span>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border bg-[#faf8f3]">
                        {property.developer.logoUrl ? (
                          <img
                            src={resolveMediaUrl(property.developer.logoUrl)}
                            alt={property.developer.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Building2 size={22} />
                        )}
                      </div>
                      <div>
                        <Link
                          href={`/developers/${property.developer.slug}`}
                          className="font-serif text-lg font-bold text-[#171815] hover:underline"
                        >
                          {property.developer.name}
                        </Link>
                        <p className="text-xs text-slate-500">HQ: {property.developer.headquarters}</p>
                      </div>
                    </div>
                    <Link
                      href={`/developers/${property.developer.slug}`}
                      className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-[#087f5b]"
                    >
                      Explore Developer Profile →
                    </Link>
                  </div>
                )}

                {property.project && (
                  <div className="rounded-2xl border border-[#e6e0d2] bg-white p-5 shadow-sm">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9d8954]">
                      Project Information
                    </span>
                    <div className="mt-3">
                      <Link
                        href={`/projects/${property.project.slug}`}
                        className="inline-flex items-center gap-1.5 font-serif text-lg font-bold text-[#171815] hover:underline"
                      >
                        <Layers size={16} className="text-[#8c7742]" />
                        {property.project.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {property.project.category} · {formatConstructionStatus(property.project.constructionStatus)}
                      </p>
                    </div>
                    <Link
                      href={`/projects/${property.project.slug}`}
                      className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-[#087f5b]"
                    >
                      View Project Masterplan →
                    </Link>
                  </div>
                )}
              </section>
            )}

            {/* Google Maps Integration */}
            <section>
              <h2 className="mb-3 text-lg font-bold text-slate-900">Location &amp; Site Visit Directions</h2>
              <GoogleMapEmbed
                title={property.title}
                address={`${property.address}, ${property.locality}, ${property.city}, ${property.state}`}
                latitude={property.latitude}
                longitude={property.longitude}
              />
            </section>

            {/* Similar Properties */}
            {similar.length > 0 && (
              <section className="pt-4">
                <h2 className="mb-4 text-xl font-bold text-slate-900">Similar Properties You May Like</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  {similar.map((item) => (
                    <PropertyCard key={item.id} property={item} />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* RIGHT STICKY SIDEBAR: SELLER INFO, CONTACT OWNER, SCHEDULE VISIT, REQUEST CALLBACK */}
          <aside className="h-fit space-y-5 lg:sticky lg:top-24">
            {/* Seller Card */}
            {property.seller && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Listed By {property.seller.role.replace("_", " ")}
                </span>
                <div className="mt-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{property.seller.agencyName || property.seller.name}</p>
                    {property.seller.agencyName && (
                      <p className="text-xs text-slate-500">Advisor: {property.seller.name}</p>
                    )}
                    {property.seller.reraId && (
                      <p className="mt-1 text-[11px] font-semibold text-[#087f5b]">
                        Agent RERA: {property.seller.reraId}
                      </p>
                    )}
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-[#087f5b]">
                    <UserCheck size={18} />
                  </span>
                </div>
              </div>
            )}

            {/* Unified Action Panel */}
            <div id="enquiry" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setContactMode("ENQUIRY");
                    setFormError("");
                    setSentMessage("");
                  }}
                  className={`rounded-lg py-2 transition ${
                    contactMode === "ENQUIRY" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Contact Owner
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContactMode("VISIT");
                    setFormError("");
                    setSentMessage("");
                  }}
                  className={`rounded-lg py-2 transition ${
                    contactMode === "VISIT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Site Visit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContactMode("CALLBACK");
                    setFormError("");
                    setSentMessage("");
                  }}
                  className={`rounded-lg py-2 transition ${
                    contactMode === "CALLBACK" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Callback
                </button>
              </div>

              {sentMessage && (
                <div role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-[#087f5b]">
                  {sentMessage}
                </div>
              )}

              {formError && (
                <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                  {formError}
                  {formError.includes("sign in") && (
                    <>
                      {" "}
                      <Link href="/login" className="font-bold underline">
                        Login
                      </Link>
                    </>
                  )}
                </p>
              )}

              {contactMode === "VISIT" ? (
                <form onSubmit={requestVisit} className="mt-4 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Schedule a Private Site Visit</h2>
                  <label className="block text-xs font-bold text-slate-700">
                    Preferred Date
                    <input
                      name="date"
                      type="date"
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#087f5b]"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Preferred Time Slot
                    <select
                      name="timeSlot"
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#087f5b]"
                    >
                      <option value="">Select a slot</option>
                      <option value="10:00-11:00">10:00 AM – 11:00 AM</option>
                      <option value="11:00-12:00">11:00 AM – 12:00 PM</option>
                      <option value="12:00-13:00">12:00 PM – 01:00 PM</option>
                      <option value="14:00-15:00">02:00 PM – 03:00 PM</option>
                      <option value="15:00-16:00">03:00 PM – 04:00 PM</option>
                      <option value="16:00-17:00">04:00 PM – 05:00 PM</option>
                    </select>
                  </label>
                  <textarea
                    name="notes"
                    placeholder="Notes or accompanying family details (optional)"
                    maxLength={1000}
                    className="min-h-20 w-full rounded-lg border p-3 text-sm outline-none focus:border-[#087f5b]"
                  />
                  <button
                    disabled={submitting}
                    className="h-11 w-full rounded-xl bg-[#087f5b] text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60"
                  >
                    {submitting ? "Booking..." : "Confirm Site Visit Request"}
                  </button>
                </form>
              ) : (
                <form onSubmit={submitEnquiryOrCallback} className="mt-4 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">
                    {contactMode === "CALLBACK" ? "Request an Instant Callback" : "Contact Property Owner / Advisor"}
                  </h2>
                  <input
                    name="name"
                    required
                    defaultValue={storedUser?.name ?? ""}
                    placeholder="Your name"
                    autoComplete="name"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#087f5b]"
                  />
                  <input
                    name="email"
                    type="email"
                    required
                    defaultValue={storedUser?.email ?? ""}
                    placeholder="Email address"
                    autoComplete="email"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#087f5b]"
                  />
                  <input
                    name="phone"
                    type="tel"
                    required
                    defaultValue={storedUser?.phone ?? ""}
                    placeholder="Phone number"
                    autoComplete="tel"
                    className="h-11 w-full rounded-lg border px-3.5 text-sm outline-none focus:border-[#087f5b]"
                  />
                  {contactMode === "CALLBACK" ? (
                    <label className="block text-xs font-bold text-slate-700">
                      Preferred Call Window
                      <select
                        name="preferredContactTime"
                        defaultValue="Morning (10 AM - 1 PM)"
                        className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#087f5b]"
                      >
                        <option>Immediate / As soon as possible</option>
                        <option>Morning (10 AM - 1 PM)</option>
                        <option>Afternoon (1 PM - 5 PM)</option>
                        <option>Evening (5 PM - 8 PM)</option>
                      </select>
                    </label>
                  ) : (
                    <textarea
                      name="message"
                      defaultValue="I am interested in this property. Please contact me with complete details."
                      required
                      className="min-h-24 w-full rounded-lg border p-3.5 text-sm outline-none focus:border-[#087f5b]"
                    />
                  )}
                  <button
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#087f5b] text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60"
                  >
                    {contactMode === "CALLBACK" && <PhoneCall size={14} />}
                    {submitting
                      ? "Sending..."
                      : contactMode === "CALLBACK"
                        ? "Request Callback"
                        : "Send Enquiry to Seller"}
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      </main>

      {lightboxOpen && activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-6"
        >
          <img src={activeImage} alt={property.title} className="max-h-[88vh] max-w-full rounded-xl" />
        </div>
      )}

      <Footer />
    </div>
  );
}
