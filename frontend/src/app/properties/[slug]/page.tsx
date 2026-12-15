import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { PropertyDetailsClient } from "../../property/[slug]/PropertyDetailsClient";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

async function getCachedPropertyMeta(slug: string) {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(`${apiUrl}/api/properties/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        title: string;
        slug: string;
        description: string;
        locality: string;
        city: string;
        category: string;
        images: string[];
      };
    };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const prop = await getCachedPropertyMeta(slug);
  if (!prop) {
    return {
      title: "Property Details",
      alternates: { canonical: `/properties/${slug}` },
    };
  }
  return {
    title: `${prop.title} — ${prop.locality}, ${prop.city}`,
    description: prop.description.slice(0, 160),
    alternates: { canonical: `/properties/${prop.slug}` },
    openGraph: {
      title: `${prop.title} | ${prop.locality}, ${prop.city}`,
      description: prop.description.slice(0, 160),
      url: `/properties/${prop.slug}`,
      images: prop.images[0] ? [prop.images[0]] : undefined,
    },
  };
}

async function DynamicConnection() {
  await connection();
  return null;
}

export default function PropertiesDetailPage() {
  return (
    <>
      <Suspense fallback={null}>
        <DynamicConnection />
      </Suspense>
      <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f6f7f9]">Loading property...</main>}>
        <PropertyDetailsClient />
      </Suspense>
    </>
  );
}
