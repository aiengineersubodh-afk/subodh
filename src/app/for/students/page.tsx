import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Compass, FileText, Sparkles, Trophy } from "lucide-react";

export default function ForStudentsPage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <section className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1E3A8A] text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5 text-blue-300" />
            <span>STARSKY For Students</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Launch Your Academic Research Journey with Verified Mentors
          </h1>
          <p className="text-base sm:text-lg text-blue-100 max-w-2xl leading-relaxed">
            Discover structured research internships, laboratory projects, and mentorship openings published directly by verified PhD scholars, university faculty, and premier academic institutions.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/register?role=student"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-sm transition-colors"
            >
              <span>Register as a Student</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/explore?tab=internships"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#202124] hover:bg-gray-100 text-sm font-bold transition-colors"
            >
              <span>Browse Open Opportunities</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          {
            title: "Explore Research Domains",
            desc: "Navigate 9 multidisciplinary academic domains and 50+ specialized tracks to match your coursework.",
            href: "/explore?tab=domains",
            icon: Compass,
          },
          {
            title: "Find Eligible Opportunities",
            desc: "Apply to student-eligible internships posted by PhD scholars, faculty members, and institutions.",
            href: "/explore?tab=internships",
            icon: CheckCircle2,
          },
          {
            title: "Research Preparation",
            desc: "Access peer-reviewed guides, SOP frameworks, and research methodology playbooks in Knowledge Hub.",
            href: "/knowledge-hub",
            icon: Sparkles,
          },
          {
            title: "Application Centre",
            desc: "Track application status, interview invitations, and project milestones in one unified dashboard.",
            href: "/dashboard/student/applications",
            icon: FileText,
          },
          {
            title: "Student Success Stories",
            desc: "Explore real case studies of undergraduate and postgraduate students publishing with STARSKY mentors.",
            href: "/success-stories",
            icon: Trophy,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="bg-white p-6 rounded-2xl border border-gray-200 hover:border-[#2563EB] shadow-xs transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-[#202124] group-hover:text-[#2563EB]">
                {card.title}
              </h2>
              <p className="text-xs text-gray-600 mt-2 leading-relaxed">{card.desc}</p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
