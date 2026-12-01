import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  GraduationCap,
  Building2,
  FileCheck,
  BookOpen,
  Award,
  Lock,
  ArrowRight,
  HelpCircle,
  Users,
  Compass,
} from "lucide-react";
import VerificationBadge from "@/components/VerificationBadge";

export const metadata = {
  title: "Trust & Verification System | STARSKY",
  description:
    "Explore STARSKY's 5-pillar academic credential verification standard that safeguards doctoral integrity, student safety, and research excellence.",
};

export default function TrustAndVerificationPage() {
  const pillars = [
    {
      category: "identity" as const,
      title: "1. Government Identity Verification",
      icon: ShieldCheck,
      color: "from-blue-600 to-indigo-600",
      description:
        "Every researcher verifies their legal identity using government-issued photo identification (Passport, National Identity, or Aadhaar) through encrypted compliance checks.",
      requirements: [
        "Government-issued photo identification document",
        "Biometric matching against profile photograph",
        "Anti-spoofing and duplicate account detection",
      ],
      badge: "Identity Verified",
    },
    {
      category: "qualification" as const,
      title: "2. Academic Qualifications",
      icon: GraduationCap,
      color: "from-emerald-600 to-teal-600",
      description:
        "Validation of undergraduate and postgraduate academic credentials, degrees, and academic transcripts from accredited universities.",
      requirements: [
        "Certified Master's or Bachelor's degree certificates",
        "Official university grade transcripts",
        "National scholarship or gate qualifying scores (GATE, CSIR-NET, UGC-NET)",
      ],
      badge: "Academic Qualifications",
    },
    {
      category: "institution" as const,
      title: "3. Institutional Affiliation",
      icon: Building2,
      color: "from-purple-600 to-indigo-600",
      description:
        "Active institutional affiliation confirmed via university email domain verification and official faculty or department endorsement.",
      requirements: [
        "Direct domain-authenticated email (.edu, .ac.in, .res.in)",
        "Faculty Advisor or Department Head endorsement letter",
        "Institutional faculty / scholar web directory cross-referencing",
      ],
      badge: "Institutional Affiliation",
    },
    {
      category: "phd_status" as const,
      title: "4. Doctoral Candidacy & Progress",
      icon: FileCheck,
      color: "from-amber-600 to-orange-600",
      description:
        "Confirmation of active PhD enrollment, thesis title approval, doctoral fellowship status (e.g. PMRF, CSIR-SRF), and expected year of defense.",
      requirements: [
        "University Doctoral Registration letter or Office Memorandum",
        "Fellowship award letter (PMRF, CSIR, UGC, ICAR, ICMR)",
        "Comprehensive doctoral exam completion confirmation",
      ],
      badge: "Doctoral Candidacy",
    },
    {
      category: "research_profile" as const,
      title: "5. Peer-Reviewed Research Record",
      icon: BookOpen,
      color: "from-cyan-600 to-blue-600",
      description:
        "Automated and manual validation of research contributions via ORCID iD, Google Scholar h-index, and verified DOI publication records.",
      requirements: [
        "Active ORCID record with public scholarly works",
        "Verified Google Scholar profile index",
        "Published papers in Scopus / Web of Science indexed journals or conferences",
      ],
      badge: "Research Record",
    },
  ];

  const faqs = [
    {
      q: "Why does STARSKY require a 5-category verification process?",
      a: "Academic research requires absolute integrity. Undergraduate and postgraduate students dedicate months to research internships, and universities need confidence that supervisors are authentic doctoral scholars and faculty. Our 5-tier audit ensures zero fraudulent opportunities and complete transparency.",
    },
    {
      q: "Can scholars post research opportunities before completing all 5 verifications?",
      a: "Scholars may create draft opportunities, but opportunities are only published publicly and recommended to students after the scholar achieves verified institutional affiliation and doctoral candidacy status.",
    },
    {
      q: "How long does the verification review take?",
      a: "Our academic auditing team typically reviews submitted credentials within 24 to 48 business hours. Domain-verified institutional emails receive expedited processing.",
    },
    {
      q: "What does the 'Verified PhD Scholar' badge mean for students?",
      a: "When a student sees the verified badge on a profile or opportunity, they have the guarantee that the researcher's identity, university enrollment, research focus, and institutional standing have been audited and confirmed by STARSKY.",
    },
    {
      q: "Are student credentials verified as well?",
      a: "Students verify their academic standing via university email domains and verifiable academic transcripts uploaded during application submission.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-6">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Academic Trust & Integrity Infrastructure</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-6">
            The STARSKY 5-Pillar Verification Standard
          </h1>
          <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed mb-8">
            How we protect research integrity, safeguard student collaborators, and ensure
            every doctoral scholar and faculty member on STARSKY is authenticated with verified credentials.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium shadow-lg hover:shadow-blue-500/20 transition-all text-sm"
            >
              <span>Get Verified as a Researcher</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-sm transition-all"
            >
              <span>Browse Verified Opportunities</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Trust Metrics Bar */}
      <section className="bg-white border-y border-slate-200 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-600">100%</div>
            <div className="text-xs text-slate-500 font-medium mt-1">
              Audited Doctoral Credentials
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-600">5 Distinct</div>
            <div className="text-xs text-slate-500 font-medium mt-1">Verification Dimensions</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-600">24-48 hrs</div>
            <div className="text-xs text-slate-500 font-medium mt-1">Audit SLA</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-600">Zero</div>
            <div className="text-xs text-slate-500 font-medium mt-1">
              Unverified Public Listings
            </div>
          </div>
        </div>
      </section>

      {/* The 5 Pillars Section */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
            The 5 Verification Pillars
          </h2>
          <p className="text-slate-600 text-base leading-relaxed">
            Every researcher and research opportunity undergoes rigorous multi-layer auditing
            before being awarded STARSKY trust badges.
          </p>
        </div>

        <div className="space-y-8">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.category}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 transition-all hover:shadow-md"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-3 rounded-xl bg-gradient-to-br ${pillar.color} text-white shrink-0 shadow-sm`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                          {pillar.title}
                        </h3>
                        <VerificationBadge category={pillar.category} size="sm" />
                      </div>
                      <p className="text-slate-600 text-sm leading-relaxed mb-4 max-w-2xl">
                        {pillar.description}
                      </p>
                      <div className="space-y-2">
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Audit Criteria & Required Documents:
                        </div>
                        <ul className="grid sm:grid-cols-2 gap-2 text-xs text-slate-700">
                          {pillar.requirements.map((req, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                              <span>{req}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badge Anatomy & Meaning */}
      <section className="bg-slate-100 py-16 border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">
              Understanding STARSKY Verification Badges
            </h2>
            <p className="text-sm text-slate-600">
              Look for these visual trust markers on researcher cards, opportunity listings, and
              academic passports.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-center shadow-xs">
              <div className="flex justify-center mb-4">
                <VerificationBadge category="institution" size="lg" />
              </div>
              <h4 className="font-bold text-slate-900 text-base mb-2">Category Badge</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Indicates formal verification of a specific dimension, such as active institutional
                email confirmation or doctoral registration status.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 text-center shadow-xs">
              <div className="flex justify-center mb-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold shadow-xs">
                  <ShieldCheck className="w-4 h-4 text-blue-100" />
                  <span>Verified PhD Scholar</span>
                  <span className="bg-white/20 px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                    5/5
                  </span>
                </div>
              </div>
              <h4 className="font-bold text-slate-900 text-base mb-2">Master Trust Pill</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Awarded to scholars who have fulfilled 3 or more audited categories, guaranteeing
                complete institutional authenticity.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 text-center shadow-xs">
              <div className="flex justify-center mb-4">
                <VerificationBadge category="research_profile" status="Pending Review" size="lg" />
              </div>
              <h4 className="font-bold text-slate-900 text-base mb-2">Under Review Pill</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Appears while updated credentials or publication additions are actively being
                cross-referenced by compliance officers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <HelpCircle className="w-8 h-8 text-blue-600 mx-auto mb-3" />
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, i) => (
            <div key={i} className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <h4 className="font-semibold text-slate-900 text-base mb-2">{faq.q}</h4>
              <p className="text-sm text-slate-600 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Bottom */}
      <section className="bg-gradient-to-r from-blue-600 to-indigo-700 py-16 px-4 text-center text-white">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
            Ready to Build Your Verified Academic Profile?
          </h2>
          <p className="text-blue-100 text-sm sm:text-base mb-8">
            Join hundreds of verified doctoral researchers from IISc, IITs, TIFR, and premier
            institutions mentoring next-generation student researchers.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="px-6 py-3 rounded-lg bg-white text-blue-700 font-semibold text-sm hover:bg-blue-50 transition-colors shadow-sm"
            >
              Register & Submit Verification
            </Link>
            <Link
              href="/institutions"
              className="px-6 py-3 rounded-lg bg-blue-800 text-white font-semibold text-sm hover:bg-blue-900 border border-blue-400 transition-colors"
            >
              Institutional Partnerships
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
