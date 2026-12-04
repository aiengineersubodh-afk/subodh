import React from "react";
import { Shield } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA] py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 sm:p-10 shadow-xs space-y-6">
        <div className="flex items-center gap-3 border-b border-gray-200 pb-5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#202124]">Privacy Policy</h1>
            <p className="text-xs text-gray-500">STARSKY Academic Research Ecosystem</p>
          </div>
        </div>
        <div className="space-y-4 text-sm text-gray-700 leading-relaxed">
          <p>
            STARSKY is committed to protecting the academic records, institutional affiliations, and
            personal data of Students, PhD Scholars, Faculty Members, and Academic Institutions.
          </p>
          <h2 className="text-base font-bold text-gray-900 pt-2">1. Information We Collect</h2>
          <p>
            We collect only the academic and institutional information required to verify researcher
            identity, match eligible applicants to opportunities, and maintain secure role-based access.
          </p>
          <h2 className="text-base font-bold text-gray-900 pt-2">2. Access Controls &amp; Confidentiality</h2>
          <p>
            Private evaluation notes, verification documents, and contact details are safeguarded by
            server-side role checks and Row Level Security policies. Personal contact fields are never
            exposed publicly without authorization.
          </p>
          <h2 className="text-base font-bold text-gray-900 pt-2">3. Contact</h2>
          <p>
            For data access or removal inquiries, please reach out through the STARSKY Contact Us page.
          </p>
        </div>
      </div>
    </div>
  );
}
