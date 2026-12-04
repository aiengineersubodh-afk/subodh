import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Sparkles, Users } from "lucide-react";

export default function ForScholarsPage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <section className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1E3A8A] text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold">
            <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
            <span>STARSKY For PhD Scholars</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Build Your Verified Research Profile &amp; Mentor Student Collaborators
          </h1>
          <p className="text-base sm:text-lg text-blue-100 max-w-2xl leading-relaxed">
            Publish structured research internships, review qualified student applications, earn multi-category verification badges, and discover doctoral opportunities from faculty and institutions.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/register?role=scholar"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-sm transition-colors"
            >
              <span>Register as a PhD Scholar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard/scholar"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#202124] hover:bg-gray-100 text-sm font-bold transition-colors"
            >
              <span>Open Scholar Dashboard</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          {
            title: "Verified Researcher Profile",
            desc: "Showcase publications, research methodologies, lab experience, and your public Research Passport.",
            href: "/dashboard/scholar?tab=profile",
            icon: ShieldCheck,
          },
          {
            title: "Publish Opportunities",
            desc: "Create internships and research openings tailored to your doctoral specialization and lab needs.",
            href: "/dashboard/scholar?tab=internships",
            icon: BookOpen,
          },
          {
            title: "Applicant Management",
            desc: "Evaluate student SOPs, shortlist top candidates, schedule interviews, and track project milestones.",
            href: "/dashboard/scholar/applications",
            icon: Users,
          },
          {
            title: "Discover Faculty & Institutional Calls",
            desc: "Explore collaborative research projects and doctoral openings published by faculty and universities.",
            href: "/explore?tab=internships",
            icon: Sparkles,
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
