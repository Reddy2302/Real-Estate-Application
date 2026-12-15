import type { Property } from "./types";

const mediaApiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export function formatInrPrice(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "Price on Request";
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, "")} Lakh`;
  if (amount >= 1000) return `₹${Math.round(amount).toLocaleString("en-IN")}`;
  return `₹${amount}`;
}

export function formatPropertyPrice(property: Pick<Property, "transactionType" | "price" | "monthlyRent">): string {
  if (property.transactionType === "RENT") {
    const rent = property.monthlyRent ?? property.price;
    if (rent >= 100000) return `₹${(rent / 100000).toFixed(2)} Lakh / mo`;
    return `₹${Math.round(rent).toLocaleString("en-IN")} / mo`;
  }
  return formatInrPrice(property.price);
}

export function formatPricePerSqft(price: number | null | undefined, area: number | null | undefined): string | null {
  if (!price || !area || area <= 0) return null;
  const perSqft = Math.round(price / area);
  return `₹${perSqft.toLocaleString("en-IN")} / sq.ft`;
}

export function formatConstructionStatus(status?: string | null): string {
  if (!status) return "Available";
  switch (status) {
    case "READY_TO_MOVE":
      return "Ready to Move";
    case "UNDER_CONSTRUCTION":
      return "Under Construction";
    case "NEW_LAUNCH":
      return "New Launch";
    case "COMPLETED":
      return "Completed";
    case "AVAILABLE_FOR_PURCHASE":
      return "Available for Purchase";
    default:
      return status.replaceAll("_", " ");
  }
}

export function formatFurnishing(furnishing?: string | null): string {
  if (!furnishing) return "Unfurnished";
  switch (furnishing) {
    case "SEMIFURNISHED":
      return "Semi-Furnished";
    case "FURNISHED":
      return "Fully Furnished";
    default:
      return "Unfurnished";
  }
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("/uploads/")) return `${mediaApiBaseUrl}${url}`;
  return url;
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
