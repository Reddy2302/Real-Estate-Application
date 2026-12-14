import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/developers`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${siteUrl}/projects`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/search`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/agents`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/insights`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const [devRes, projRes, propRes, blogRes] = await Promise.all([
      fetch(`${apiUrl}/api/developers?limit=50`),
      fetch(`${apiUrl}/api/projects?limit=50`),
      fetch(`${apiUrl}/api/properties?limit=50`),
      fetch(`${apiUrl}/api/content/blog`),
    ]);

    if (devRes.ok) {
      const devJson = (await devRes.json()) as { data?: { items?: Array<{ slug: string; updatedAt?: string }> } };
      for (const dev of devJson.data?.items ?? []) {
        entries.push({
          url: `${siteUrl}/developers/${dev.slug}`,
          lastModified: dev.updatedAt ? new Date(dev.updatedAt) : now,
          changeFrequency: "weekly",
          priority: 0.9,
        });
      }
    }

    if (projRes.ok) {
      const projJson = (await projRes.json()) as { data?: { items?: Array<{ slug: string; updatedAt?: string }> } };
      for (const proj of projJson.data?.items ?? []) {
        entries.push({
          url: `${siteUrl}/projects/${proj.slug}`,
          lastModified: proj.updatedAt ? new Date(proj.updatedAt) : now,
          changeFrequency: "weekly",
          priority: 0.85,
        });
      }
    }

    if (propRes.ok) {
      const propJson = (await propRes.json()) as { data?: { items?: Array<{ slug: string; updatedAt?: string }> } };
      for (const prop of propJson.data?.items ?? []) {
        entries.push({
          url: `${siteUrl}/property/${prop.slug}`,
          lastModified: prop.updatedAt ? new Date(prop.updatedAt) : now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
    }

    if (blogRes.ok) {
      const blogJson = (await blogRes.json()) as { data?: Array<{ slug: string; updatedAt?: string; createdAt?: string }> };
      for (const post of blogJson.data ?? []) {
        entries.push({
          url: `${siteUrl}/insights/${post.slug}`,
          lastModified: post.updatedAt ? new Date(post.updatedAt) : now,
          changeFrequency: "monthly",
          priority: 0.65,
        });
      }
    }
  } catch {
    // Fallback cleanly to core static routes if API is offline during isolated static build
  }

  return entries;
}
