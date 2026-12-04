"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Building2,
  ShieldCheck,
  Users,
  Award,
  ArrowRight,
  CheckCircle2,
  Send,
  GraduationCap,
  Sparkles,
  BarChart3,
  Lock,
  Globe,
  FileText,
} from "lucide-react";

export default function InstitutionsLandingPage() {
  const [formData, setFormData] = useState({
    institution_name: "",
    institution_type: "University",
    country: "India",
    representative_name: "",
    representative_email: "",
    representative_phone: "",
    representative_designation: "",
    estimated_students_scholars: "100-500",
    areas_of_interest: [] as string[],
    message: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const domainsList = [
    "Engineering & Computer Science",
    "Life Sciences & Clinical Medicine",
    "Physical Sciences & Quantum",
    "Management & Economics",
    "Law & Policy",
    "Agricultural & Environmental Sciences",
  ];

  const handleToggleDomain = (domain: string) => {
    setFormData((prev) => {
      const exists = prev.areas_of_interest.includes(domain);
      return {
        ...prev,
        areas_of_interest: exists
          ? prev.areas_of_interest.filter((d) => d !== domain)
          : [...prev.areas_of_interest, domain],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/institutions/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setSubmitted(true);
      } else {
        setErrorMsg(data.error || "Failed to submit inquiry. Please try again.");
      }
    } catch {
      setErrorMsg("Network error. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  };

  const premierPartners = [
    {
      name: "Indian Institute of Science (IISc)",
      location: "Bengaluru, India",
      tier: "Platinum Academic Partner",
      scholars: "24+ Doctoral Scholars",
      tags: ["Computational Sciences", "Nanotech", "Bioinformatics"],
    },
    {
      name: "Indian Institute of Technology Bombay",
      location: "Mumbai, India",
      tier: "Platinum Academic Partner",
      scholars: "18+ Doctoral Scholars",
      tags: ["AI & Data Systems", "Aerospace", "Robotics"],
    },
    {
      name: "Tata Institute of Fundamental Research",
      location: "Mumbai, India",
      tier: "Gold Research Partner",
      scholars: "12+ Doctoral Fellows",
      tags: ["Condensed Matter", "Quantum Computing"],
    },
    {
      name: "All India Institute of Medical Sciences",
      location: "New Delhi, India",
      tier: "Platinum Clinical Partner",
      scholars: "15+ Medical Fellows",
      tags: ["Neuroimaging", "Radiomics", "Genomics"],
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-24 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:20px_20px]" />
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-6">
            <Building2 className="w-4 h-4 text-blue-400" />
            <span>Institutional Partnership & University Outreach</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            Elevate Your University's Doctoral Research & Undergraduate Pipeline
          </h1>

          <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed mb-10">
            STARSKY partners with leading universities, Deans of Research, and doctoral schools
            to connect faculty and PhD scholars with verified student talent, streamline research
            internships, and quantify institutional scholarly impact.
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/register?role=institution"
              className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg hover:shadow-blue-500/20 text-sm transition-all inline-flex items-center gap-2"
            >
              <span>Create Institution Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#enquiry-form"
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm transition-all inline-flex items-center gap-2"
            >
              <span>Request Partnership Consultation</span>
            </a>
            <Link
              href="/dashboard/institution"
              className="px-6 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-sm transition-all inline-flex items-center gap-2"
            >
              <Lock className="w-4 h-4 text-slate-400" />
              <span>Institutional Portal</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Institutional Pillars */}
      <section id="universities" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-28">
        <div id="labs" className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
            Why Premier Institutions Partner with STARSKY
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Designed specifically for university leadership, doctoral research councils, and
            innovation hubs.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
            <div className="p-3 w-fit rounded-xl bg-blue-50 text-blue-600 mb-5">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">
              Domain-Authenticated Onboarding
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Automated single-sign-on and email domain routing ensures only verified scholars from
              your institution can publish opportunities under your university banner.
            </p>
          </div>

          <div className="bg-white p-8 rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
            <div className="p-3 w-fit rounded-xl bg-indigo-50 text-indigo-600 mb-5">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">
              Agile Student Collaborator Teams
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Empower your doctoral scholars to recruit motivated undergraduate and master's
              co-authors from nationwide universities for computational, laboratory, and review tasks.
            </p>
          </div>

          <div className="bg-white p-8 rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
            <div className="p-3 w-fit rounded-xl bg-emerald-50 text-emerald-600 mb-5">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">
              NIRF & NAAC Accreditation Analytics
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Export institutional research mentorship reports, collaboration numbers, and
              student placements required for national rankings and accreditation audits.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Institutional Partners */}
      <section id="tiers" className="bg-slate-100 py-20 border-y border-slate-200 scroll-mt-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Institutional Excellence Directory</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Premier Verified Campus Partners
            </h2>
            <p className="text-slate-600 text-sm">
              Illustrative institutional network showing how doctoral candidates and research labs from premier institutions recruit on STARSKY.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {premierPartners.map((partner, idx) => (
              <div
                key={idx}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Building2 className="w-5 h-5 text-blue-600 shrink-0" />
                    <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                      {partner.tier}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-base mb-1">{partner.name}</h4>
                  <p className="text-xs text-slate-500 mb-3">{partner.location}</p>
                  <div className="text-xs font-semibold text-emerald-700 mb-4">
                    {partner.scholars}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 border-t border-slate-100 pt-3">
                  {partner.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center text-xs text-slate-500 max-w-3xl mx-auto italic">
            * Note: Institutional profiles displayed above represent illustrative benchmark frameworks for platform demonstration. Institutional names and trademarks belong to their respective universities; inclusion does not imply formal institutional endorsement or contractual partnership.
          </div>
        </div>
      </section>

      {/* Partnership Enquiry Form */}
      <section id="enquiry-form" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Request an Institutional Partnership
            </h2>
            <p className="text-sm text-slate-600">
              Fill out this consultation request to discuss custom campus integrations, bulk
              doctoral scholar verification, or institutional MoU agreements.
            </p>
          </div>

          {submitted ? (
            <div className="text-center py-12 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Inquiry Received Successfully!</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Thank you for your interest in STARSKY. Our Academic Outreach Lead will review your
                institution's details and contact you within 24 business hours.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-4 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 transition-colors"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {errorMsg && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Institution / University Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. National Institute of Technology"
                    value={formData.institution_name}
                    onChange={(e) =>
                      setFormData({ ...formData, institution_name: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Institution Type
                  </label>
                  <select
                    value={formData.institution_type}
                    onChange={(e) =>
                      setFormData({ ...formData, institution_type: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="University">University</option>
                    <option value="Research Institute">Research Institute / National Lab</option>
                    <option value="College">Autonomous College</option>
                    <option value="Corporate Lab">Corporate R&D Center</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Representative Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Prof. / Dr. / Dean"
                    value={formData.representative_name}
                    onChange={(e) =>
                      setFormData({ ...formData, representative_name: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Institutional Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="dean.research@university.edu"
                    value={formData.representative_email}
                    onChange={(e) =>
                      setFormData({ ...formData, representative_email: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Designation / Role
                  </label>
                  <input
                    type="text"
                    placeholder="Dean of R&D / Department Head"
                    value={formData.representative_designation}
                    onChange={(e) =>
                      setFormData({ ...formData, representative_designation: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Academic Focus Areas of Interest
                </label>
                <div className="grid sm:grid-cols-2 gap-2">
                  {domainsList.map((domain) => {
                    const isSelected = formData.areas_of_interest.includes(domain);
                    return (
                      <button
                        type="button"
                        key={domain}
                        onClick={() => handleToggleDomain(domain)}
                        className={`text-left text-xs px-3.5 py-2 rounded-lg border transition-all ${
                          isSelected
                            ? "bg-blue-50 border-blue-500 text-blue-700 font-semibold"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}
                        {domain}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Specific Requirements or Message *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Tell us about your institution's doctoral programs, research goals, or desired integration timeline..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting ? "Transmitting Inquiry..." : "Submit Partnership Consultation"}
                </span>
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
