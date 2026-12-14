"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Building2,
  Eye,
  FileText,
  FolderKanban,
  Heart,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MessageSquare,
  Shield,
  User,
  Users,
} from "lucide-react";
import {
  AdminContentModule,
  AdminDevelopersModule,
  AdminEnquiriesModule,
  AdminProjectsModule,
  AdminPropertiesModule,
  AdminUsersModule,
  type AdminEnquiryItem,
  type AdminUserItem,
  type AdminVisitItem,
} from "@/components/AdminModules";
import { apiFetch, logout } from "@/lib/api";
import { formatConstructionStatus, formatDate, formatInrPrice } from "@/lib/format";
import type { BlogPost, CmsBanner, Developer, Project, Property, ReviewItem, SavedSearch, SeoConfig } from "@/lib/types";

type UserSummary = { id: string; name: string; email: string; phone?: string | null; role: string };
type NotificationItem = { id: string; title: string; body: string; read: boolean; createdAt: string };
type Profile = {
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  emailVerified: boolean;
  profile?: { bio?: string | null; address?: string | null } | null;
  managedDevelopers?: Array<{ id: string; name: string; slug: string }>;
};
type AdminMetrics = {
  totalProperties: number;
  totalDevelopers: number;
  totalProjects: number;
  totalUsers: number;
  totalAgents: number;
  totalEnquiries: number;
  activeListings: number;
  pendingApprovals: number;
  rejectedListings: number;
  totalSiteVisits: number;
};
type ContactMessage = {
  id: string;
  name: string;
  email: string;
  subject?: string | null;
  message: string;
  status: string;
  createdAt: string;
};

type Tab =
  | "Overview"
  | "Listings"
  | "My Projects"
  | "Saved"
  | "Saved Searches"
  | "Recently Viewed"
  | "Enquiries"
  | "Visits"
  | "Notifications"
  | "Developers"
  | "Properties"
  | "Projects"
  | "Leads & Visits"
  | "Users"
  | "Content & SEO"
  | "Contact messages"
  | "Profile";

async function getApiData<T>(path: string): Promise<T> {
  const response = await apiFetch(path);
  const result = (await response.json()) as { data?: T; error?: string };
  if (!response.ok) throw new Error(result.error ?? "Unable to load account data.");
  return result.data as T;
}

function isAdmin(role: string): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);

  const [properties, setProperties] = useState<Property[]>([]);
  const [adminProperties, setAdminProperties] = useState<Property[]>([]);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [myProjects, setMyProjects] = useState<Project[]>([]);

  const [favourites, setFavourites] = useState<Property[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Property[]>([]);
  const [enquiries, setEnquiries] = useState<AdminEnquiryItem[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<AdminEnquiryItem[]>([]);
  const [visits, setVisits] = useState<AdminVisitItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);

  const [banners, setBanners] = useState<CmsBanner[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [seoConfigs, setSeoConfigs] = useState<SeoConfig[]>([]);

  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const storedUser = window.localStorage.getItem("estatezen_user");
    if (!window.localStorage.getItem("estatezen_token") || !storedUser) {
      router.replace("/login");
      return () => {
        active = false;
      };
    }

    let currentUser: UserSummary;
    try {
      currentUser = JSON.parse(storedUser) as UserSummary;
    } catch {
      window.localStorage.removeItem("estatezen_user");
      window.localStorage.removeItem("estatezen_token");
      router.replace("/login");
      return () => {
        active = false;
      };
    }

    async function loadAccount(): Promise<void> {
      try {
        const admin = isAdmin(currentUser.role);
        const [
          profileData,
          favouriteData,
          savedSearchData,
          recentData,
          enquiryData,
          visitData,
          notificationData,
        ] = await Promise.all([
          getApiData<Profile>("/api/profile"),
          getApiData<Property[]>("/api/favourites"),
          getApiData<SavedSearch[]>("/api/saved-searches"),
          getApiData<Property[]>("/api/properties/recently-viewed"),
          getApiData<AdminEnquiryItem[]>("/api/enquiries/my"),
          getApiData<AdminVisitItem[]>("/api/visits/my"),
          getApiData<NotificationItem[]>("/api/notifications"),
        ]);
        if (!active) return;

        setError("");
        setUser({
          id: currentUser.id,
          name: profileData.name,
          email: profileData.email,
          phone: profileData.phone,
          role: profileData.role,
        });
        setProfile(profileData);
        setFavourites(favouriteData);
        setSavedSearches(savedSearchData);
        setRecentlyViewed(recentData);
        setEnquiries(enquiryData);
        setVisits(visitData);
        setNotifications(notificationData);

        if (admin) {
          const [
            adminData,
            devData,
            propData,
            projData,
            leadData,
            visitAdminData,
            userData,
            contactData,
            bannerData,
            reviewData,
            blogData,
            seoData,
          ] = await Promise.all([
            getApiData<AdminMetrics>("/api/admin/dashboard"),
            getApiData<Developer[]>("/api/admin/developers"),
            getApiData<{ items: Property[] }>("/api/admin/properties?limit=100"),
            getApiData<Project[]>("/api/admin/projects"),
            getApiData<{ items: AdminEnquiryItem[] }>("/api/admin/enquiries?limit=100"),
            getApiData<AdminVisitItem[]>("/api/visits"),
            getApiData<{ items: AdminUserItem[] }>("/api/admin/users?limit=100"),
            getApiData<{ items: ContactMessage[] }>("/api/admin/contact-messages"),
            getApiData<CmsBanner[]>("/api/admin/cms/banners"),
            getApiData<ReviewItem[]>("/api/admin/cms/reviews"),
            getApiData<BlogPost[]>("/api/admin/cms/blogs"),
            getApiData<SeoConfig[]>("/api/admin/cms/seo"),
          ]);
          if (!active) return;
          setMetrics(adminData);
          setDevelopers(devData);
          setAdminProperties(propData.items);
          setProjects(projData);
          setAdminEnquiries(leadData.items);
          setVisits(visitAdminData);
          setUsers(userData.items);
          setContactMessages(contactData.items);
          setBanners(bannerData);
          setReviews(reviewData);
          setBlogs(blogData);
          setSeoConfigs(seoData);
        } else {
          if (["OWNER", "AGENT", "DEVELOPER"].includes(profileData.role)) {
            const listingData = await getApiData<Property[]>("/api/properties/mine");
            if (active) setProperties(listingData);
          }
          if (profileData.role === "DEVELOPER") {
            const projMine = await getApiData<Project[]>("/api/projects/mine");
            if (active) setMyProjects(projMine);
          }
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your dashboard.");
      } finally {
        if (active) setLoadedVersion(reloadVersion);
      }
    }

    void loadAccount();
    return () => {
      active = false;
    };
  }, [router, reloadVersion]);

  const loading = loadedVersion !== reloadVersion;

  const tabs = useMemo<Tab[]>(() => {
    if (!user) return ["Overview"];
    if (isAdmin(user.role)) {
      return [
        "Overview",
        "Developers",
        "Properties",
        "Projects",
        "Leads & Visits",
        "Users",
        "Content & SEO",
        "Contact messages",
        "Profile",
      ];
    }
    const base: Tab[] = [
      "Overview",
      "Saved",
      "Saved Searches",
      "Recently Viewed",
      "Enquiries",
      "Visits",
      "Notifications",
      "Profile",
    ];
    if (user.role === "DEVELOPER") base.splice(1, 0, "Listings", "My Projects");
    else if (user.role === "OWNER" || user.role === "AGENT") base.splice(1, 0, "Listings");
    return base;
  }, [user]);

  const stats = useMemo(() => {
    if (user && isAdmin(user.role) && metrics) {
      return [
        ["Total Properties", metrics.totalProperties],
        ["Active Listings", metrics.activeListings],
        ["Pending Approvals", metrics.pendingApprovals],
        ["Rejected Listings", metrics.rejectedListings],
        ["Total Developers", metrics.totalDevelopers],
        ["Total Projects", metrics.totalProjects],
        ["Registered Users", metrics.totalUsers],
        ["Total Agents", metrics.totalAgents],
        ["Total Enquiries", metrics.totalEnquiries],
        ["Total Site Visits", metrics.totalSiteVisits],
      ];
    }
    const seller = user && ["OWNER", "AGENT", "DEVELOPER"].includes(user.role);
    return seller
      ? [
          ["Your Listings", properties.length],
          ["Published Listings", properties.filter((p) => p.status === "PUBLISHED").length],
          ["Saved Properties", favourites.length],
          ["Total Views", properties.reduce((sum, p) => sum + p.viewCount, 0)],
        ]
      : [
          ["Saved Properties", favourites.length],
          ["Saved Searches", savedSearches.length],
          ["My Enquiries", enquiries.length],
          ["Scheduled Visits", visits.filter((v) => ["APPROVED", "SCHEDULED"].includes(v.status)).length],
        ];
  }, [user, metrics, properties, favourites, savedSearches, enquiries, visits]);

  async function mutate(path: string, method: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await apiFetch(path, {
        method,
        ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      const result = (await response.json()) as { data?: unknown; error?: string };
      if (!response.ok) throw new Error(result.error ?? "The operation could not be completed.");
      setMessage("Changes saved.");
      setReloadVersion((version) => version + 1);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The operation could not be completed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function signOut(): Promise<void> {
    try {
      await logout();
    } finally {
      router.replace("/");
    }
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await mutate("/api/profile", "PUT", {
      name: form.get("name"),
      phone: form.get("phone") || null,
      bio: form.get("bio") || null,
      address: form.get("address") || null,
    });
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== form.get("confirmPassword")) {
      setError("New passwords do not match.");
      return;
    }
    const changed = await mutate("/api/auth/change-password", "POST", {
      currentPassword: form.get("currentPassword"),
      newPassword,
    });
    if (changed) formElement.reset();
  }

  function tabIcon(tab: Tab) {
    switch (tab) {
      case "Overview":
        return LayoutDashboard;
      case "Developers":
        return Shield;
      case "Projects":
      case "My Projects":
        return FolderKanban;
      case "Saved":
        return Heart;
      case "Saved Searches":
        return Bookmark;
      case "Recently Viewed":
        return Eye;
      case "Enquiries":
      case "Leads & Visits":
        return MessageSquare;
      case "Users":
        return Users;
      case "Notifications":
        return Bell;
      case "Content & SEO":
        return FileText;
      case "Profile":
        return User;
      default:
        return ListChecks;
    }
  }

  if (loading && !user) return <main className="grid min-h-screen place-items-center bg-[#f4f7fa]">Loading dashboard...</main>;
  if (!user) return <main className="grid min-h-screen place-items-center bg-[#f4f7fa]">Redirecting to login...</main>;

  return (
    <main className="min-h-screen bg-[#f4f7fa]">
      <header className="bg-[#171815] text-white shadow-md">
        <div className="mx-auto flex h-20 w-[min(1320px,calc(100%-36px))] items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center border border-[#b8a16a] text-[#d6c79d]">
              <Building2 size={20} />
            </span>
            <span className="text-lg font-bold tracking-[0.14em]">ESTATEHUB ELITE</span>
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#d6c79d] sm:inline">
              {user.name} · {user.role.replaceAll("_", " ")}
            </span>
            <Link href="/search" className="hidden text-xs font-bold uppercase tracking-wider text-white/80 hover:text-white md:inline">
              Browse Listings
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-2 text-xs font-bold hover:bg-white/10"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-[min(1320px,calc(100%-36px))] gap-6 py-8 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <nav className="space-y-1" aria-label="Dashboard navigation">
            {tabs.map((tab) => {
              const Icon = tabIcon(tab);
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  aria-current={activeTab === tab ? "page" : undefined}
                  className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-bold transition ${
                    activeTab === tab ? "bg-emerald-50 text-[#087f5b]" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={16} />
                  <span>{tab}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-bold text-slate-900">
                {activeTab === "Overview" ? `Welcome back, ${user.name}` : activeTab}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {isAdmin(user.role)
                  ? "Enterprise control center for developers, projects, listings, leads, users, and SEO content."
                  : "Manage your saved homes, searches, enquiries, site visits, and property listings."}
              </p>
            </div>
            {["OWNER", "AGENT", "DEVELOPER", "ADMIN", "SUPER_ADMIN"].includes(user.role) && (
              <Link href="/post-property" className="rounded-xl bg-[#087f5b] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
                + Post a Property
              </Link>
            )}
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}

          {activeTab === "Overview" && (
            <>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {stats.map(([title, value]) => (
                  <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</p>
                    <p className="mt-2 font-serif text-3xl font-bold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-bold text-slate-900">Recent Notifications &amp; Activity</h2>
                <div className="mt-4 space-y-2.5">
                  {notifications.slice(0, 6).map((n) => (
                    <div key={n.id} className="rounded-xl bg-slate-50 p-4 text-xs">
                      <strong className="text-slate-900">{n.title}</strong>
                      <p className="mt-1 text-slate-600">{n.body}</p>
                      <span className="mt-1.5 block text-[11px] text-slate-400">{formatDate(n.createdAt)}</span>
                    </div>
                  ))}
                  {!notifications.length && <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No recent activity yet.</p>}
                </div>
              </div>
            </>
          )}

          {/* SELLER LISTINGS */}
          {activeTab === "Listings" && (
            <div className="mt-6 space-y-3">
              {properties.map((property) => (
                <article key={property.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link href={`/property/${property.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                        {property.title}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {property.locality}, {property.city} · {formatInrPrice(property.price)} · {property.viewCount} views
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold">
                        {property.status.replaceAll("_", " ")}
                      </span>
                      <Link href={`/post-property?edit=${property.slug}`} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">
                        Edit
                      </Link>
                      {property.status === "PUBLISHED" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            void mutate(`/api/properties/${property.id}/availability`, "PATCH", {
                              status: property.transactionType === "RENT" ? "RENTED" : "SOLD",
                            })
                          }
                          className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                        >
                          Mark {property.transactionType === "RENT" ? "Rented" : "Sold"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
              {!properties.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">You have not submitted any property listings yet.</p>}
            </div>
          )}

          {/* DEVELOPER ROLE PROJECTS */}
          {activeTab === "My Projects" && (
            <div className="mt-6 space-y-3">
              {myProjects.map((proj) => (
                <article key={proj.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <Link href={`/projects/${proj.slug}`} className="font-bold hover:text-[#087f5b]">{proj.name}</Link>
                  <p className="mt-1 text-xs text-slate-500">{proj.locality}, {proj.city} · {formatConstructionStatus(proj.constructionStatus)}</p>
                </article>
              ))}
              {!myProjects.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No projects assigned to your developer representative account yet.</p>}
            </div>
          )}

          {/* SAVED PROPERTIES */}
          {activeTab === "Saved" && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {favourites.map((property) => (
                <article key={property.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <Link href={`/property/${property.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                    {property.title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">{property.locality}, {property.city} · {formatInrPrice(property.price)}</p>
                  <button
                    disabled={busy}
                    onClick={() => void mutate(`/api/favourites/${property.id}`, "DELETE")}
                    className="mt-3 text-xs font-bold text-rose-700"
                  >
                    Remove from saved
                  </button>
                </article>
              ))}
              {!favourites.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Saved properties will appear here.</p>}
            </div>
          )}

          {/* SAVED SEARCHES */}
          {activeTab === "Saved Searches" && (
            <div className="mt-6 space-y-3">
              {savedSearches.map((search) => {
                const qs = new URLSearchParams(
                  Object.entries(search.queryParams ?? {}).map(([k, v]) => [k, String(v)]),
                ).toString();
                return (
                  <article key={search.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5 shadow-sm">
                    <div>
                      <Link href={`/search${qs ? `?${qs}` : ""}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                        {search.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">Alerts: {search.alertFrequency} · Saved {formatDate(search.createdAt)}</p>
                    </div>
                    <div className="flex gap-3">
                      <Link href={`/search${qs ? `?${qs}` : ""}`} className="rounded-lg border px-3 py-1.5 text-xs font-bold">
                        Run Search
                      </Link>
                      <button
                        disabled={busy}
                        onClick={() => void mutate(`/api/saved-searches/${search.id}`, "DELETE")}
                        className="text-xs font-bold text-rose-700"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
              {!savedSearches.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Save any filter combination on the Search page to track it here.</p>}
            </div>
          )}

          {/* RECENTLY VIEWED */}
          {activeTab === "Recently Viewed" && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {recentlyViewed.map((property) => (
                <article key={property.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <Link href={`/property/${property.slug}`} className="font-bold text-slate-900 hover:text-[#087f5b]">
                    {property.title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {property.locality}, {property.city} · {formatInrPrice(property.price)}
                  </p>
                  {property.viewedAt && <p className="mt-2 text-[11px] text-slate-400">Viewed {formatDate(property.viewedAt)}</p>}
                </article>
              ))}
              {!recentlyViewed.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Properties you view while signed in appear here.</p>}
            </div>
          )}

          {/* USER ENQUIRIES */}
          {activeTab === "Enquiries" && (
            <div className="mt-6 space-y-3">
              {enquiries.map((enquiry) => (
                <article key={enquiry.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h2 className="font-bold text-slate-900">
                        {enquiry.property?.title ?? enquiry.project?.name ?? enquiry.developer?.name ?? "Enquiry"}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">{enquiry.enquiryType} · {formatDate(enquiry.createdAt)}</p>
                      <p className="mt-2 text-sm text-slate-700">{enquiry.message}</p>
                    </div>
                    <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold">
                      {enquiry.status.replaceAll("_", " ")}
                    </span>
                  </div>
                </article>
              ))}
              {!enquiries.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No enquiries submitted yet.</p>}
            </div>
          )}

          {/* USER VISITS */}
          {activeTab === "Visits" && (
            <div className="mt-6 space-y-3">
              {visits.map((visit) => (
                <article key={visit.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5 shadow-sm">
                  <div>
                    <Link href={`/property/${visit.property.slug}`} className="font-bold text-slate-900">{visit.property.title}</Link>
                    <p className="mt-1 text-xs text-slate-500">{formatDate(visit.date)} · {visit.timeSlot}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold">{visit.status}</span>
                    {!["COMPLETED", "CANCELLED", "REJECTED"].includes(visit.status) && (
                      <button disabled={busy} onClick={() => void mutate(`/api/visits/${visit.id}`, "DELETE")} className="text-xs font-bold text-rose-700">
                        Cancel
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!visits.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No site visits scheduled yet.</p>}
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === "Notifications" && (
            <div className="mt-6 space-y-3">
              {notifications.some((n) => !n.read) && (
                <button
                  disabled={busy}
                  onClick={() => void mutate("/api/notifications/read-all", "PATCH", {})}
                  className="rounded-lg border bg-white px-4 py-2 text-xs font-bold text-[#087f5b]"
                >
                  Mark all as read
                </button>
              )}
              {notifications.map((n) => (
                <article key={n.id} className={`rounded-xl border bg-white p-5 shadow-sm ${n.read ? "opacity-70" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-bold">{n.title}</h2>
                      <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                      <p className="mt-1.5 text-xs text-slate-400">{formatDate(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <button disabled={busy} onClick={() => void mutate(`/api/notifications/${n.id}/read`, "PATCH", {})} className="text-xs font-bold text-[#087f5b]">
                        Mark read
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!notifications.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">You have no notifications.</p>}
            </div>
          )}

          {/* ADMIN MODULES A-F */}
          {activeTab === "Developers" && <AdminDevelopersModule developers={developers} busy={busy} mutate={mutate} />}
          {activeTab === "Properties" && <AdminPropertiesModule properties={adminProperties} busy={busy} mutate={mutate} />}
          {activeTab === "Projects" && <AdminProjectsModule projects={projects} developers={developers} busy={busy} mutate={mutate} />}
          {activeTab === "Leads & Visits" && <AdminEnquiriesModule enquiries={adminEnquiries} visits={visits} staffUsers={users} busy={busy} mutate={mutate} />}
          {activeTab === "Users" && <AdminUsersModule users={users} currentUserRole={user.role} busy={busy} mutate={mutate} />}
          {activeTab === "Content & SEO" && (
            <AdminContentModule banners={banners} reviews={reviews} blogs={blogs} seoConfigs={seoConfigs} busy={busy} mutate={mutate} />
          )}

          {activeTab === "Contact messages" && (
            <div className="mt-6 space-y-3">
              {contactMessages.map((contact) => (
                <article key={contact.id} className="rounded-xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h2 className="font-bold">{contact.subject || "Contact request"}</h2>
                      <p className="text-xs text-slate-500">{contact.name} · {contact.email} · {formatDate(contact.createdAt)}</p>
                      <p className="mt-2 text-sm">{contact.message}</p>
                    </div>
                    <select
                      aria-label={`Contact status ${contact.id}`}
                      defaultValue={contact.status}
                      disabled={busy}
                      onChange={(e) => void mutate(`/api/admin/contact-messages/${contact.id}/status`, "PATCH", { status: e.target.value })}
                      className="h-9 rounded-lg border px-3 text-xs font-semibold"
                    >
                      <option>NEW</option>
                      <option>CONTACTED</option>
                      <option>RESOLVED</option>
                      <option>CLOSED</option>
                    </select>
                  </div>
                </article>
              ))}
              {!contactMessages.length && <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No contact messages yet.</p>}
            </div>
          )}

          {/* PROFILE & PASSWORD */}
          {activeTab === "Profile" && (
            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <form onSubmit={saveProfile} className="rounded-2xl border bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold">Profile Details</h2>
                <p className="mt-1 text-xs text-slate-500">Email verification: {profile?.emailVerified ? "Verified" : "Not verified"}</p>
                <label className="mt-4 block text-xs font-bold">Full Name<input name="name" required minLength={2} defaultValue={profile?.name} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">Email<input disabled value={profile?.email ?? ""} className="mt-1.5 h-10 w-full rounded-lg border bg-slate-50 px-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">Phone<input name="phone" defaultValue={profile?.phone ?? ""} className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">Address<textarea name="address" defaultValue={profile?.profile?.address ?? ""} className="mt-1.5 min-h-20 w-full rounded-lg border p-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">Bio<textarea name="bio" defaultValue={profile?.profile?.bio ?? ""} className="mt-1.5 min-h-20 w-full rounded-lg border p-3 text-sm font-normal" /></label>
                <button disabled={busy} className="mt-5 rounded-lg bg-[#087f5b] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60">Save Profile</button>
              </form>

              <form onSubmit={changePassword} className="h-fit rounded-2xl border bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold">Change Password</h2>
                <label className="mt-4 block text-xs font-bold">Current Password<input name="currentPassword" type="password" autoComplete="current-password" required className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">New Password (min 12 chars)<input name="newPassword" type="password" autoComplete="new-password" minLength={12} required className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
                <label className="mt-3 block text-xs font-bold">Confirm New Password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm font-normal" /></label>
                <button disabled={busy} className="mt-5 rounded-lg bg-[#171815] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60">Update Password</button>
              </form>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
