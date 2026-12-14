import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { DeveloperProfileClient } from "./DeveloperProfileClient";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

async function getCachedDeveloperMeta(slug: string) {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(`${apiUrl}/api/developers/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        name: string;
        slug: string;
        headquarters: string;
        primarySegment: string;
        description: string;
        fy26SalesBookings?: { value: string } | null;
      };
    };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps<"/developers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const dev = await getCachedDeveloperMeta(slug);
  if (!dev) {
    return {
      title: "Developer Profile",
      description: "Explore verified real estate developer profiles, projects, and financial disclosures.",
      alternates: { canonical: `/developers/${slug}` },
    };
  }
  const bookingsNote = dev.fy26SalesBookings ? ` FY26 company-reported sales bookings: ${dev.fy26SalesBookings.value}.` : "";
  return {
    title: `${dev.name} (${dev.headquarters}) — Projects, Overview & FY26 Bookings`,
    description: `${dev.name} (${dev.primarySegment}), headquartered in ${dev.headquarters}.${bookingsNote} ${dev.description}`.slice(
      0,
      160,
    ),
    alternates: {
      canonical: `/developers/${dev.slug}`,
    },
    openGraph: {
      title: `${dev.name} | India's Leading Real Estate Developers`,
      description: dev.description,
      url: `/developers/${dev.slug}`,
    },
  };
}

async function DynamicConnection() {
  await connection();
  return null;
}

export default function DeveloperProfilePage() {
  return (
    <>
      <Suspense fallback={null}>
        <DynamicConnection />
      </Suspense>
      <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#fbfaf7]">Loading developer profile...</main>}>
        <DeveloperProfileClient />
      </Suspense>
    </>
  );
}
