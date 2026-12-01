"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Search,
  Clock,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Tag,
  PenTool,
  CheckCircle2,
  Filter,
} from "lucide-react";
import { KnowledgeArticle, KnowledgeCategory } from "@/types/database";

export default function KnowledgeHubPage() {
  const [categories, setCategories] = useState<KnowledgeCategory[]>([]);
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        let url = `/api/knowledge`;
        const params = new URLSearchParams();
        if (selectedCategory && selectedCategory !== "all") {
          params.set("category", selectedCategory);
        }
        if (searchQuery.trim()) {
          params.set("q", searchQuery.trim());
        }
        if (params.toString()) {
          url += `?${params.toString()}`;
        }

        const res = await fetch(url);
        const data = await res.json();
        if (res.ok && data.success) {
          if (data.categories) setCategories(data.categories);
          setArticles(data.articles || []);
        }
      } catch (err) {
        console.error("Knowledge Hub load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [selectedCategory, searchQuery]);

  const featuredArticle = articles.find((a) => a.is_featured) || articles[0];
  const regularArticles = articles.filter((a) => a.id !== featuredArticle?.id);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      {/* Hero Header */}
      <section className="bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-6">
            <BookOpen className="w-4 h-4 text-blue-400" />
            <span>Academic Research Editorial & Insights</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-6">
            STARSKY Knowledge Hub
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed mb-8">
            Peer-reviewed guides, frontier methodologies, paper publishing roadmaps, and doctoral
            insights authored by verified researchers across 12 disciplines.
          </p>

          {/* Search Bar */}
          <div className="max-w-xl mx-auto relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search research topics, algorithms, methodologies, or authors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-slate-800/90 text-white placeholder-slate-400 border border-slate-700 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-lg"
            />
          </div>
        </div>
      </section>

      {/* Category Pills Bar */}
      <section className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 overflow-x-auto scrollbar-none flex items-center gap-2">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === "all"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Disciplines
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat.slug
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Curating peer-reviewed articles...</p>
          </div>
        ) : (
          <>
            {/* Featured Article Card */}
            {featuredArticle && !searchQuery && selectedCategory === "all" && (
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden mb-12 hover:shadow-md transition-shadow">
                <div className="p-8 sm:p-10 flex flex-col md:flex-row gap-8 items-start justify-between">
                  <div className="space-y-4 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
                        Featured Research Article
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        {featuredArticle.reading_time_minutes} min read
                      </span>
                    </div>

                    <Link
                      href={`/knowledge-hub/${featuredArticle.slug}`}
                      className="block text-2xl sm:text-3xl font-extrabold text-slate-900 hover:text-blue-600 transition-colors leading-tight"
                    >
                      {featuredArticle.title}
                    </Link>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {featuredArticle.excerpt}
                    </p>

                    <div className="flex items-center gap-3 pt-2">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs">
                        {featuredArticle.author_name[0]}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {featuredArticle.author_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {featuredArticle.author_title}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="w-full md:w-auto shrink-0 self-end">
                    <Link
                      href={`/knowledge-hub/${featuredArticle.slug}`}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition-colors w-full md:w-auto justify-center"
                    >
                      <span>Read Complete Guide</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Main Articles Grid & Sidebar Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              {/* Articles Column */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedCategory === "all" ? "Latest Published Articles" : "Discipline Articles"} (
                    {articles.length})
                  </h2>
                </div>

                {articles.length === 0 ? (
                  <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center">
                    <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="text-base font-bold text-slate-900 mb-1">No articles found</h3>
                    <p className="text-xs text-slate-500 mb-4">
                      Try adjusting your search terms or selecting a different academic discipline.
                    </p>
                    <button
                      onClick={() => {
                        setSelectedCategory("all");
                        setSearchQuery("");
                      }}
                      className="text-xs text-blue-600 font-semibold hover:underline"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {(searchQuery || selectedCategory !== "all"
                      ? articles
                      : regularArticles
                    ).map((art) => (
                      <article
                        key={art.id}
                        className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-3 mb-4">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold text-[11px]">
                              {art.category_slug.replace(/-/g, " ").toUpperCase()}
                            </span>
                            <span className="text-slate-400 flex items-center gap-1 font-medium">
                              <Clock className="w-3 h-3" />
                              {art.reading_time_minutes} min read
                            </span>
                          </div>

                          <Link
                            href={`/knowledge-hub/${art.slug}`}
                            className="block text-lg font-bold text-slate-900 hover:text-blue-600 transition-colors leading-snug"
                          >
                            {art.title}
                          </Link>

                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {art.excerpt}
                          </p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {art.tags.map((tag, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{art.author_name}</span>
                            <span className="text-slate-500 block text-[11px]">
                              {art.author_title}
                            </span>
                          </div>
                          <Link
                            href={`/knowledge-hub/${art.slug}`}
                            className="text-blue-600 hover:underline font-semibold flex items-center gap-1 text-xs"
                          >
                            <span>Read Article</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Sidebar */}
              <div className="space-y-8">
                {/* Academic Categories Box */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
                    <Filter className="w-4 h-4 text-blue-600" />
                    <span>Academic Disciplines</span>
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {categories.map((cat) => (
                      <button
                        key={cat.slug}
                        onClick={() => setSelectedCategory(cat.slug)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors ${
                          selectedCategory === cat.slug
                            ? "bg-blue-50 font-bold text-blue-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate pr-2">{cat.name}</span>
                        <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-[10px]">
                          {cat.articles_count || 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Contribute Box */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 p-6 rounded-2xl shadow-xs text-xs">
                  <div className="p-2 w-fit rounded-lg bg-blue-600 text-white mb-3">
                    <PenTool className="w-4 h-4" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm mb-2">
                    Contribute to Knowledge Hub
                  </h4>
                  <p className="text-slate-600 leading-relaxed mb-4">
                    Are you a doctoral researcher or faculty member with insights on experimental
                    design, paper writing, or open-source scientific tools?
                  </p>
                  <Link
                    href="/dashboard/scholar"
                    className="inline-block px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-xs transition-colors"
                  >
                    Submit an Article Draft
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
