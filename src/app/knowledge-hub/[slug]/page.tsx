"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  ArrowLeft,
  Share2,
  Calendar,
  Eye,
  CheckCircle2,
  ExternalLink,
  Tag,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { KnowledgeArticle } from "@/types/database";

export default function KnowledgeArticlePage() {
  const params = useParams();
  const slug = params.slug as string;

  const [article, setArticle] = useState<KnowledgeArticle | null>(null);
  const [related, setRelated] = useState<KnowledgeArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadArticle() {
      try {
        setLoading(true);
        const res = await fetch(`/api/knowledge?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (res.ok && data.success) {
          setArticle(data.article);
          setRelated(data.related || []);
        }
      } catch (err) {
        console.error("Failed to load article:", err);
      } finally {
        setLoading(false);
      }
    }
    if (slug) {
      loadArticle();
    }
  }, [slug]);

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 font-medium">Loading peer-reviewed article...</p>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900 mb-1">Article Not Found</h2>
          <p className="text-xs text-slate-500 mb-6">
            We couldn't locate the requested article. It may have been archived or moved.
          </p>
          <Link
            href="/knowledge-hub"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Back to Knowledge Hub
          </Link>
        </div>
      </div>
    );
  }

  // Basic markdown renderer for headers, bold, lists, and paragraphs
  const renderContent = (content: string) => {
    const paragraphs = content.split(/\n\s*\n/);
    return paragraphs.map((block, idx) => {
      const trimmed = block.trim();

      if (trimmed.startsWith("### ")) {
        return (
          <h3 key={idx} className="text-lg font-bold text-slate-900 mt-6 mb-2">
            {trimmed.replace(/^### /, "")}
          </h3>
        );
      }

      if (trimmed.startsWith("## ")) {
        return (
          <h2 key={idx} className="text-xl sm:text-2xl font-bold text-slate-900 mt-8 mb-3">
            {trimmed.replace(/^## /, "")}
          </h2>
        );
      }

      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed.split(/\n/).map((l) => l.replace(/^[-*]\s*/, ""));
        return (
          <ul key={idx} className="list-disc list-inside space-y-1.5 my-3 text-slate-700 text-sm leading-relaxed">
            {items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        );
      }

      return (
        <p key={idx} className="text-slate-700 text-sm sm:text-base leading-relaxed my-4">
          {trimmed}
        </p>
      );
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      {/* Breadcrumb Navigation */}
      <div className="bg-white border-b border-slate-200 py-3.5 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 truncate">
            <Link href="/" className="hover:text-blue-600">Home</Link>
            <span>/</span>
            <Link href="/knowledge-hub" className="hover:text-blue-600">Knowledge Hub</Link>
            <span>/</span>
            <span className="text-slate-800 font-semibold truncate">{article.title}</span>
          </div>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors shrink-0 ml-4"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copied ? "Link Copied!" : "Share"}</span>
          </button>
        </div>
      </div>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {/* Article Header Card */}
        <div className="bg-white p-8 sm:p-12 rounded-3xl border border-slate-200/90 shadow-sm mb-10">
          <div className="flex items-center gap-3 text-xs mb-4">
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-100 uppercase tracking-wide text-[10px]">
              {article.category_slug.replace(/-/g, " ")}
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {article.reading_time_minutes} min read
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {article.views_count || 1} views
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6">
            {article.title}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed italic border-l-4 border-blue-600 pl-4 mb-8">
            {article.excerpt}
          </p>

          {/* Author Card */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-6 flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                {article.author_name[0]}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <span>{article.author_name}</span>
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-xs text-slate-500">{article.author_title}</div>
              </div>
            </div>

            {article.author_profile_id && (
              <Link
                href={`/passport/${article.author_profile_id}`}
                className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
              >
                <span>Author Research Passport</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>

        {/* Article Body */}
        <div className="bg-white p-8 sm:p-12 rounded-3xl border border-slate-200/90 shadow-sm mb-12">
          <div className="prose prose-slate max-w-none">
            {renderContent(article.content)}
          </div>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap gap-2 items-center">
              <span className="text-xs font-semibold text-slate-400 mr-2 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" />
                Index Tags:
              </span>
              {article.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Related Articles in Category */}
        {related.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Related Articles in {article.category_slug.replace(/-/g, " ")}
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {related.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/knowledge-hub/${rel.slug}`}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow block space-y-2"
                >
                  <div className="text-[11px] font-semibold text-blue-600">
                    {rel.reading_time_minutes} min read
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm leading-snug hover:text-blue-600 transition-colors">
                    {rel.title}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2">{rel.excerpt}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
