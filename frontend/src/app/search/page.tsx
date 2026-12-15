"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Building2,
  LayoutGrid,
  Map as MapIcon,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { GoogleMapEmbed } from "@/components/GoogleMapEmbed";
import { Navbar } from "@/components/Navbar";
import { PropertyCard } from "@/components/PropertyCard";
import { apiFetch } from "@/lib/api";
import { formatPropertyPrice } from "@/lib/format";
import type { Property } from "@/lib/types";

type CatalogData = {
  cities: Array<{ id: string; name: string; state: string }>;
  amenities: Array<{ id: string; name: string }>;
  developers: Array<{ id: string; name: string; slug: string }>;
};

function SearchResults() {
  const router = useRouter();
  const params = useSearchParams();
  const searchParamsString = params.toString();

  const [items, setItems] = useState<Property[]>([]);
  const [catalog, setCatalog] = useState<CatalogData>({ cities: [], amenities: [], developers: [] });
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [viewMode, setViewMode] = useState<"GRID" | "MAP">("GRID");
  const [selectedMapProperty, setSelectedMapProperty] = useState<Property | null>(null);

  const [pageState, setPageState] = useState({ searchParams: "", page: 1 });
  const page = pageState.searchParams === searchParamsString ? pageState.page : 1;
  const setPage = (nextPage: number | ((currentPage: number) => number)) =>
    setPageState({
      searchParams: searchParamsString,
      page: typeof nextPage === "function" ? nextPage(page) : nextPage,
    });

  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [comparedItems, setComparedItems] = useState<Property[]>([]);
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);

  // Controlled filter form state initialized from URL params
  const [q, setQ] = useState(params.get("q") ?? "");
  const [city, setCity] = useState(params.get("city") ?? "");
  const [stateName, setStateName] = useState(params.get("state") ?? "");
  const [locality, setLocality] = useState(params.get("locality") ?? "");
  const [landmark, setLandmark] = useState(params.get("landmark") ?? "");
  const [transactionType, setTransactionType] = useState(params.get("transactionType") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [bhk, setBhk] = useState(params.get("bhk") ?? "");
  const [bathrooms, setBathrooms] = useState(params.get("bathrooms") ?? "");
  const [minPrice, setMinPrice] = useState(params.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");
  const [minArea, setMinArea] = useState(params.get("minArea") ?? "");
  const [maxArea, setMaxArea] = useState(params.get("maxArea") ?? "");
  const [furnishing, setFurnishing] = useState(params.get("furnishing") ?? "");
  const [constructionStatus, setConstructionStatus] = useState(params.get("constructionStatus") ?? "");
  const [newProjects, setNewProjects] = useState(params.get("newProjects") === "true");
  const [developer, setDeveloper] = useState(params.get("developer") ?? "");
  const [reraNumber, setReraNumber] = useState(params.get("reraNumber") ?? "");
  const [availability, setAvailability] = useState(params.get("availability") ?? "PUBLISHED");
  const [sort, setSort] = useState(params.get("sort") ?? "newest");
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(() => {
    const raw = params.get("amenities") ?? params.get("amenity") ?? "";
    return raw
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);
  });

  // Sync local inputs when URL searchParams change via navigation links
  const [prevSearchParams, setPrevSearchParams] = useState(searchParamsString);
  if (prevSearchParams !== searchParamsString) {
    setPrevSearchParams(searchParamsString);
    setQ(params.get("q") ?? "");
    setCity(params.get("city") ?? "");
    setStateName(params.get("state") ?? "");
    setLocality(params.get("locality") ?? "");
    setLandmark(params.get("landmark") ?? "");
    setTransactionType(params.get("transactionType") ?? "");
    setCategory(params.get("category") ?? "");
    setBhk(params.get("bhk") ?? "");
    setBathrooms(params.get("bathrooms") ?? "");
    setMinPrice(params.get("minPrice") ?? "");
    setMaxPrice(params.get("maxPrice") ?? "");
    setMinArea(params.get("minArea") ?? "");
    setMaxArea(params.get("maxArea") ?? "");
    setFurnishing(params.get("furnishing") ?? "");
    setConstructionStatus(
      params.get("constructionStatus") ??
        (params.get("readyToMove") === "true"
          ? "READY_TO_MOVE"
          : params.get("underConstruction") === "true"
            ? "UNDER_CONSTRUCTION"
            : ""),
    );
    setNewProjects(params.get("newProjects") === "true");
    setDeveloper(params.get("developer") ?? "");
    setReraNumber(params.get("reraNumber") ?? "");
    setAvailability(params.get("availability") ?? "PUBLISHED");
    setSort(params.get("sort") ?? "newest");
    const rawAm = params.get("amenities") ?? params.get("amenity") ?? "";
    setSelectedAmenities(
      rawAm
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
    );
  }

  const requestKey = `${searchParamsString}:${page}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    apiFetch("/api/locations")
      .then(async (r) => {
        if (!r.ok || !active) return;
        const d = await r.json();
        if (active && d.data) setCatalog(d.data);
      })
      .catch(() => undefined);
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

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(searchParamsString);
    query.set("page", String(page));
    apiFetch(`/api/properties/search?${query.toString()}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (!r.ok) {
          setError(d.error ?? "Unable to search properties.");
          setItems([]);
          setTotal(0);
          return;
        }
        setError("");
        const nextItems: Property[] = d.data?.items ?? [];
        setItems(nextItems);
        setSelectedMapProperty(nextItems[0] ?? null);
        setTotal(d.data?.pagination?.total ?? 0);
        setTotalPages(d.data?.pagination?.totalPages ?? 1);
      })
      .catch(() => {
        if (active) {
          setError("Unable to reach the property search service.");
          setItems([]);
        }
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey, searchParamsString, page]);

  useEffect(() => {
    if (!window.localStorage.getItem("estatezen_token")) return;
    let active = true;
    apiFetch("/api/favourites")
      .then(async (r) => {
        if (!r.ok) return;
        const d = await r.json();
        if (active) setSavedIds(new Set((d.data ?? []).map((p: Property) => p.id)));
      })
      .catch(() => undefined);
    apiFetch("/api/comparisons")
      .then(async (r) => {
        if (!r.ok) return;
        const d = await r.json();
        if (active) setComparedItems(d.data ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function buildFilterUrl(overrideSort?: string): string {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (city.trim()) next.set("city", city.trim());
    if (stateName.trim()) next.set("state", stateName.trim());
    if (locality.trim()) next.set("locality", locality.trim());
    if (landmark.trim()) next.set("landmark", landmark.trim());
    if (transactionType) next.set("transactionType", transactionType);
    if (category) next.set("category", category);
    if (bhk) next.set("bhk", bhk);
    if (bathrooms) next.set("bathrooms", bathrooms);
    if (minPrice) next.set("minPrice", minPrice);
    if (maxPrice) next.set("maxPrice", maxPrice);
    if (minArea) next.set("minArea", minArea);
    if (maxArea) next.set("maxArea", maxArea);
    if (furnishing) next.set("furnishing", furnishing);
    if (constructionStatus) next.set("constructionStatus", constructionStatus);
    if (newProjects) next.set("newProjects", "true");
    if (developer) next.set("developer", developer);
    if (reraNumber.trim()) next.set("reraNumber", reraNumber.trim());
    if (availability && availability !== "PUBLISHED") next.set("availability", availability);
    if (selectedAmenities.length > 0) next.set("amenities", selectedAmenities.join(","));
    const nextSort = overrideSort ?? sort;
    if (nextSort && nextSort !== "newest") next.set("sort", nextSort);
    return `/search${next.toString() ? `?${next.toString()}` : ""}`;
  }

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    router.push(buildFilterUrl());
  }

  function toggleAmenitySelection(name: string) {
    setSelectedAmenities((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  }

  async function saveCurrentSearch() {
    setError("");
    setNotice("");
    if (!window.localStorage.getItem("estatezen_token")) {
      setError("Sign in to save searches and receive property alerts.");
      return;
    }
    const queryObj: Record<string, string> = {};
    params.forEach((v, k) => {
      queryObj[k] = v;
    });
    const labelParts = [
      transactionType || "All",
      category || "Properties",
      city ? `in ${city}` : "Across India",
    ];
    try {
      const r = await apiFetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: labelParts.join(" "),
          queryParams: queryObj,
          alertFrequency: "WEEKLY",
        }),
      });
      const d = await r.json();
      if (r.ok) setNotice("Search saved to your dashboard.");
      else setError(d.error ?? "Unable to save search.");
    } catch {
      setError("Unable to reach the service.");
    }
  }

  const toggleFavourite = async (event: React.MouseEvent<HTMLButtonElement>, property: Property) => {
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
      if (response.status === 401) {
        setError("Sign in to save properties.");
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Unable to update saved properties.");
        return;
      }
      setSavedIds((current) => {
        const next = new Set(current);
        if (saved) next.delete(property.id);
        else next.add(property.id);
        return next;
      });
    } catch {
      setError("Unable to reach the service. Please try again.");
    }
  };

  const comparedIds = new Set(comparedItems.map((p) => p.id));

  const toggleCompare = async (property: Property) => {
    const compared = comparedIds.has(property.id);
    try {
      const response = await apiFetch(compared ? `/api/comparisons/${property.id}` : "/api/comparisons", {
        method: compared ? "DELETE" : "POST",
        ...(compared
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId: property.id }) }),
      });
      if (response.status === 401) {
        setError("Sign in to compare properties.");
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Unable to update comparisons.");
        return;
      }
      setComparedItems((prev) =>
        compared ? prev.filter((item) => item.id !== property.id) : [property, ...prev].slice(0, 5),
      );
    } catch {
      setError("Unable to reach the service. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
      <Navbar />

      <div className="mx-auto w-[min(1320px,calc(100%-36px))] flex-1 py-8">
        <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
          {/* ADVANCED FILTER SIDEBAR */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b pb-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <SlidersHorizontal size={17} className="text-[#087f5b]" />
                <span>Advanced Filters</span>
              </div>
              <Link
                href="/search"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                <RotateCcw size={12} /> Reset
              </Link>
            </div>

            <form onSubmit={applyFilters} className="mt-4 space-y-4 text-xs">
              {/* Keyword */}
              <label className="block font-bold text-slate-700">
                Keyword / Project / Title
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="e.g. Penthouse, Cyber City..."
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                />
              </label>

              {/* Location Group */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  City
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    list="search-city-suggestions"
                    placeholder="Bengaluru..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                  {suggestions.length > 0 && (
                    <datalist id="search-city-suggestions">
                      {suggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  )}
                </label>
                <label className="block font-bold text-slate-700">
                  State
                  <input
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="Karnataka..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Locality / Area
                  <input
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Indiranagar..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
                <label className="block font-bold text-slate-700">
                  Nearby Landmark
                  <input
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Metro, Airport..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
              </div>

              {/* Transaction & Property Type */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Transaction
                  <select
                    value={transactionType}
                    onChange={(e) => setTransactionType(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">All</option>
                    <option value="SALE">Buy</option>
                    <option value="RENT">Rent</option>
                    <option value="LEASE">Lease</option>
                    <option value="COMMERCIAL">Commercial</option>
                  </select>
                </label>
                <label className="block font-bold text-slate-700">
                  Property Type
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">All Types</option>
                    <option value="Apartment">Apartments</option>
                    <option value="Independent House">Independent Houses</option>
                    <option value="Villa">Villas</option>
                    <option value="Plot">Residential Plots</option>
                    <option value="Commercial">Commercial Properties</option>
                    <option value="Office Space">Office Spaces</option>
                    <option value="Shop">Shops</option>
                    <option value="PG">PG &amp; Co-living</option>
                  </select>
                </label>
              </div>

              {/* Budget */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Min Budget (₹)
                  <input
                    type="number"
                    min="0"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="0"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
                <label className="block font-bold text-slate-700">
                  Max Budget (₹)
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Any"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
              </div>

              {/* Bedrooms & Bathrooms */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Bedrooms (BHK)
                  <select
                    value={bhk}
                    onChange={(e) => setBhk(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">Any BHK</option>
                    <option value="1">1 BHK</option>
                    <option value="2">2 BHK</option>
                    <option value="3">3 BHK</option>
                    <option value="4+">4+ BHK</option>
                  </select>
                </label>
                <label className="block font-bold text-slate-700">
                  Min Bathrooms
                  <select
                    value={bathrooms}
                    onChange={(e) => setBathrooms(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">Any</option>
                    <option value="1">1+</option>
                    <option value="2">2+</option>
                    <option value="3">3+</option>
                    <option value="4">4+</option>
                  </select>
                </label>
              </div>

              {/* Area */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Min Area (sq.ft)
                  <input
                    type="number"
                    min="0"
                    value={minArea}
                    onChange={(e) => setMinArea(e.target.value)}
                    placeholder="Min"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
                <label className="block font-bold text-slate-700">
                  Max Area (sq.ft)
                  <input
                    type="number"
                    min="0"
                    value={maxArea}
                    onChange={(e) => setMaxArea(e.target.value)}
                    placeholder="Max"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
              </div>

              {/* Furnishing & Construction Status */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  Furnishing
                  <select
                    value={furnishing}
                    onChange={(e) => setFurnishing(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">Any</option>
                    <option value="UNFURNISHED">Unfurnished</option>
                    <option value="SEMIFURNISHED">Semi-Furnished</option>
                    <option value="FURNISHED">Furnished</option>
                  </select>
                </label>
                <label className="block font-bold text-slate-700">
                  Construction
                  <select
                    value={constructionStatus}
                    onChange={(e) => setConstructionStatus(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="">All Statuses</option>
                    <option value="READY_TO_MOVE">Ready to Move</option>
                    <option value="UNDER_CONSTRUCTION">Under Construction</option>
                    <option value="NEW_LAUNCH">New Launch</option>
                    <option value="AVAILABLE_FOR_PURCHASE">Available for Purchase</option>
                  </select>
                </label>
              </div>

              {/* Developer & RERA */}
              <label className="block font-bold text-slate-700">
                Developer
                <select
                  value={developer}
                  onChange={(e) => setDeveloper(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                >
                  <option value="">All Developers</option>
                  {catalog.developers.map((dev) => (
                    <option key={dev.id} value={dev.slug}>
                      {dev.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-bold text-slate-700">
                  RERA Number
                  <input
                    value={reraNumber}
                    onChange={(e) => setReraNumber(e.target.value)}
                    placeholder="RERA ID..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#087f5b]"
                  />
                </label>
                <label className="block font-bold text-slate-700">
                  Availability
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal outline-none focus:border-[#087f5b]"
                  >
                    <option value="PUBLISHED">Available Now</option>
                    <option value="ALL">All (Incl. Sold/Rented)</option>
                    <option value="SOLD">Sold</option>
                    <option value="RENTED">Rented</option>
                  </select>
                </label>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={newProjects}
                  onChange={(e) => setNewProjects(e.target.checked)}
                />
                <span>New Projects &amp; Builder Units Only</span>
              </label>

              {/* Amenities Checkboxes */}
              {catalog.amenities.length > 0 && (
                <div>
                  <span className="block font-bold text-slate-700">Amenities</span>
                  <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5">
                    {catalog.amenities.map((am) => (
                      <label key={am.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={selectedAmenities.includes(am.name)}
                          onChange={() => toggleAmenitySelection(am.name)}
                        />
                        <span>{am.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="h-11 w-full rounded-xl bg-[#087f5b] text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#066649]"
              >
                Apply Filters
              </button>
            </form>
          </aside>

          {/* SEARCH RESULTS MAIN PANEL */}
          <section>
            {/* Top Toolbar: Count, Sort, Save Search, Grid/Map View */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {loading ? "Searching verified properties..." : `${total} Properties Found`}
                </h1>
                {city && <p className="text-xs text-slate-500">Location filter: {city}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Sort properties"
                  value={sort}
                  onChange={(e) => {
                    const nextSort = e.target.value;
                    setSort(nextSort);
                    setPage(1);
                    router.push(buildFilterUrl(nextSort));
                  }}
                  className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#087f5b]"
                >
                  <option value="newest">Sort: Newest Listings</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="updated">Recently Updated</option>
                  <option value="most_viewed">Most Viewed</option>
                </select>

                <button
                  type="button"
                  onClick={() => void saveCurrentSearch()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:border-[#087f5b] hover:text-[#087f5b]"
                >
                  <BookmarkPlus size={15} /> Save Search
                </button>

                <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("GRID")}
                    className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-bold ${
                      viewMode === "GRID" ? "bg-[#171815] text-white" : "text-slate-600"
                    }`}
                  >
                    <LayoutGrid size={14} /> Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("MAP")}
                    className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-bold ${
                      viewMode === "MAP" ? "bg-[#171815] text-white" : "text-slate-600"
                    }`}
                  >
                    <MapIcon size={14} /> Map
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Explore Pills */}
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {[
                { label: "All Listings", href: "/search", active: !searchParamsString },
                { label: "Buy", href: "/search?transactionType=SALE", active: transactionType === "SALE" && !category },
                { label: "Rent", href: "/search?transactionType=RENT", active: transactionType === "RENT" },
                { label: "Commercial & Lease", href: "/search?transactionType=COMMERCIAL", active: transactionType === "COMMERCIAL" },
                { label: "PG & Co-living", href: "/search?category=PG", active: category === "PG" },
                { label: "Bengaluru", href: "/search?city=Bengaluru", active: city.toLowerCase() === "bengaluru" },
                { label: "Mumbai", href: "/search?city=Mumbai", active: city.toLowerCase() === "mumbai" },
                { label: "Gurugram", href: "/search?city=Gurugram", active: city.toLowerCase() === "gurugram" },
                { label: "Hyderabad", href: "/search?city=Hyderabad", active: city.toLowerCase() === "hyderabad" },
                { label: "Ready to Move", href: "/search?constructionStatus=READY_TO_MOVE", active: constructionStatus === "READY_TO_MOVE" },
              ].map((pill) => (
                <Link
                  key={pill.label}
                  href={pill.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    pill.active
                      ? "bg-[#087f5b] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#087f5b] hover:text-[#087f5b]"
                  }`}
                >
                  {pill.label}
                </Link>
              ))}
            </div>

            {error && (
              <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                {notice}
              </p>
            )}

            {comparedItems.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs">
                <span className="font-bold text-emerald-950">
                  Comparing {comparedItems.length} {comparedItems.length === 1 ? "property" : "properties"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCompareDrawer((prev) => !prev)}
                  className="rounded-lg bg-[#087f5b] px-3 py-1.5 font-bold text-white"
                >
                  {showCompareDrawer ? "Hide Comparison Table" : "View Side-by-Side Comparison"}
                </button>
              </div>
            )}

            {showCompareDrawer && comparedItems.length > 0 && (
              <div className="mb-6 overflow-x-auto rounded-2xl border bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-bold text-slate-900">Property Comparison</h2>
                  <button type="button" onClick={() => setShowCompareDrawer(false)}>
                    <X size={18} />
                  </button>
                </div>
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 text-slate-500">Attribute</th>
                      {comparedItems.map((p) => (
                        <th key={p.id} className="py-2 font-bold text-slate-900">
                          <Link href={`/property/${p.slug}`} className="hover:text-[#087f5b]">
                            {p.title}
                          </Link>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="py-2 font-semibold text-slate-500">Price</td>
                      {comparedItems.map((p) => (
                        <td key={p.id} className="py-2 font-bold text-[#087f5b]">
                          {formatPropertyPrice(p)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-semibold text-slate-500">Location</td>
                      {comparedItems.map((p) => (
                        <td key={p.id} className="py-2">
                          {p.locality}, {p.city}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-semibold text-slate-500">Configuration</td>
                      {comparedItems.map((p) => (
                        <td key={p.id} className="py-2">
                          {p.bhk ? `${p.bhk} BHK` : p.category} · {p.bathrooms ?? "—"} Baths
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-semibold text-slate-500">Area</td>
                      {comparedItems.map((p) => (
                        <td key={p.id} className="py-2">
                          {p.carpetArea ?? p.builtUpArea ?? "—"} sq.ft
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-semibold text-slate-500">RERA</td>
                      {comparedItems.map((p) => (
                        <td key={p.id} className="py-2">
                          {p.reraNumber || "Not specified"}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {loading ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-96 animate-pulse rounded-2xl border bg-white" />
                ))}
              </div>
            ) : viewMode === "MAP" && items.length > 0 ? (
              <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
                <GoogleMapEmbed
                  title={selectedMapProperty?.title ?? "Property Map Search"}
                  address={
                    selectedMapProperty
                      ? `${selectedMapProperty.address}, ${selectedMapProperty.locality}, ${selectedMapProperty.city}`
                      : city || "India"
                  }
                  latitude={selectedMapProperty?.latitude}
                  longitude={selectedMapProperty?.longitude}
                  heightClass="h-[540px]"
                />
                <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
                  {items.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedMapProperty(p)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selectedMapProperty?.id === p.id
                          ? "border-[#087f5b] bg-emerald-50/40 shadow-sm"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <p className="font-bold text-[#087f5b]">{formatPropertyPrice(p)}</p>
                      <p className="mt-1 font-bold text-slate-900 line-clamp-1">{p.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {p.locality}, {p.city}
                      </p>
                      <Link
                        href={`/property/${p.slug}`}
                        className="mt-2 inline-block text-xs font-bold text-[#171815] underline"
                      >
                        Open Property Page →
                      </Link>
                    </button>
                  ))}
                </div>
              </div>
            ) : items.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    saved={savedIds.has(p.id)}
                    compared={comparedIds.has(p.id)}
                    onToggleSave={(e, prop) => void toggleFavourite(e, prop)}
                    onToggleCompare={(prop) => void toggleCompare(prop)}
                  />
                ))}
              </div>
            ) : (
              !error && (
                <div className="rounded-2xl border bg-white p-12 text-center">
                  <Building2 size={36} className="mx-auto text-slate-400" />
                  <h2 className="mt-3 text-xl font-bold text-slate-900">No matching properties found</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Try broadening your price range, clearing amenities, or exploring verified developers.
                  </p>
                  <div className="mt-5 flex justify-center gap-3">
                    <Link
                      href="/search"
                      className="rounded-lg bg-[#087f5b] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                    >
                      Clear All Filters
                    </Link>
                    <Link
                      href="/developers"
                      className="rounded-lg border px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700"
                    >
                      Explore Developers
                    </Link>
                  </div>
                </div>
              )
            )}

            {!loading && totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  className="rounded-lg border bg-white px-4 py-2 text-xs font-bold disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-semibold text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  className="rounded-lg border bg-white px-4 py-2 text-xs font-bold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f6f7f9]">Loading search...</main>}>
      <SearchResults />
    </Suspense>
  );
}
