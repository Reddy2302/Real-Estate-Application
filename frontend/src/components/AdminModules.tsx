"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Star, Trash2, UploadCloud } from "lucide-react";
import { apiFetch, uploadImageFile } from "@/lib/api";
import { formatConstructionStatus, formatDate, formatInrPrice, resolveMediaUrl } from "@/lib/format";
import type { BlogPost, CmsBanner, Developer, Project, Property, ReviewItem, SeoConfig } from "@/lib/types";

export type AdminUserItem = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  emailVerified?: boolean;
  suspended: boolean;
  agentProfile?: { agencyName: string; reraId?: string | null; verified: boolean } | null;
};

export type AdminEnquiryItem = {
  id: string;
  enquiryType: string;
  name: string;
  email?: string | null;
  phone: string;
  message: string;
  status: string;
  createdAt: string;
  property?: { id: string; title: string; slug: string } | null;
  developer?: { id: string; name: string; slug: string } | null;
  project?: { id: string; name: string; slug: string } | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  activities?: Array<{ id: string; action: string; note?: string | null; createdAt: string }>;
};

export type AdminVisitItem = {
  id: string;
  date: string;
  timeSlot: string;
  status: string;
  notes?: string | null;
  property: { id: string; title: string; slug: string };
  user?: { id: string; name: string; email: string; phone?: string | null };
};

type MutateFn = (path: string, method: string, body?: unknown) => Promise<boolean>;

// ==================== A. DEVELOPER MANAGEMENT ====================
export function AdminDevelopersModule({
  developers,
  busy,
  mutate,
}: {
  developers: Developer[];
  busy: boolean;
  mutate: MutateFn;
}) {
  const [editing, setEditing] = useState<Developer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [metricDevId, setMetricDevId] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");

  function openCreate() {
    setEditing(null);
    setLogoUrl("");
    setShowForm(true);
    setLocalError("");
  }

  function openEdit(dev: Developer) {
    setEditing(dev);
    setLogoUrl(dev.logoUrl ?? "");
    setShowForm(true);
    setLocalError("");
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setLocalError("");
    try {
      const url = await uploadImageFile(file);
      setLogoUrl(url);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function submitDeveloper(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const splitCsv = (val: FormDataEntryValue | null) =>
      String(val ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const payload = {
      name: String(f.get("name")),
      headquarters: String(f.get("headquarters")),
      primarySegment: String(f.get("primarySegment")),
      description: String(f.get("description")),
      keyStrength: String(f.get("keyStrength")),
      segments: splitCsv(f.get("segments")),
      operatingLocations: splitCsv(f.get("operatingLocations")),
      highlights: splitCsv(f.get("highlights")),
      websiteUrl: String(f.get("websiteUrl") ?? "").trim() || null,
      logoUrl: logoUrl.trim() || null,
      foundedYear: String(f.get("foundedYear") ?? "").trim() ? Number(f.get("foundedYear")) : null,
      displayOrder: Number(f.get("displayOrder") || 10),
      verified: f.get("verified") === "on",
      featured: f.get("featured") === "on",
    };

    const ok = editing
      ? await mutate(`/api/admin/developers/${editing.id}`, "PUT", payload)
      : await mutate("/api/admin/developers", "POST", payload);
    if (ok) {
      setShowForm(false);
      setEditing(null);
    }
  }

  async function submitMetric(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!metricDevId) return;
    const f = new FormData(e.currentTarget);
    const reportingDate = String(f.get("reportingDate"));
    const asOfDate = String(f.get("asOfDate") ?? "").trim();
    const numericRaw = String(f.get("numericValue") ?? "").trim();

    const ok = await mutate(`/api/admin/developers/${metricDevId}/metrics`, "POST", {
      financialYear: String(f.get("financialYear")),
      metricType: String(f.get("metricType")),
      metricName: String(f.get("metricName")),
      displayValue: String(f.get("displayValue")),
      numericValue: numericRaw ? Number(numericRaw) : null,
      unit: String(f.get("unit") ?? "").trim() || null,
      isCompanyReported: f.get("isCompanyReported") === "on",
      source: String(f.get("source")),
      reportingDate: new Date(`${reportingDate}T00:00:00.000Z`).toISOString(),
      asOfDate: asOfDate ? new Date(`${asOfDate}T00:00:00.000Z`).toISOString() : null,
    });
    if (ok) setMetricDevId(null);
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Manage India&apos;s featured developers, logos, company descriptions, and company-reported financial disclosures.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#087f5b] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
        >
          <Plus size={15} /> Add Developer
        </button>
      </div>

      {localError && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{localError}</p>}

      {showForm && (
        <form onSubmit={submitDeveloper} key={editing?.id ?? "new-dev"} className="rounded-xl border bg-white p-6 card-shadow">
          <div className="flex items-center justify-between border-b pb-3">
            <h3 className="text-lg font-bold">{editing ? `Edit ${editing.name}` : "Add New Developer"}</h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs font-bold text-slate-500">
              Cancel
            </button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 text-xs font-bold">
            <label>
              Company Name *
              <input name="name" required defaultValue={editing?.name ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label>
              Headquarters *
              <input name="headquarters" required defaultValue={editing?.headquarters ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label>
              Primary Segment *
              <input name="primarySegment" required defaultValue={editing?.primarySegment ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label>
              Website URL
              <input name="websiteUrl" type="url" defaultValue={editing?.websiteUrl ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label>
              Founded Year
              <input name="foundedYear" type="number" defaultValue={editing?.foundedYear ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label>
              Display Order
              <input name="displayOrder" type="number" defaultValue={editing?.displayOrder ?? 10} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <div className="md:col-span-2">
              <span>Company Logo (Upload or URL)</span>
              <div className="mt-1 flex flex-wrap gap-2">
                <input
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="/developers/company.svg or https://..."
                  className="h-10 flex-1 rounded-lg border px-3 text-sm font-normal"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-slate-50 px-3 text-xs font-bold">
                  <UploadCloud size={14} /> {uploadingLogo ? "Uploading..." : "Upload Logo"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleLogoUpload(e)} className="hidden" />
                </label>
              </div>
            </div>
            <label className="md:col-span-2">
              Business Segments (comma-separated)
              <input name="segments" defaultValue={editing?.segments.join(", ") ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label className="md:col-span-2">
              Operating Cities (comma-separated)
              <input name="operatingLocations" defaultValue={editing?.operatingLocations.join(", ") ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label className="md:col-span-2">
              Company Highlights (comma-separated)
              <input name="highlights" defaultValue={editing?.highlights.join(", ") ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label className="md:col-span-2">
              Key Strength *
              <input name="keyStrength" required minLength={10} defaultValue={editing?.keyStrength ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" />
            </label>
            <label className="md:col-span-2">
              Company Description *
              <textarea name="description" required minLength={20} defaultValue={editing?.description ?? ""} className="mt-1 min-h-24 w-full rounded-lg border p-3 text-sm font-normal" />
            </label>
            <div className="md:col-span-2 flex gap-5">
              <label className="flex items-center gap-2"><input name="verified" type="checkbox" defaultChecked={editing?.verified ?? true} /> Verified Company</label>
              <label className="flex items-center gap-2"><input name="featured" type="checkbox" defaultChecked={editing?.featured ?? true} /> Feature on Homepage</label>
            </div>
          </div>
          <button disabled={busy || uploadingLogo} className="mt-5 rounded-lg bg-[#087f5b] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
            {editing ? "Save Developer" : "Create Developer"}
          </button>
        </form>
      )}

      {metricDevId && (
        <form onSubmit={submitMetric} className="rounded-xl border border-[#b8a16a] bg-[#fcfaf5] p-6 card-shadow">
          <div className="flex items-center justify-between border-b pb-3">
            <h3 className="text-base font-bold">Add / Update Financial Disclosure</h3>
            <button type="button" onClick={() => setMetricDevId(null)} className="text-xs font-bold text-slate-500">Close</button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>Financial Year *<input name="financialYear" defaultValue="FY26" required className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>Metric Type
              <select name="metricType" className="mt-1 h-10 w-full rounded-lg border bg-white px-2 text-sm font-normal">
                <option value="SALES_BOOKINGS">Sales Bookings</option>
                <option value="MARKET_CAP">Market Cap (requires source & as-of date)</option>
                <option value="OPERATIONAL_AREA">Operational Area</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </label>
            <label>Metric Name *<input name="metricName" defaultValue="Sales Bookings" required className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>Display Value *<input name="displayValue" placeholder="₹20,143 Crore" required className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>Numeric Value (Crore)<input name="numericValue" type="number" step="0.01" className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>Unit<input name="unit" defaultValue="Crore" className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Verified Source *<input name="source" required placeholder="Company-reported FY26 investor presentation" className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>Reporting Date *<input name="reportingDate" type="date" required defaultValue="2026-05-30" className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label>As-Of Date (for Market Cap)<input name="asOfDate" type="date" className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm font-normal" /></label>
            <label className="flex items-center gap-2 pt-5"><input name="isCompanyReported" type="checkbox" defaultChecked /> Company-Reported Figure</label>
          </div>
          <button disabled={busy} className="mt-4 rounded-lg bg-[#171815] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white">Save Financial Metric</button>
        </form>
      )}

      <div className="space-y-3">
        {developers.map((dev) => (
          <article key={dev.id} className="rounded-xl border bg-white p-5 card-shadow">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {dev.logoUrl && (
                  <img src={resolveMediaUrl(dev.logoUrl)} alt={dev.name} className="h-12 w-12 rounded-lg border object-cover" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <Link href={`/developers/${dev.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                      {dev.name}
                    </Link>
                    {dev.featured && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">Featured</span>}
                    {dev.verified && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#087f5b]">Verified</span>}
                  </div>
                  <p className="text-xs text-slate-500">
                    HQ: {dev.headquarters} · {dev.primarySegment} · {dev.fy26SalesBookings ? `FY26: ${dev.fy26SalesBookings.value}` : "No FY26 metric"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button disabled={busy} onClick={() => setMetricDevId(dev.id)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">
                  + Financial Metric
                </button>
                <button
                  disabled={busy}
                  onClick={() => void mutate(`/api/admin/developers/${dev.id}/featured`, "PATCH", { featured: !dev.featured })}
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                >
                  {dev.featured ? "Unfeature" : "Feature"}
                </button>
                <button disabled={busy} onClick={() => openEdit(dev)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={() => void mutate(`/api/admin/developers/${dev.id}`, "DELETE")}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700"
                >
                  Archive
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ==================== B. PROPERTY MANAGEMENT ====================
export function AdminPropertiesModule({
  properties,
  busy,
  mutate,
}: {
  properties: Property[];
  busy: boolean;
  mutate: MutateFn;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const visible = statusFilter === "ALL" ? properties : properties.filter((p) => p.status === statusFilter);

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["ALL", "PENDING_APPROVAL", "PUBLISHED", "REJECTED", "SOLD", "RENTED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                statusFilter === st ? "bg-[#171815] text-white" : "border bg-white text-slate-600"
              }`}
            >
              {st.replaceAll("_", " ")}
            </button>
          ))}
        </div>
        <Link href="/post-property" className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f5b] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
          <Plus size={14} /> Add Property
        </Link>
      </div>

      <div className="space-y-3">
        {visible.map((property) => (
          <article key={property.id} className="rounded-xl border bg-white p-5 card-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/properties/${property.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                    {property.title}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold">{property.status.replaceAll("_", " ")}</span>
                  {property.isDemoData && !property.verified && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">Demo Data</span>
                  )}
                  {property.featured && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">Featured</span>}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {property.locality}, {property.city} · {formatInrPrice(property.price)} · Owner: {property.owner?.name ?? "—"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/post-property?edit=${property.slug}`} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">
                  Edit
                </Link>
                <button
                  disabled={busy}
                  onClick={() => void mutate(`/api/admin/properties/${property.id}/featured`, "PATCH", { featured: !property.featured })}
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                >
                  {property.featured ? "Unfeature" : "Feature"}
                </button>
                <select
                  aria-label={`Availability for ${property.title}`}
                  defaultValue={property.status}
                  disabled={busy}
                  onChange={(e) => void mutate(`/api/admin/properties/${property.id}/status`, "PATCH", { status: e.target.value })}
                  className="h-8 rounded-lg border px-2 text-xs font-semibold"
                >
                  <option value="PENDING_APPROVAL">Pending Approval</option>
                  <option value="PUBLISHED">Approve &amp; Publish</option>
                  <option value="REJECTED">Reject</option>
                  <option value="SOLD">Mark Sold</option>
                  <option value="RENTED">Mark Rented</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </select>
                <button
                  disabled={busy}
                  onClick={() => void mutate(`/api/properties/${property.id}`, "DELETE")}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700"
                >
                  Archive
                </button>
              </div>
            </div>
          </article>
        ))}
        {!visible.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No properties in this status bucket.</p>}
      </div>
    </div>
  );
}

// ==================== C. PROJECT MANAGEMENT ====================
export function AdminProjectsModule({
  projects,
  developers,
  busy,
  mutate,
}: {
  projects: Project[];
  developers: Developer[];
  busy: boolean;
  mutate: MutateFn;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) urls.push(await uploadImageFile(file));
      setImages((prev) => [...prev, ...urls]);
    } finally {
      setUploading(false);
    }
  }

  async function submitProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const numOrNull = (key: string) => {
      const v = String(f.get(key) ?? "").trim();
      return v ? Number(v) : null;
    };
    const csv = (key: string) =>
      String(f.get(key) ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const payload = {
      name: String(f.get("name")),
      developerId: String(f.get("developerId")),
      city: String(f.get("city")),
      state: String(f.get("state")),
      locality: String(f.get("locality")),
      address: String(f.get("address")),
      category: String(f.get("category")),
      projectType: String(f.get("projectType")),
      constructionStatus: String(f.get("constructionStatus")),
      reraNumber: String(f.get("reraNumber") ?? "").trim() || null,
      minPrice: numOrNull("minPrice"),
      maxPrice: numOrNull("maxPrice"),
      totalUnits: numOrNull("totalUnits"),
      availableUnits: numOrNull("availableUnits"),
      amenities: csv("amenities"),
      highlights: csv("highlights"),
      description: String(f.get("description")),
      verified: f.get("verified") === "on",
      featured: f.get("featured") === "on",
      status: String(f.get("status") || "PUBLISHED"),
      images,
    };

    const ok = editing
      ? await mutate(`/api/admin/projects/${editing.id}`, "PUT", payload)
      : await mutate("/api/admin/projects", "POST", payload);
    if (ok) {
      setShowForm(false);
      setEditing(null);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Create and manage verified residential and commercial projects linked to developers.
        </p>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setImages([]);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f5b] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
        >
          <Plus size={14} /> Add Project
        </button>
      </div>

      {showForm && (
        <form onSubmit={submitProject} key={editing?.id ?? "new-proj"} className="rounded-xl border bg-white p-6 card-shadow">
          <div className="flex items-center justify-between border-b pb-3">
            <h3 className="text-lg font-bold">{editing ? `Edit ${editing.name}` : "Add New Project"}</h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs font-bold text-slate-500">Cancel</button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 text-xs font-bold">
            <label>Project Name *<input name="name" required defaultValue={editing?.name ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Assigned Developer *
              <select name="developerId" required defaultValue={editing?.developerId ?? developers[0]?.id ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal">
                {developers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label>Project Segment *
              <select name="projectType" defaultValue={editing?.projectType ?? "RESIDENTIAL"} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal">
                <option value="RESIDENTIAL">Residential</option>
                <option value="COMMERCIAL">Commercial</option>
                <option value="MIXED_USE">Mixed-Use</option>
                <option value="PLOTTED">Plotted</option>
              </select>
            </label>
            <label>Category Label *<input name="category" defaultValue={editing?.category ?? "Residential Projects"} required className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Construction Status
              <select name="constructionStatus" defaultValue={editing?.constructionStatus ?? "UNDER_CONSTRUCTION"} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal">
                <option value="NEW_LAUNCH">New Launch</option>
                <option value="UNDER_CONSTRUCTION">Under Construction</option>
                <option value="READY_TO_MOVE">Ready to Move</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>
            <label>RERA Registration<input name="reraNumber" defaultValue={editing?.reraNumber ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>City *<input name="city" required defaultValue={editing?.city ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>State *<input name="state" required defaultValue={editing?.state ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Locality *<input name="locality" required defaultValue={editing?.locality ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Full Address *<input name="address" required defaultValue={editing?.address ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Min Price (INR)<input name="minPrice" type="number" defaultValue={editing?.minPrice ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Max Price (INR)<input name="maxPrice" type="number" defaultValue={editing?.maxPrice ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Total Units<input name="totalUnits" type="number" defaultValue={editing?.totalUnits ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Available Units<input name="availableUnits" type="number" defaultValue={editing?.availableUnits ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="md:col-span-2">Amenities (comma-separated)<input name="amenities" defaultValue={editing?.amenities.join(", ") ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="md:col-span-2">Highlights (comma-separated)<input name="highlights" defaultValue={editing?.highlights.join(", ") ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <div className="md:col-span-2">
              <div className="flex items-center justify-between">
                <span>Project Images ({images.length})</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-slate-50 px-3 py-1.5 text-xs font-bold">
                  <UploadCloud size={14} /> {uploading ? "Uploading..." : "Upload Project Photos"}
                  <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleImageUpload(e)} className="hidden" />
                </label>
              </div>
              {images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {images.map((img, i) => (
                    <div key={i} className="relative h-16 w-24 overflow-hidden rounded border">
                      <img src={resolveMediaUrl(img)} alt="" className="h-full w-full object-cover" />
                      <button type="button" onClick={() => setImages((p) => p.filter((_, idx) => idx !== i))} className="absolute right-1 top-1 rounded bg-black/70 p-0.5 text-white"><Trash2 size={11} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="md:col-span-2">Description *<textarea name="description" required minLength={20} defaultValue={editing?.description ?? ""} className="mt-1 min-h-24 w-full rounded-lg border p-3 text-sm font-normal" /></label>
            <div className="md:col-span-2 flex gap-5">
              <label className="flex items-center gap-2"><input name="verified" type="checkbox" defaultChecked={editing?.verified ?? true} /> Verified Project</label>
              <label className="flex items-center gap-2"><input name="featured" type="checkbox" defaultChecked={editing?.featured ?? false} /> Featured</label>
            </div>
          </div>
          <button disabled={busy || uploading} className="mt-5 rounded-lg bg-[#087f5b] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
            {editing ? "Save Project" : "Publish Project"}
          </button>
        </form>
      )}

      <div className="space-y-3">
        {projects.map((project) => (
          <article key={project.id} className="rounded-xl border bg-white p-5 card-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link href={`/projects/${project.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">{project.name}</Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  {project.developer.name} · {project.locality}, {project.city} · {formatConstructionStatus(project.constructionStatus)} · Units: {project.availableUnits ?? "—"}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(project);
                    setImages(project.images ?? []);
                    setShowForm(true);
                  }}
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                >
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={() => void mutate(`/api/admin/projects/${project.id}`, "DELETE")}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700"
                >
                  Archive
                </button>
              </div>
            </div>
          </article>
        ))}
        {!projects.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No projects created yet.</p>}
      </div>
    </div>
  );
}

// ==================== D. USER MANAGEMENT ====================
export function AdminUsersModule({
  users,
  currentUserRole,
  busy,
  mutate,
}: {
  users: AdminUserItem[];
  currentUserRole: string;
  busy: boolean;
  mutate: MutateFn;
}) {
  const [roleFilter, setRoleFilter] = useState("ALL");
  const visible = roleFilter === "ALL" ? users : users.filter((u) => u.role === roleFilter);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap gap-2">
        {["ALL", "BUYER", "OWNER", "AGENT", "DEVELOPER", "ADMIN", "SUPER_ADMIN"].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              roleFilter === r ? "bg-[#171815] text-white" : "border bg-white text-slate-600"
            }`}
          >
            {r.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((account) => (
          <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5 card-shadow">
            <div>
              <p className="font-bold text-slate-900">{account.name}</p>
              <p className="text-xs text-slate-500">
                {account.email} {account.phone ? `· ${account.phone}` : ""} · Role: <strong>{account.role}</strong>
                {account.agentProfile ? ` · Agency: ${account.agentProfile.agencyName}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {currentUserRole === "SUPER_ADMIN" && account.role !== "SUPER_ADMIN" && (
                <select
                  aria-label={`Role for ${account.email}`}
                  defaultValue={account.role}
                  disabled={busy}
                  onChange={(e) => void mutate(`/api/admin/users/${account.id}/role`, "PATCH", { role: e.target.value })}
                  className="h-9 rounded-lg border px-2 text-xs font-semibold"
                >
                  <option value="BUYER">BUYER</option>
                  <option value="OWNER">OWNER</option>
                  <option value="AGENT">AGENT</option>
                  <option value="DEVELOPER">DEVELOPER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              )}
              {account.role === "AGENT" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate(`/api/admin/users/${account.id}/status`, "PATCH", {
                      verifyAgent: !(account.agentProfile?.verified ?? false),
                    })
                  }
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                >
                  {account.agentProfile?.verified ? "Unverify Agent" : "Verify Agent"}
                </button>
              )}
              <button
                disabled={busy || account.role === "SUPER_ADMIN"}
                onClick={() => void mutate(`/api/admin/users/${account.id}/status`, "PATCH", { suspended: !account.suspended })}
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                {account.suspended ? "Reactivate" : "Suspend"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ==================== E. ENQUIRY & VISIT MANAGEMENT ====================
export function AdminEnquiriesModule({
  enquiries,
  visits,
  staffUsers,
  busy,
  mutate,
}: {
  enquiries: AdminEnquiryItem[];
  visits: AdminVisitItem[];
  staffUsers: AdminUserItem[];
  busy: boolean;
  mutate: MutateFn;
}) {
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const assignees = staffUsers.filter((u) => ["AGENT", "OWNER", "DEVELOPER", "ADMIN", "SUPER_ADMIN"].includes(u.role) && !u.suspended);

  return (
    <div className="mt-6 space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Enquiries &amp; Lead Follow-ups ({enquiries.length})</h2>
        {enquiries.map((enquiry) => (
          <article key={enquiry.id} className="rounded-xl border bg-white p-5 card-shadow">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase">{enquiry.enquiryType}</span>
                <h3 className="mt-1 font-bold text-slate-900">
                  {enquiry.property?.title ?? enquiry.project?.name ?? enquiry.developer?.name ?? "General Enquiry"}
                </h3>
                <p className="text-xs text-slate-500">
                  {enquiry.name} · {enquiry.phone} · {enquiry.email} · {formatDate(enquiry.createdAt)}
                </p>
                <p className="mt-2 text-sm text-slate-700">{enquiry.message}</p>
              </div>

              <div className="flex flex-wrap items-start gap-2">
                <select
                  aria-label={`Assign ${enquiry.id}`}
                  defaultValue={enquiry.assignedTo?.id ?? ""}
                  disabled={busy}
                  onChange={(e) => {
                    if (e.target.value) void mutate(`/api/admin/enquiries/${enquiry.id}/assign`, "PATCH", { assignedToId: e.target.value });
                  }}
                  className="h-9 rounded-lg border px-2 text-xs font-semibold"
                >
                  <option value="">Assign Advisor...</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>

                <select
                  aria-label={`Status ${enquiry.id}`}
                  defaultValue={enquiry.status}
                  disabled={busy}
                  onChange={(e) => void mutate(`/api/admin/enquiries/${enquiry.id}/status`, "PATCH", { status: e.target.value })}
                  className="h-9 rounded-lg border px-2 text-xs font-semibold"
                >
                  <option value="NEW">New</option>
                  <option value="CONTACTED">Contacted</option>
                  <option value="FOLLOW_UP_REQUIRED">Follow-up required</option>
                  <option value="INTERESTED">Interested</option>
                  <option value="VISIT_SCHEDULED">Visit scheduled</option>
                  <option value="CONVERTED">Converted</option>
                  <option value="CLOSED">Closed</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <input
                value={noteDrafts[enquiry.id] ?? ""}
                onChange={(e) => setNoteDrafts((p) => ({ ...p, [enquiry.id]: e.target.value }))}
                placeholder="Add follow-up note..."
                className="h-9 flex-1 rounded-lg border px-3 text-xs"
              />
              <button
                type="button"
                disabled={busy || !(noteDrafts[enquiry.id] ?? "").trim()}
                onClick={async () => {
                  const ok = await mutate(`/api/admin/enquiries/${enquiry.id}/notes`, "POST", {
                    note: noteDrafts[enquiry.id].trim(),
                  });
                  if (ok) setNoteDrafts((p) => ({ ...p, [enquiry.id]: "" }));
                }}
                className="rounded-lg bg-[#171815] px-3 text-xs font-bold text-white disabled:opacity-40"
              >
                Save Note
              </button>
            </div>
          </article>
        ))}
        {!enquiries.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No enquiries recorded yet.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Scheduled Site Visits ({visits.length})</h2>
        {visits.map((visit) => (
          <article key={visit.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5 card-shadow">
            <div>
              <Link href={`/property/${visit.property.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                {visit.property.title}
              </Link>
              <p className="text-xs text-slate-500">
                {formatDate(visit.date)} · {visit.timeSlot} {visit.user ? `· Visitor: ${visit.user.name} (${visit.user.email})` : ""}
              </p>
            </div>
            <select
              aria-label={`Visit status ${visit.id}`}
              defaultValue={visit.status}
              disabled={busy}
              onChange={(e) => void mutate(`/api/admin/visits/${visit.id}`, "PATCH", { status: e.target.value })}
              className="h-9 rounded-lg border px-2 text-xs font-semibold"
            >
              <option value="REQUESTED">Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </article>
        ))}
        {!visits.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No site visits scheduled yet.</p>}
      </section>
    </div>
  );
}

// ==================== F. CONTENT MANAGEMENT (CMS) ====================
export function AdminContentModule({
  banners,
  reviews,
  blogs,
  seoConfigs,
  busy,
  mutate,
}: {
  banners: CmsBanner[];
  reviews: ReviewItem[];
  blogs: BlogPost[];
  seoConfigs: SeoConfig[];
  busy: boolean;
  mutate: MutateFn;
}) {
  const [cmsTab, setCmsTab] = useState<"BANNERS" | "TESTIMONIALS" | "BLOGS" | "SEO">("BANNERS");

  async function saveBanner(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await mutate("/api/admin/cms/banners", "POST", {
      eyebrow: String(f.get("eyebrow") ?? "").trim() || null,
      title: String(f.get("title")),
      subtitle: String(f.get("subtitle") ?? "").trim() || null,
      imageUrl: String(f.get("imageUrl")),
      ctaLabel: String(f.get("ctaLabel") ?? "").trim() || null,
      ctaUrl: String(f.get("ctaUrl") ?? "").trim() || null,
      active: true,
    });
    if (ok) e.currentTarget.reset();
  }

  async function saveReview(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await mutate("/api/admin/cms/reviews", "POST", {
      authorName: String(f.get("authorName")),
      authorRole: String(f.get("authorRole") ?? "").trim() || null,
      rating: Number(f.get("rating") || 5),
      title: String(f.get("title") ?? "").trim() || null,
      comment: String(f.get("comment")),
      isTestimonial: true,
      approved: true,
      featured: true,
    });
    if (ok) e.currentTarget.reset();
  }

  async function saveBlog(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await mutate("/api/admin/cms/blogs", "POST", {
      title: String(f.get("title")),
      category: String(f.get("category") || "Market Insights"),
      excerpt: String(f.get("excerpt")),
      content: String(f.get("content")),
      coverImageUrl: String(f.get("coverImageUrl") ?? "").trim() || null,
      published: true,
    });
    if (ok) e.currentTarget.reset();
  }

  async function saveSeo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await mutate("/api/admin/cms/seo", "PUT", {
      routePath: String(f.get("routePath")),
      title: String(f.get("title")),
      description: String(f.get("description")),
      keywords: String(f.get("keywords") ?? "").trim() || null,
    });
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap gap-2">
        {(["BANNERS", "TESTIMONIALS", "BLOGS", "SEO"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setCmsTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              cmsTab === t ? "bg-[#171815] text-white" : "border bg-white text-slate-600"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {cmsTab === "BANNERS" && (
        <div className="space-y-4">
          <form onSubmit={saveBanner} className="rounded-xl border bg-white p-5 card-shadow grid gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>Eyebrow<input name="eyebrow" placeholder="Curated luxury living" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Headline *<input name="title" required className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Subtitle<input name="subtitle" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Banner Image URL (HTTPS) *<input name="imageUrl" type="url" required className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <button disabled={busy} className="sm:col-span-2 h-10 rounded-lg bg-[#087f5b] text-xs font-bold uppercase text-white">Add Homepage Banner</button>
          </form>
          {banners.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-xl border bg-white p-4">
              <div><p className="font-bold">{b.title}</p><p className="text-xs text-slate-500">{b.placement} · {b.active ? "Active" : "Inactive"}</p></div>
              <button disabled={busy} onClick={() => void mutate(`/api/admin/cms/banners/${b.id}`, "DELETE")} className="text-xs font-bold text-rose-700">Delete</button>
            </div>
          ))}
        </div>
      )}

      {cmsTab === "TESTIMONIALS" && (
        <div className="space-y-4">
          <form onSubmit={saveReview} className="rounded-xl border bg-white p-5 card-shadow grid gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>Client Name *<input name="authorName" required className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Role / City<input name="authorRole" placeholder="Homebuyer, Bengaluru" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Headline<input name="title" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Rating (1-5)<input name="rating" type="number" min="1" max="5" defaultValue="5" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Testimonial *<textarea name="comment" required minLength={10} className="mt-1 min-h-20 w-full rounded-lg border p-3 text-sm font-normal" /></label>
            <button disabled={busy} className="sm:col-span-2 h-10 rounded-lg bg-[#087f5b] text-xs font-bold uppercase text-white">Publish Testimonial</button>
          </form>
          {reviews.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border bg-white p-4">
              <div>
                <p className="font-bold flex items-center gap-1.5">{r.authorName} <Star size={13} className="text-amber-500" /> {r.rating}/5</p>
                <p className="text-xs text-slate-600">{r.comment}</p>
              </div>
              <button disabled={busy} onClick={() => void mutate(`/api/admin/cms/reviews/${r.id}`, "DELETE")} className="text-xs font-bold text-rose-700">Delete</button>
            </div>
          ))}
        </div>
      )}

      {cmsTab === "BLOGS" && (
        <div className="space-y-4">
          <form onSubmit={saveBlog} className="rounded-xl border bg-white p-5 card-shadow grid gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>Article Title *<input name="title" required minLength={5} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Category<input name="category" defaultValue="Market Insights" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Cover Image URL (HTTPS)<input name="coverImageUrl" type="url" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Excerpt *<input name="excerpt" required minLength={15} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label className="sm:col-span-2">Full Content *<textarea name="content" required minLength={30} className="mt-1 min-h-28 w-full rounded-lg border p-3 text-sm font-normal" /></label>
            <button disabled={busy} className="sm:col-span-2 h-10 rounded-lg bg-[#087f5b] text-xs font-bold uppercase text-white">Publish Article</button>
          </form>
          {blogs.map((post) => (
            <div key={post.id} className="flex items-center justify-between rounded-xl border bg-white p-4">
              <div><Link href={`/insights/${post.slug}`} className="font-bold hover:text-[#087f5b]">{post.title}</Link><p className="text-xs text-slate-500">{post.category}</p></div>
              <button disabled={busy} onClick={() => void mutate(`/api/admin/cms/blogs/${post.id}`, "DELETE")} className="text-xs font-bold text-rose-700">Delete</button>
            </div>
          ))}
        </div>
      )}

      {cmsTab === "SEO" && (
        <div className="space-y-4">
          <form onSubmit={saveSeo} className="rounded-xl border bg-white p-5 card-shadow grid gap-3 text-xs font-bold">
            <label>Route Path (e.g. /, /developers, /search) *<input name="routePath" required defaultValue="/" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Meta Title *<input name="title" required minLength={5} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <label>Meta Description *<textarea name="description" required minLength={10} className="mt-1 min-h-20 w-full rounded-lg border p-3 text-sm font-normal" /></label>
            <label>Keywords<input name="keywords" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
            <button disabled={busy} className="h-10 rounded-lg bg-[#171815] text-xs font-bold uppercase text-white">Upsert SEO Metadata</button>
          </form>
          {seoConfigs.map((seo) => (
            <div key={seo.id} className="rounded-xl border bg-white p-4 text-xs">
              <p className="font-bold text-[#087f5b]">{seo.routePath}</p>
              <p className="mt-1 font-semibold text-slate-900">{seo.title}</p>
              <p className="mt-1 text-slate-600">{seo.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Keep apiFetch import referenced for any direct diagnostics if needed
export { apiFetch };
