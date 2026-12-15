"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch, getStoredUser, uploadImageFile } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/format";
import type { Developer, Project, Property } from "@/lib/types";

function PostPropertyForm() {
  const searchParams = useSearchParams();
  const editSlug = searchParams.get("edit");

  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [availableAmenities, setAvailableAmenities] = useState<string[]>([]);
  const [existingProperty, setExistingProperty] = useState<Property | null>(null);

  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [selectedDeveloperId, setSelectedDeveloperId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");

  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/api/developers?limit=50").then((r) => (r.ok ? r.json() : null)),
      apiFetch("/api/projects?limit=50").then((r) => (r.ok ? r.json() : null)),
      apiFetch("/api/locations").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([devJson, projJson, locJson]) => {
        if (!active) return;
        setDevelopers(devJson?.data?.items ?? []);
        setProjects(projJson?.data?.items ?? []);
        setAvailableAmenities((locJson?.data?.amenities ?? []).map((a: { name: string }) => a.name));
      })
      .catch(() => undefined);

    if (editSlug) {
      apiFetch(`/api/properties/${editSlug}`)
        .then(async (r) => {
          if (!r.ok || !active) return;
          const d = await r.json();
          const prop: Property = d.data;
          if (!prop || !active) return;
          setExistingProperty(prop);
          setImages(prop.images ?? []);
          setSelectedAmenities(prop.amenities ?? []);
          setSelectedDeveloperId(prop.developerId ?? "");
          setSelectedProjectId(prop.projectId ?? "");
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [editSlug]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setError("");
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadImageFile(file);
        uploadedUrls.push(url);
      }
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 20));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addImageUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("https://") && !trimmed.startsWith("/uploads/")) {
      setError("Image URLs must use HTTPS.");
      return;
    }
    setError("");
    setImages((prev) => [...prev, trimmed].slice(0, 20));
    setImageUrlInput("");
  }

  function toggleAmenity(name: string) {
    setSelectedAmenities((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const user = getStoredUser();
    if (!user) {
      setError("Please login as an owner, agent, developer, or admin before posting.");
      setLoading(false);
      return;
    }
    const f = new FormData(e.currentTarget);
    const transactionType = String(f.get("transactionType"));
    const price = Number(f.get("price"));
    const numOrUndef = (key: string) => {
      const val = String(f.get(key) ?? "").trim();
      return val ? Number(val) : undefined;
    };
    const landmarksRaw = String(f.get("nearbyLandmarks") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const possessionDateRaw = String(f.get("possessionDate") ?? "").trim();

    const body = {
      title: String(f.get("title")),
      category: String(f.get("category")),
      transactionType,
      price,
      monthlyRent: transactionType === "RENT" ? price : undefined,
      securityDeposit: numOrUndef("securityDeposit"),
      address: String(f.get("address")),
      state: String(f.get("state")),
      city: String(f.get("city")),
      locality: String(f.get("locality")),
      pinCode: String(f.get("pinCode")),
      nearbyLandmarks: landmarksRaw,
      bhk: numOrUndef("bhk"),
      bathrooms: numOrUndef("bathrooms"),
      balconies: numOrUndef("balconies"),
      carpetArea: numOrUndef("carpetArea"),
      builtUpArea: numOrUndef("builtUpArea"),
      plotArea: numOrUndef("plotArea"),
      plotDimensions: String(f.get("plotDimensions") ?? "").trim() || undefined,
      propertyCategory: String(f.get("propertyCategory") ?? "").trim() || undefined,
      furnishing: String(f.get("furnishing") || "UNFURNISHED"),
      floorNumber: numOrUndef("floorNumber"),
      totalFloors: numOrUndef("totalFloors"),
      parking: Number(f.get("parking") || 0),
      facing: String(f.get("facing") ?? "").trim() || undefined,
      roadAccess: String(f.get("roadAccess") ?? "").trim() || undefined,
      ownershipType: String(f.get("ownershipType") ?? "").trim() || undefined,
      constructionStatus: String(f.get("constructionStatus") || "") || undefined,
      possessionDate: possessionDateRaw ? new Date(`${possessionDateRaw}T00:00:00.000Z`).toISOString() : undefined,
      reraNumber: String(f.get("reraNumber") ?? "").trim() || undefined,
      isNewProject: Boolean(selectedProjectId),
      developerId: selectedDeveloperId || undefined,
      projectId: selectedProjectId || undefined,
      negotiable: f.get("negotiable") === "on",
      amenities: selectedAmenities,
      images,
      description: String(f.get("description")),
    };

    try {
      const response = await apiFetch(
        existingProperty ? `/api/properties/${existingProperty.id}` : "/api/properties",
        {
          method: existingProperty ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json();
      if (response.ok) {
        setSuccess(true);
      } else {
        setError(
          response.status === 401
            ? "Your session expired. Please sign in again."
            : result.error ?? "Unable to submit property.",
        );
      }
    } catch {
      setError("Unable to reach the service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7fa] flex flex-col">
      <Navbar />
      <main className="mx-auto w-[min(960px,calc(100%-32px))] flex-1 py-10">
        <form onSubmit={submit} key={existingProperty?.id ?? "new"} className="rounded-2xl bg-white p-8 card-shadow">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#087f5b]">
            {existingProperty ? "Edit Listing" : "Sell, Rent or Lease"}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
            {existingProperty ? `Update: ${existingProperty.title}` : "Post a Verified Property"}
          </h1>

          {success && (
            <div role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-[#087f5b]">
              {existingProperty
                ? "Property updated and queued for review."
                : "Property submitted successfully. Administrators will review and publish it shortly."}
              <div className="mt-2 flex gap-4 text-xs">
                <Link href="/dashboard" className="underline">
                  View in Dashboard
                </Link>
                <Link href="/search" className="underline">
                  Browse Listings
                </Link>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}{" "}
              {error.toLowerCase().includes("login") || error.toLowerCase().includes("sign in") ? (
                <Link href="/login" className="font-bold underline">
                  Login
                </Link>
              ) : null}
            </p>
          )}

          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <label className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Property Title *
              <input
                name="title"
                required
                minLength={5}
                defaultValue={existingProperty?.title ?? ""}
                placeholder="e.g. 4 BHK Sky Residence with Private Terrace"
                className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Property Type *
              <select
                name="category"
                defaultValue={existingProperty?.category ?? "Apartment"}
                className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal"
              >
                <option value="Apartment">Apartments</option>
                <option value="Luxury Apartment">Luxury Apartment</option>
                <option value="Independent House">Independent Houses</option>
                <option value="Independent Villa">Independent Villa</option>
                <option value="Villa">Villas</option>
                <option value="Residential Plot">Residential Plot</option>
                <option value="Plot">Plots</option>
                <option value="Commercial">Commercial Properties</option>
                <option value="Office Space">Office Spaces</option>
                <option value="Shop">Shops</option>
                <option value="PG">PG &amp; Co-living</option>
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Transaction Type *
              <select
                name="transactionType"
                defaultValue={existingProperty?.transactionType ?? "SALE"}
                className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal"
              >
                <option value="SALE">Buy / Sale</option>
                <option value="RENT">Rent</option>
                <option value="LEASE">Lease</option>
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Price / Monthly Rent (INR) *
              <input
                name="price"
                type="number"
                min="1"
                step="1"
                required
                defaultValue={existingProperty?.price ?? ""}
                className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Security Deposit (optional, INR)
              <input
                name="securityDeposit"
                type="number"
                min="0"
                defaultValue={existingProperty?.securityDeposit ?? ""}
                className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Developer (if builder project)
              <select
                value={selectedDeveloperId}
                onChange={(e) => setSelectedDeveloperId(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal"
              >
                <option value="">Independent / Resale</option>
                {developers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Project (optional)
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal"
              >
                <option value="">Standalone Property</option>
                {projects
                  .filter((p) => !selectedDeveloperId || p.developerId === selectedDeveloperId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.city})
                    </option>
                  ))}
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              City *
              <input name="city" required defaultValue={existingProperty?.city ?? ""} className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              State *
              <input name="state" required defaultValue={existingProperty?.state ?? ""} className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Locality / Area *
              <input name="locality" required defaultValue={existingProperty?.locality ?? ""} className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              PIN Code *
              <input name="pinCode" required defaultValue={existingProperty?.pinCode ?? ""} className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>

            <label className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Full Address *
              <input name="address" required defaultValue={existingProperty?.address ?? ""} className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>

            <label className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Nearby Landmarks (comma-separated)
              <input
                name="nearbyLandmarks"
                defaultValue={existingProperty?.nearbyLandmarks?.join(", ") ?? ""}
                placeholder="Metro Station, Tech Park, International School"
                className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal"
              />
            </label>

            {/* Specifications */}
            <div className="md:col-span-2 grid gap-4 sm:grid-cols-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                BHK
                <input name="bhk" type="number" min="0" defaultValue={existingProperty?.bhk ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Bathrooms
                <input name="bathrooms" type="number" min="0" defaultValue={existingProperty?.bathrooms ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Balconies
                <input name="balconies" type="number" min="0" defaultValue={existingProperty?.balconies ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Parking Slots
                <input name="parking" type="number" min="0" defaultValue={existingProperty?.parking ?? 1} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
            </div>

            <div className="md:col-span-2 grid gap-4 sm:grid-cols-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Carpet Area (sq.ft)
                <input name="carpetArea" type="number" min="1" step="0.1" defaultValue={existingProperty?.carpetArea ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Built-up Area (sq.ft)
                <input name="builtUpArea" type="number" min="1" step="0.1" defaultValue={existingProperty?.builtUpArea ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Floor Number
                <input name="floorNumber" type="number" defaultValue={existingProperty?.floorNumber ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Total Floors
                <input name="totalFloors" type="number" min="1" defaultValue={existingProperty?.totalFloors ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
            </div>

            <div className="md:col-span-2 grid gap-4 sm:grid-cols-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Plot Area (sq.ft)
                <input name="plotArea" type="number" min="1" step="0.1" defaultValue={existingProperty?.plotArea ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Plot Dimensions
                <input name="plotDimensions" defaultValue={existingProperty?.plotDimensions ?? ""} placeholder="e.g. 30 × 50 Feet" className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Property Category
                <input name="propertyCategory" defaultValue={existingProperty?.propertyCategory ?? ""} placeholder="e.g. Residential Land" className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Facing
                <input name="facing" defaultValue={existingProperty?.facing ?? ""} placeholder="e.g. East / North" className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
            </div>

            <div className="md:col-span-2 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Road Access
                <input name="roadAccess" defaultValue={existingProperty?.roadAccess ?? ""} placeholder="e.g. 40 ft Blacktop Road" className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Ownership Type
                <input name="ownershipType" defaultValue={existingProperty?.ownershipType ?? ""} placeholder="e.g. Freehold" className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
              </label>
            </div>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Furnishing Status
              <select name="furnishing" defaultValue={existingProperty?.furnishing ?? "UNFURNISHED"} className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal">
                <option value="UNFURNISHED">Unfurnished</option>
                <option value="SEMIFURNISHED">Semi-Furnished</option>
                <option value="FURNISHED">Fully Furnished</option>
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Construction Status
              <select name="constructionStatus" defaultValue={existingProperty?.constructionStatus ?? "READY_TO_MOVE"} className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal">
                <option value="READY_TO_MOVE">Ready to Move</option>
                <option value="UNDER_CONSTRUCTION">Under Construction</option>
                <option value="NEW_LAUNCH">New Launch</option>
                <option value="COMPLETED">Completed</option>
                <option value="AVAILABLE_FOR_PURCHASE">Available for Purchase</option>
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              RERA Registration Number
              <input name="reraNumber" defaultValue={existingProperty?.reraNumber ?? ""} placeholder="Optional" className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal" />
            </label>

            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Possession Date (optional)
              <input
                name="possessionDate"
                type="date"
                defaultValue={existingProperty?.possessionDate ? existingProperty.possessionDate.slice(0, 10) : ""}
                className="mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm font-normal"
              />
            </label>

            {/* Images Upload + URL */}
            <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <ImagePlus size={15} className="text-[#087f5b]" /> Property Images ({images.length}/20)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#171815] px-3.5 py-2 text-xs font-bold text-white">
                  <UploadCloud size={14} /> {uploading ? "Uploading..." : "Upload Files"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => void handleFileUpload(e)} className="hidden" />
                </label>
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste an HTTPS image URL..."
                  className="h-10 flex-1 rounded-lg border bg-white px-3 text-sm"
                />
                <button type="button" onClick={addImageUrl} className="rounded-lg border bg-white px-4 text-xs font-bold">
                  Add URL
                </button>
              </div>
              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {images.map((img, idx) => (
                    <div key={`${img}-${idx}`} className="relative h-20 overflow-hidden rounded-lg border bg-white">
                      <img src={resolveMediaUrl(img)} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"
                        aria-label="Remove image"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Amenities */}
            {availableAmenities.length > 0 && (
              <div className="md:col-span-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Amenities</span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {availableAmenities.map((am) => (
                    <label key={am} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedAmenities.includes(am)}
                        onChange={() => toggleAmenity(am)}
                      />
                      <span>{am}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <label className="md:col-span-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input name="negotiable" type="checkbox" defaultChecked={existingProperty?.negotiable ?? false} />
              Price is negotiable
            </label>

            <label className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Detailed Description *
              <textarea
                name="description"
                required
                minLength={20}
                defaultValue={existingProperty?.description ?? ""}
                placeholder="Describe layout, natural lighting, floor highlights, neighborhood connectivity, and RERA compliance..."
                className="mt-1.5 min-h-32 w-full rounded-lg border p-3.5 text-sm font-normal"
              />
            </label>
          </div>

          <button
            disabled={loading || uploading}
            className="mt-6 h-12 rounded-xl bg-[#087f5b] px-8 text-sm font-bold text-white disabled:opacity-60"
          >
            {loading ? "Saving..." : existingProperty ? "Save Changes" : "Submit Property for Approval"}
          </button>
        </form>
      </main>
      <Footer />
    </div>
  );
}

export default function PostProperty() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center">Loading form...</main>}>
      <PostPropertyForm />
    </Suspense>
  );
}
