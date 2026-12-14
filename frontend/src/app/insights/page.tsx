"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { formatDate, resolveMediaUrl } from "@/lib/format";
import type { BlogPost } from "@/lib/types";

export default function InsightsPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch("/api/content/blog")
      .then(async (r) => {
        if (!r.ok || !active) return;
        const d = await r.json();
        if (active) setPosts(d.data ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />
      <section className="bg-[#171815] text-white py-14 border-b border-[#d6c79d]/20">
        <div className="mx-auto w-[min(1240px,calc(100%-40px))]">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#d6c79d]">Editorial &amp; Research</p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl">
            Real Estate <em className="text-[#d6c79d]">Market Insights</em>
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75">
            RERA regulatory guides, Indian urban corridor briefings, and luxury residential market analysis curated by our editorial desk.
          </p>
        </div>
      </section>

      <main className="mx-auto w-[min(1240px,calc(100%-40px))] flex-1 py-10">
        {loading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border bg-white" />
            ))}
          </div>
        ) : posts.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                {post.coverImageUrl && (
                  <img src={resolveMediaUrl(post.coverImageUrl)} alt={post.title} className="h-48 w-full object-cover" />
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#087f5b]">
                    <span>{post.category}</span>
                    <span className="text-slate-400">{formatDate(post.publishedAt ?? post.createdAt)}</span>
                  </div>
                  <h2 className="mt-2 font-serif text-xl font-semibold text-[#171815]">
                    <Link href={`/insights/${post.slug}`}>{post.title}</Link>
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">{post.excerpt}</p>
                  <Link href={`/insights/${post.slug}`} className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-[#171815]">
                    Read Article →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border bg-white p-12 text-center">
            <BookOpen size={34} className="mx-auto text-[#9d8954]" />
            <h2 className="mt-3 text-lg font-bold">No published articles yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Administrators can publish market insights and buyer guides from the Content Management module.
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
