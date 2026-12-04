import React from "react";
import { Scale } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA] py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 sm:p-10 shadow-xs space-y-6">
        <div className="flex items-center gap-3 border-b border-gray-200 pb-5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#202124]">Terms &amp; Conditions</h1>
            <p className="text-xs text-gray-500">STARSKY Academic Research Ecosystem</p>
          </div>
        </div>
        <div className="space-y-4 text-sm text-gray-700 leading-relaxed">
          <p>
            By registering an account on STARSKY as a Student, PhD Scholar, Faculty Member, or
            Academic Institution, you agree to uphold academic integrity and accurate representation.
          </p>
          <h2 className="text-base font-bold text-gray-900 pt-2">1. Account Roles &amp; Eligibility</h2>
          <p>
            Each account category is bound to role-specific permissions. Opportunity publishers are
            responsible for accurate descriptions, eligibility rules, and fair candidate evaluation.
          </p>
          <h2 className="text-base font-bold text-gray-900 pt-2">2. Verification &amp; Moderation</h2>
          <p>
            STARSKY administrators reserve the right to review institutional and researcher credentials,
            moderate inappropriate listings, and suspend accounts that violate academic conduct policies.
          </p>
        </div>
      </div>
    </div>
  );
}
