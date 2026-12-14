"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { formatDate, resolveMediaUrl } from "@/lib/format";
import type { BlogPost } from "@/lib/types";

function InsightArticleContent() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch(`/api/content/blog/${slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (r.ok) setPost(d.data);
        else setError(d.error ?? "Article not found.");
      })
      .catch(() => {
        if (active) setError("Unable to load article.");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="min-h-screen bg-[#fbfaf7] flex flex-col">
      <Navbar />
      <main className="mx-auto w-[min(860px,calc(100%-36px))] flex-1 py-12">
        <Link href="/insights" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#087f5b]">
          <ArrowLeft size={14} /> Back to Insights
        </Link>
        {!post ? (
          <p className="mt-8 text-slate-600">{error || "Loading article..."}</p>
        ) : (
          <article className="mt-6 rounded-2xl border bg-white p-8 shadow-sm">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#087f5b]">{post.category}</span>
            <h1 className="mt-2 font-serif text-4xl font-semibold text-[#171815]">{post.title}</h1>
            <p className="mt-3 text-xs text-slate-500">
              {post.author?.name ? `By ${post.author.name} · ` : ""}
              {formatDate(post.publishedAt ?? post.createdAt)}
            </p>
            {post.coverImageUrl && (
              <img src={resolveMediaUrl(post.coverImageUrl)} alt={post.title} className="mt-6 h-80 w-full rounded-xl object-cover" />
            )}
            <p className="mt-6 text-base font-medium leading-7 text-slate-700">{post.excerpt}</p>
            <div className="mt-6 whitespace-pre-line text-sm leading-7 text-slate-700">{post.content}</div>
          </article>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function InsightArticlePage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#fbfaf7]">Loading article...</main>}>
      <InsightArticleContent />
    </Suspense>
  );
}
