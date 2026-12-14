import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { ProjectDetailsClient } from "./ProjectDetailsClient";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

async function getCachedProjectMeta(slug: string) {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(`${apiUrl}/api/projects/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        name: string;
        slug: string;
        city: string;
        locality: string;
        description: string;
        developer: { name: string };
      };
    };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getCachedProjectMeta(slug);
  if (!project) {
    return {
      title: "Project Details",
      alternates: { canonical: `/projects/${slug}` },
    };
  }
  return {
    title: `${project.name} by ${project.developer.name} — ${project.locality}, ${project.city}`,
    description: project.description.slice(0, 160),
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: `${project.name} by ${project.developer.name}`,
      description: project.description.slice(0, 160),
      url: `/projects/${project.slug}`,
    },
  };
}

async function DynamicConnection() {
  await connection();
  return null;
}

export default function ProjectDetailsPage() {
  return (
    <>
      <Suspense fallback={null}>
        <DynamicConnection />
      </Suspense>
      <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#fbfaf7]">Loading project...</main>}>
        <ProjectDetailsClient />
      </Suspense>
    </>
  );
}
