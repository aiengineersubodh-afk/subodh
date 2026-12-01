"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Sparkles,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Filter,
  GraduationCap,
  Layers,
  Search,
  Share2,
  Star,
  Users,
  X,
} from "lucide-react";
import { SuccessStory } from "@/types/database";

export default function SuccessStoriesPage() {
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeStory, setActiveStory] = useState<SuccessStory | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadStories() {
      try {
        setLoading(true);
        const res = await fetch("/api/success-stories");
        const data = await res.json();
        if (res.ok && data.success) {
          setStories(data.stories || []);
        }
      } catch (err) {
        console.error("Failed to load success stories:", err);
      } finally {
        setLoading(false);
      }
    }
    loadStories();
  }, []);

  const domains = [
    "all",
    "Engineering & Computer Science",
    "Life Sciences & Clinical Medicine",
    "Physical Sciences & Quantum",
    "Management & Economics",
    "Interdisciplinary Research Hub",
  ];

  const filteredStories = stories.filter((story) => {
    const matchesDomain =
      selectedDomain === "all" ||
      story.academic_domain.toLowerCase().includes(selectedDomain.toLowerCase());
    const matchesSearch =
      searchQuery === "" ||
      story.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      story.person_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      story.institution_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      story.achievement.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const handleShare = (story: SuccessStory) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(
        `${window.location.origin}/success-stories#${story.slug}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#202124]">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#18191B] via-[#222326] to-[#18191B] text-white py-20 px-4 sm:px-6 lg:px-8 border-b border-[#33353A]">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:24px_24px]" />
        
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-6">
            <Trophy className="w-4 h-4 text-blue-400" />
            <span>Academic Impact & Mentorship Journeys</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            Research Collaborations That Shaped Careers
          </h1>

          <p className="text-base sm:text-lg text-gray-300 max-w-3xl mx-auto leading-relaxed mb-8">
            Explore verified journeys of students discovering first-author publications, doctoral
            scholars accelerating breakthrough dissertations, and premier institutions scaling
            accredited undergraduate research pipelines.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-gray-400">
            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Peer-Reviewed Co-Authorships</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Doctoral Mentorship Placements</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Campus Laboratory Deployments</span>
            </div>
          </div>
        </div>
      </section>

      {/* Demonstration Record Disclaimer Banner */}
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-xs text-amber-900">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0">
              Sample Case Studies
            </span>
            <span className="leading-relaxed">
              * Note: Stories presented here represent illustrative academic case studies showcasing
              STARSKY mentorship, milestone tracking, and publication workflows. Names and achievements
              are provided for platform demonstration.
            </span>
          </div>
        </div>
      </div>

      {/* 2. Filters & Search Controls */}
      <section className="py-8 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
          {/* Domain Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {domains.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setSelectedDomain(dom)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedDomain === dom
                    ? "bg-[#2563EB] text-white shadow-xs"
                    : "bg-white border border-[#E5E7EB] text-[#666666] hover:text-[#202124] hover:bg-gray-50"
                }`}
              >
                {dom === "all" ? "All Domains" : dom}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[260px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by topic, student, institute..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-[#E5E7EB] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>
      </section>

      {/* 3. Stories Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 border-4 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-[#666666] font-medium">Loading research success journeys...</p>
          </div>
        ) : filteredStories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center max-w-lg mx-auto my-12">
            <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#202124] mb-1">No Matching Stories Found</h3>
            <p className="text-xs text-[#666666] mb-6">
              Try adjusting your domain filter or search keywords to view other case studies.
            </p>
            <button
              onClick={() => {
                setSelectedDomain("all");
                setSearchQuery("");
              }}
              className="px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-blue-600 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredStories.map((story) => (
              <article
                key={story.id}
                id={story.slug}
                className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Story Image / Header */}
                  <div className="relative h-48 overflow-hidden bg-gray-100">
                    <img
                      src={
                        story.image_url ||
                        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80"
                      }
                      alt={story.person_name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    {/* Domain Badge */}
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-md bg-blue-600/90 text-white text-[11px] font-semibold backdrop-blur-xs">
                        {story.academic_domain}
                      </span>
                    </div>

                    {/* Person Identity on Image */}
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <h4 className="font-bold text-sm tracking-tight leading-snug">
                        {story.person_name}
                      </h4>
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-200 mt-0.5">
                        <GraduationCap className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                        <span className="truncate">{story.person_role}</span>
                      </div>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5">
                    {story.institution_name && (
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium mb-2.5">
                        <Building2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">{story.institution_name}</span>
                      </div>
                    )}

                    <h3 className="font-bold text-sm text-[#202124] mb-2 leading-snug group-hover:text-[#2563EB] transition-colors">
                      {story.title}
                    </h3>

                    <p className="text-xs text-[#666666] leading-relaxed line-clamp-3 mb-4">
                      {story.summary}
                    </p>

                    {/* Key Outcome / Achievement Highlight */}
                    <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 flex items-start gap-2.5 text-xs text-blue-900">
                      <Trophy className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                          Key Outcome
                        </div>
                        <div className="font-semibold text-[11px] leading-snug mt-0.5">
                          {story.achievement}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-5 pt-0 border-t border-gray-100 mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[11px] text-gray-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{new Date(story.published_at || story.created_at).toLocaleDateString()}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleShare(story)}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-blue-600 hover:border-blue-400 transition-colors"
                      title="Share story link"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveStory(story)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-blue-600 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span>Read Story</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 4. Full Story Modal / Dialog */}
      {activeStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="relative h-44 overflow-hidden bg-gray-900">
              <img
                src={
                  activeStory.image_url ||
                  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80"
                }
                alt={activeStory.person_name}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/40 to-transparent" />
              
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/50 hover:bg-black text-white transition-colors"
                aria-label="Close story"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute bottom-4 left-6 right-6 text-white">
                <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider mb-2 inline-block">
                  {activeStory.academic_domain}
                </span>
                <h2 className="text-lg sm:text-xl font-bold leading-tight">
                  {activeStory.title}
                </h2>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* Profile Bio Bar */}
              <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-gray-100">
                <div>
                  <h4 className="font-bold text-sm text-[#202124]">{activeStory.person_name}</h4>
                  <div className="text-xs text-gray-500 font-medium">{activeStory.person_role}</div>
                </div>
                {activeStory.institution_name && (
                  <div className="text-xs text-blue-700 bg-blue-50 px-3 py-1 rounded-full font-semibold border border-blue-100 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{activeStory.institution_name}</span>
                  </div>
                )}
              </div>

              {/* Achievement Badge Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 flex items-start gap-3">
                <Trophy className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Verified Outcome
                  </div>
                  <div className="text-xs text-blue-950 font-semibold mt-0.5">
                    {activeStory.achievement}
                  </div>
                </div>
              </div>

              {/* Detailed Narrative */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                  The Collaboration Journey
                </h4>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {activeStory.full_story}
                </p>
              </div>

              {/* Call to Action Bar */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3 flex-wrap">
                <Link
                  href="/explore?tab=domains"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>Explore Open Opportunities</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Toast Notification */}
      {copied && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Story link copied to clipboard!</span>
        </div>
      )}
    </div>
  );
}
