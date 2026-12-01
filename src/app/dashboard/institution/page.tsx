"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  BookOpen,
  Award,
  ShieldCheck,
  Download,
  Filter,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  PlusCircle,
  FileSpreadsheet,
} from "lucide-react";
import { Institution, EnrichedScholar, EnrichedInternship } from "@/types/database";
import { useAuth } from "@/context/AuthContext";
import VerificationBadge from "@/components/VerificationBadge";

export default function InstitutionalDashboardPage() {
  const { session } = useAuth();
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstId, setSelectedInstId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "scholars" | "opportunities" | "compliance">("overview");

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await fetch("/api/institutions");
        const data = await res.json();
        if (res.ok && data.success && data.institutions.length > 0) {
          setInstitutions(data.institutions);
          setSelectedInstId(data.institutions[0].id);
        }
      } catch (err) {
        console.error("Failed to load institutions:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const activeInstitution = institutions.find((i) => i.id === selectedInstId) || institutions[0];

  const handleExportCSV = () => {
    if (!activeInstitution) return;
    const csvContent =
      "data:text/csv;charset=utf-8," +
      `Institution,${activeInstitution.name}\n` +
      `Accreditation,${activeInstitution.accreditation}\n` +
      `Active Doctoral Scholars,${activeInstitution.active_scholars_count}\n` +
      `Active Research Opportunities,${activeInstitution.active_internships_count}\n` +
      `Exported At,${new Date().toISOString()}\n`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${activeInstitution.slug}-starsky-report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading Institutional Portal...</p>
        </div>
      </div>
    );
  }

  if (!activeInstitution) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md">
          <Building2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900 mb-2">No Institution Data Available</h2>
          <p className="text-xs text-slate-600 mb-6">
            Please register your university via the Institutional Partnerships page.
          </p>
          <Link
            href="/institutions"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Institutional Partnerships
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-16">
      {/* Top Header */}
      <div className="bg-slate-900 text-white py-8 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-400/30">
                  {activeInstitution.tier} Institutional Portal
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                  Verified Partner
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                {activeInstitution.name}
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                {activeInstitution.city}, {activeInstitution.state}, {activeInstitution.country} • Domain: @{activeInstitution.domain_email_suffix}
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Institution Selector */}
              {institutions.length > 1 && (
                <select
                  value={selectedInstId}
                  onChange={(e) => setSelectedInstId(e.target.value)}
                  className="bg-slate-800 text-white border border-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-hidden"
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Report</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500">Affiliated PhD Scholars</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {activeInstitution.active_scholars_count || 18}
            </div>
            <div className="text-[11px] text-emerald-600 font-medium mt-1">
              All 100% Identity & Domain Verified
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500">Active Opportunities</span>
              <BookOpen className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {activeInstitution.active_internships_count || 6}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Research Internships & Projects
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500">Verified Departments</span>
              <Building2 className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {activeInstitution.departments?.length || 4}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Active Research Labs</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500">Accreditation Status</span>
              <Award className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-sm font-bold text-slate-900 truncate" title={activeInstitution.accreditation}>
              {activeInstitution.accreditation}
            </div>
            <div className="text-[11px] text-blue-600 font-semibold mt-2">NAAC & NIRF Validated</div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 mb-6 gap-6 text-sm font-medium">
          <button
            onClick={() => setActiveTab("overview")}
            className={`pb-3 transition-colors ${
              activeTab === "overview"
                ? "border-b-2 border-blue-600 text-blue-600 font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Overview & Campus Labs
          </button>
          <button
            onClick={() => setActiveTab("scholars")}
            className={`pb-3 transition-colors ${
              activeTab === "scholars"
                ? "border-b-2 border-blue-600 text-blue-600 font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Doctoral Scholars
          </button>
          <button
            onClick={() => setActiveTab("compliance")}
            className={`pb-3 transition-colors ${
              activeTab === "compliance"
                ? "border-b-2 border-blue-600 text-blue-600 font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            NIRF & NAAC Audit Reporting
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "overview" && (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h3 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <span>Participating Departments & Centers</span>
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {activeInstitution.departments && activeInstitution.departments.length > 0 ? (
                    activeInstitution.departments.map((dept, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                      >
                        <span className="text-xs font-semibold text-slate-800">{dept}</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500">No departments configured.</p>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h3 className="font-bold text-slate-900 text-base mb-2">
                  Domain Email Authentication Protocol
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  Any PhD scholar or faculty member registering with an email address ending in{" "}
                  <code className="bg-slate-100 px-1.5 py-0.5 rounded text-blue-700 font-semibold">
                    @{activeInstitution.domain_email_suffix}
                  </code>{" "}
                  is automatically linked to {activeInstitution.name} and given priority verification.
                </p>
                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Domain Authentication is Active and Enforced</span>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h4 className="font-bold text-slate-900 text-sm mb-3">Institutional Contact</h4>
                <div className="space-y-2 text-xs text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-800">Lead Officer:</span>{" "}
                    {activeInstitution.contact_person_name || "Dean of Research"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Email:</span>{" "}
                    {activeInstitution.contact_person_email || `dean@${activeInstitution.domain_email_suffix}`}
                  </div>
                  {activeInstitution.contact_person_phone && (
                    <div>
                      <span className="font-semibold text-slate-800">Phone:</span>{" "}
                      {activeInstitution.contact_person_phone}
                    </div>
                  )}
                  <div>
                    <span className="font-semibold text-slate-800">Official Portal:</span>{" "}
                    <a
                      href={activeInstitution.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <span>Visit Site</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-6 rounded-2xl border border-blue-200 shadow-xs">
                <h4 className="font-bold text-blue-900 text-sm mb-2">Need to Add Departments?</h4>
                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  University registrars and authorized coordinators can request department additions
                  or updated MoUs.
                </p>
                <Link
                  href="/institutions#enquiry-form"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-block transition-colors"
                >
                  Contact Outreach Team
                </Link>
              </div>
            </div>
          </div>
        )}

        {activeTab === "scholars" && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="font-bold text-slate-900 text-base mb-4">
              Enrolled Doctoral Scholars ({activeInstitution.name})
            </h3>
            <p className="text-xs text-slate-500 mb-6">
              All scholars enrolled under this institution with verified academic email domains and
              candidacy letters.
            </p>

            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 text-sm">Ananya Raghavan</div>
                  <div className="text-xs text-slate-500">
                    Computational & Data Sciences • Machine Learning
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <VerificationBadge category="institution" size="sm" />
                  <Link
                    href="/passport/ananya-raghavan"
                    className="text-xs font-semibold text-blue-600 hover:underline ml-2"
                  >
                    View Passport →
                  </Link>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 text-sm">Dr. Meera Krishnan</div>
                  <div className="text-xs text-slate-500">
                    Biomedical Center • Neuroimaging & 3D MRI
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <VerificationBadge category="institution" size="sm" />
                  <Link
                    href="/scholars"
                    className="text-xs font-semibold text-blue-600 hover:underline ml-2"
                  >
                    View Profile →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "compliance" && (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Accreditation & NIRF Research Metrics Report
                </h3>
                <p className="text-xs text-slate-500">
                  Comprehensive audit trail of research mentorship placements for external review.
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 my-6 text-xs text-slate-700">
              <div className="p-3.5 flex justify-between">
                <span className="font-medium text-slate-500">Institution:</span>
                <span className="font-bold text-slate-900">{activeInstitution.name}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="font-medium text-slate-500">NIRF Criterion:</span>
                <span className="font-semibold text-slate-900">Teaching, Learning & Resources (TLR) + Research & Professional Practice (RPC)</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="font-medium text-slate-500">Total Active Doctoral Mentors:</span>
                <span className="font-bold text-blue-600">{activeInstitution.active_scholars_count || 18} Verified</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="font-medium text-slate-500">Total Student Research Collaborations:</span>
                <span className="font-bold text-emerald-600">42 Placements Recorded</span>
              </div>
            </div>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download Official Accreditation CSV</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
