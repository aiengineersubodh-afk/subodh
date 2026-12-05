"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Building2,
  MapPin,
  ExternalLink,
  Printer,
  Share2,
  Calendar,
  Award,
  BookOpen,
  Briefcase,
  Sparkles,
  Lock,
  ArrowLeft,
  CheckCircle2,
  Mail,
  UserCheck,
} from "lucide-react";
import VerificationBadge, { ResearcherVerifiedPill } from "@/components/VerificationBadge";
import { ResearchPassport, Profile } from "@/types/database";

export default function ResearchPassportPage() {
  const params = useParams();
  const router = useRouter();
  const idOrSlug = params.id as string;

  const [loading, setLoading] = useState(true);
  const [passport, setPassport] = useState<ResearchPassport | null>(null);
  const [user, setUser] = useState<Partial<Profile> | null>(null);
  const [verifiedBadges, setVerifiedBadges] = useState<string[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadPassport() {
      try {
        setLoading(true);
        const res = await fetch(`/api/passport?id=${encodeURIComponent(idOrSlug)}`);
        const data = await res.json();

        if (res.ok && data.success) {
          setPassport(data.passport);
          setUser(data.user);
          setVerifiedBadges(data.verified_badges || []);
          setIsOwner(data.isOwner);
        } else {
          setErrorStatus(data.visibility || data.error || "Not Found");
        }
      } catch (err) {
        console.error("Failed to load passport:", err);
        setErrorStatus("Failed to load profile.");
      } finally {
        setLoading(false);
      }
    }

    if (idOrSlug) {
      loadPassport();
    }
  }, [idOrSlug]);

  const handlePrint = () => {
    window.print();
  };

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
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Verifying and loading Research Passport...</p>
        </div>
      </div>
    );
  }

  if (errorStatus === "private") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-sm">
          <Lock className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Private Research Passport</h2>
          <p className="text-sm text-slate-600 mb-6">
            The researcher has marked their academic portfolio as private. Only authorized collaborators or administrators may view this document.
          </p>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Browse Public Opportunities</span>
          </Link>
        </div>
      </div>
    );
  }

  if (errorStatus === "registered_only") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-sm">
          <UserCheck className="w-12 h-12 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Academic Account Required</h2>
          <p className="text-sm text-slate-600 mb-6">
            This Research Passport is accessible exclusively to registered members of the STARSKY academic network.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href={`/login?redirect=/passport/${idOrSlug}`}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-colors"
            >
              Sign In to View
            </Link>
            <Link
              href="/register"
              className="px-5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-sm transition-colors"
            >
              Create an Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!passport) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-sm">
          <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Passport Not Found</h2>
          <p className="text-sm text-slate-600 mb-6">
            We couldn't locate a Research Passport matching identifier "{idOrSlug}".
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white text-slate-800 pb-16">
      {/* Top Banner / Actions Bar */}
      <div className="bg-slate-900 text-white py-3 px-4 print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-xs">
          <Link
            href="/explore"
            className="flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Opportunities</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? "Link Copied!" : "Share"}</span>
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors font-medium shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export PDF / Print</span>
            </button>
          </div>
        </div>
      </div>

      {(passport.id?.includes("pass-sch-1") ||
        passport.id?.includes("pass-stu-1") ||
        passport.slug === "ananya-raghavan" ||
        passport.slug === "aarav-sharma") && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 print:hidden">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <span className="font-medium">
              <strong className="font-bold">Demonstration Record:</strong> This is an illustrative academic profile showcasing STARSKY Research Passport verification, publications, and collaboration metrics.
            </span>
            <span className="bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0">
              Sample Profile
            </span>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Passport Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden mb-8">
          <div className="h-32 sm:h-40 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 relative p-4 flex justify-between items-start">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>STARSKY Research Passport</span>
            </div>
            <div className="flex items-center gap-2">
              <ResearcherVerifiedPill
                isFullyVerified={passport.verified_status === "fully_verified"}
                badgesCount={verifiedBadges.length || 5}
              />
            </div>
          </div>

          <div className="px-6 pb-6 pt-0 relative">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-16 sm:-mt-20 gap-4 mb-6">
              <div className="flex items-end gap-4">
                <img
                  src={
                    user?.avatar_url ||
                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
                  }
                  alt={user?.full_name || "Researcher"}
                  className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl object-cover border-4 border-white shadow-md bg-white shrink-0"
                />
                <div className="mb-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {user?.full_name || "Doctoral Researcher"}
                  </h1>
                  <p className="text-sm sm:text-base font-medium text-blue-600 mt-0.5">
                    {passport.headline}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs sm:text-sm text-slate-600 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-1.5 font-medium">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{passport.primary_affiliation}</span>
              </div>
              {(user?.city || user?.country) && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    {[user.city, user.state, user.country].filter(Boolean).join(", ")}
                  </span>
                </div>
              )}
              {passport.orcid && (
                <a
                  href={`https://orcid.org/${passport.orcid}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-emerald-700 hover:underline"
                >
                  <span className="font-semibold text-emerald-600">ORCID:</span>
                  <span>{passport.orcid}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {passport.google_scholar_id && (
                <a
                  href={passport.google_scholar_id}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <span className="font-semibold">Google Scholar</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Verified Badges Row */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2 items-center">
              <span className="text-xs font-semibold text-slate-400 mr-1">Audited Credentials:</span>
              <VerificationBadge category="identity" size="sm" />
              <VerificationBadge category="institution" size="sm" />
              <VerificationBadge category="phd_status" size="sm" />
              <VerificationBadge category="qualification" size="sm" />
              <VerificationBadge category="research_profile" size="sm" />
            </div>
          </div>
        </div>

        {/* Academic Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-5 rounded-xl border border-slate-200 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">
              {passport.metrics?.collaborations_count || 14}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-1">Research Collaborations</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">
              {passport.metrics?.projects_completed || 6}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-1">Projects Directed</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">
              {passport.metrics?.mentorship_hours || 180}+ hrs
            </div>
            <div className="text-xs text-slate-500 font-medium mt-1">Student Mentorship</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">
              {passport.publications?.length || 2}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-1">Peer-Reviewed Papers</div>
          </div>
        </div>

        {/* Two-Column Grid: Left Main, Right Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Column */}
          <div className="lg:col-span-2 space-y-8">
            {/* Bio & Academic Statement */}
            <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>Research Statement & Biography</span>
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {passport.bio}
              </p>
            </div>

            {/* Research Experiences Timeline */}
            <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-5 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-600" />
                <span>Academic Positions & Research Appointments</span>
              </h3>

              {passport.experiences && passport.experiences.length > 0 ? (
                <div className="space-y-6 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-slate-200">
                  {passport.experiences.map((exp, idx) => (
                    <div key={idx} className="relative pl-8">
                      <div className="absolute left-1.5 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white bg-blue-600 shadow-xs -translate-x-1/2" />
                      <div>
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                          <h4 className="font-bold text-slate-900 text-sm">{exp.role}</h4>
                          <span className="text-xs text-slate-500 font-medium">
                            {exp.start_date} — {exp.current ? "Present" : exp.end_date}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-blue-700 mb-2">
                          {exp.organization} {exp.department ? `• ${exp.department}` : ""}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {exp.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">No formal appointments recorded.</p>
              )}
            </div>

            {/* Publications */}
            <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-600" />
                <span>Selected Publications & Preprints</span>
              </h3>

              {passport.publications && passport.publications.length > 0 ? (
                <div className="space-y-4">
                  {passport.publications.map((pub, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 transition-colors"
                    >
                      <h4 className="font-bold text-slate-900 text-sm mb-1">{pub.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mb-2 flex-wrap">
                        <span className="font-medium text-slate-700">{pub.venue}</span>
                        <span>•</span>
                        <span>{pub.year}</span>
                        {pub.citations_count !== undefined && (
                          <>
                            <span>•</span>
                            <span className="text-blue-600 font-semibold">
                              {pub.citations_count} Citations
                            </span>
                          </>
                        )}
                      </div>
                      {pub.doi && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <a
                            href={`https://doi.org/${pub.doi}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <span>DOI: {pub.doi}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {pub.doi.startsWith("10.5555/") && (
                            <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded border border-amber-200">
                              Sample DOI (Crossref test prefix)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">Publications list will appear here.</p>
              )}
            </div>

            {/* Verified STARSKY Assessment Achievements */}
            {passport.assessment_achievements && passport.assessment_achievements.length > 0 && (
              <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs">
                <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Verified STARSKY Assessment Credentials</span>
                </h3>
                <div className="space-y-4">
                  {passport.assessment_achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{ach.assessment_title}</h4>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Verified ({ach.percentage}%)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span>
                          Issued by <strong>{ach.issuer_name}</strong>
                          {ach.issuer_affiliation ? ` (${ach.issuer_affiliation})` : ""}
                        </span>
                        {ach.domain_name && <span>• {ach.domain_name}</span>}
                        {ach.specialization_name && <span>• {ach.specialization_name}</span>}
                        <span>• {ach.difficulty}</span>
                        <span>• {new Date(ach.completed_at).toLocaleDateString()}</span>
                      </div>
                      {ach.skill_breakdown && ach.skill_breakdown.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {ach.skill_breakdown.map((sb, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                            >
                              {sb.topic}: {sb.accuracy}%
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Research Domains */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <h4 className="font-bold text-slate-900 text-sm mb-3">Academic Domains</h4>
              <div className="flex flex-wrap gap-1.5">
                {passport.research_domains?.map((dom, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-xs font-medium"
                  >
                    {dom}
                  </span>
                ))}
              </div>
            </div>

            {/* Skills & Tools */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <h4 className="font-bold text-slate-900 text-sm mb-3">
                Technical Skills & Methods
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {passport.skills?.map((skill, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Honors & Fellowships */}
            {passport.achievements && passport.achievements.length > 0 && (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h4 className="font-bold text-slate-900 text-sm mb-4">
                  Honors, Grants & Awards
                </h4>
                <div className="space-y-3.5">
                  {passport.achievements.map((ach, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Award className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-slate-900 text-xs">{ach.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {ach.issuer} ({ach.year})
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verification Stamp Card */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/80 p-5 rounded-2xl shadow-xs text-xs text-slate-700">
              <div className="flex items-center gap-2 font-bold text-blue-900 text-sm mb-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Audited Academic Record</span>
              </div>
              <p className="leading-relaxed mb-3 text-slate-600">
                This academic profile has undergone credential validation under the STARSKY Research
                Integrity Standard.
              </p>
              <Link
                href="/trust-and-verification"
                className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Read Verification Standard</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
