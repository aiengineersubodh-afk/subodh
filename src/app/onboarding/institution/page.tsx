"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { TagInput } from "@/components/TagInput";
import { InternationalPhoneInput, validateInternationalPhone } from "@/components/PhoneInput";
import { AcademicDomain } from "@/types/database";

export default function InstitutionOnboardingPage() {
  const router = useRouter();
  const { session, loading: authLoading, refreshSession } = useAuth();

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [domains, setDomains] = useState<AcademicDomain[]>([]);

  const [institutionName, setInstitutionName] = useState("");
  const [institutionType, setInstitutionType] = useState<
    "University" | "Research Institute" | "College" | "Corporate Lab" | "Research Organization"
  >("University");
  const [country, setCountry] = useState("India");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [description, setDescription] = useState("");
  const [contactPersonName, setContactPersonName] = useState("");
  const [contactDesignation, setContactDesignation] = useState("Dean of Research");
  const [contactPhone, setContactPhone] = useState("");
  const [accreditation, setAccreditation] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const [researchDomains, setResearchDomains] = useState<string[]>([]);
  const [verificationNotes, setVerificationNotes] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [pubRes, instRes] = await Promise.all([
          fetch("/api/public?scope=taxonomy"),
          fetch("/api/onboarding/institution"),
        ]);
        if (pubRes.ok) {
          const pubData = await pubRes.json();
          setDomains(pubData.domains || []);
        }
        if (instRes.ok) {
          const d = await instRes.json();
          if (d.user) {
            setInstitutionName(d.institution?.name || d.user.full_name || "");
            setCountry(d.institution?.country || d.user.country || "India");
            setState(d.institution?.state || d.user.state || "");
            setCity(d.institution?.city || d.user.city || "");
            setContactPhone(d.institution?.contact_person_phone || d.user.phone || "");
          }
          if (d.institution) {
            setInstitutionType(d.institution.type || "University");
            setWebsiteUrl(d.institution.website_url || "");
            setDescription(d.institution.description || "");
            setContactPersonName(d.institution.contact_person_name || "");
            setContactDesignation(d.institution.contact_designation || "Dean of Research");
            setAccreditation(
              d.institution.accreditation === "Pending Verification"
                ? ""
                : d.institution.accreditation || ""
            );
            setDepartments(d.institution.departments || []);
            setResearchDomains(d.institution.research_domains || []);
            setVerificationNotes(d.institution.verification_notes || "");
          }
        }
      } catch (err) {
        console.error("Failed to load institutional onboarding:", err);
      } finally {
        setLoadingInitial(false);
      }
    }
    if (!authLoading) {
      if (!session) {
        router.push("/login?redirect=/onboarding/institution");
      } else if (session.user.role !== "institution" && session.user.role !== "admin") {
        router.push("/");
      } else {
        load();
      }
    }
  }, [authLoading, session, router]);

  const toggleDomain = (domainName: string) => {
    setResearchDomains((prev) =>
      prev.includes(domainName) ? prev.filter((d) => d !== domainName) : [...prev, domainName]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const phoneVal = validateInternationalPhone(contactPhone, country);
    if (!phoneVal.isValid) {
      setErrorMsg(phoneVal.error || "Please enter a valid institutional phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding/institution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institution_name: institutionName,
          institution_type: institutionType,
          country,
          state,
          city,
          website_url: websiteUrl,
          description,
          contact_person_name: contactPersonName,
          contact_designation: contactDesignation,
          contact_person_phone: contactPhone,
          accreditation,
          departments,
          research_domains: researchDomains,
          verification_notes: verificationNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save institutional profile.");
      } else {
        await refreshSession();
        router.push("/dashboard/institution");
      }
    } catch {
      setErrorMsg("Network error while saving profile.");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loadingInitial) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-[#F7F8FA]">
        <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-6 sm:px-8 py-7 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
              <Building2 className="w-3.5 h-3.5" />
              <span>STARSKY Institutional Ecosystem Onboarding</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Complete Your Institutional Profile
            </h1>
            <p className="text-sm text-blue-100 mt-1.5 leading-relaxed">
              Publish research internships, PhD opportunities, faculty positions, and interdisciplinary
              projects directly to verified STARSKY audiences.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Section 1: Institutional Identity */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 border-b border-gray-200 pb-2">
                1. Institutional Identity &amp; Location
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Institution Name <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    placeholder="e.g. Indian Institute of Technology Madras"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Institution Type <span className="text-blue-600">*</span>
                  </label>
                  <select
                    value={institutionType}
                    onChange={(e) =>
                      setInstitutionType(
                        e.target.value as
                          | "University"
                          | "Research Institute"
                          | "College"
                          | "Corporate Lab"
                          | "Research Organization"
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="University">University</option>
                    <option value="Research Institute">Research Institute</option>
                    <option value="College">College</option>
                    <option value="Corporate Lab">Research Laboratory</option>
                    <option value="Research Organization">Research Organization</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Country <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    State / Province <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    City <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Official Website
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://www.institution.edu"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Accreditation / Recognition (Optional)
                  </label>
                  <input
                    type="text"
                    value={accreditation}
                    onChange={(e) => setAccreditation(e.target.value)}
                    placeholder="e.g. NAAC A++, UGC Recognized, Institute of Eminence"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-800 mb-1">
                  Institution Description &amp; Research Mission <span className="text-blue-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={20}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly describe your institution, research centers, laboratories, and academic collaboration programs..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Section 2: Primary Contact Person */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 border-b border-gray-200 pb-2">
                2. Primary Institutional Contact
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Primary Contact Person <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactPersonName}
                    onChange={(e) => setContactPersonName(e.target.value)}
                    placeholder="e.g. Prof. S. Krishnan"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-800 mb-1">
                    Contact Designation <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactDesignation}
                    onChange={(e) => setContactDesignation(e.target.value)}
                    placeholder="e.g. Dean of Research & Sponsored Projects"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <InternationalPhoneInput
                label="Official Contact Phone"
                required
                value={contactPhone}
                onChange={setContactPhone}
                countryPreference={country || "India"}
              />
            </div>

            {/* Section 3: Research Domains & Departments */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 border-b border-gray-200 pb-2">
                3. Research Domains &amp; Participating Departments
              </h2>

              <div>
                <label className="block text-xs font-semibold text-gray-800 mb-2">
                  Active Research Domains
                </label>
                <div className="flex flex-wrap gap-2">
                  {domains.map((dom) => {
                    const selected = researchDomains.includes(dom.name);
                    return (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() => toggleDomain(dom.name)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#2563EB] text-white border-[#2563EB]"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:border-blue-400"
                        }`}
                      >
                        {dom.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <TagInput
                label="Participating Departments / Labs (Optional)"
                values={departments}
                onChange={setDepartments}
                placeholder="Type department or center name and press Enter..."
              />
            </div>

            {/* Section 4: Verification Info */}
            <div className="space-y-3 p-4 rounded-xl bg-blue-50/50 border border-blue-200">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                <span>Institutional Verification Information (Optional)</span>
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                Provide AISHE code, UGC/AICTE registration ID, institutional directory URL, or
                official domain verification details so STARSKY administrators can fast-track your
                Verified Institution badge.
              </p>
              <textarea
                rows={2}
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="e.g. AISHE Code U-0456, official research portal https://research.university.edu"
                className="w-full px-3.5 py-2 rounded-lg border border-blue-200 bg-white text-xs focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-gray-200">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>You can update all details later from your Institution Dashboard.</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Institutional Profile...</span>
                  </>
                ) : (
                  <>
                    <span>Activate Institutional Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
