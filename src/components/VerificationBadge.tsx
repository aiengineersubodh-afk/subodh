"use client";

import React from "react";
import {
  ShieldCheck,
  CheckCircle2,
  GraduationCap,
  Building2,
  FileCheck,
  BookOpen,
  AlertCircle,
  Clock,
} from "lucide-react";
import { VerificationCategory, CategoryVerificationStatus } from "@/types/database";

interface VerificationBadgeProps {
  category?: VerificationCategory;
  status?: CategoryVerificationStatus;
  badgeName?: string;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

export const CATEGORY_METADATA: Record<
  VerificationCategory,
  { label: string; description: string; icon: React.ComponentType<{ className?: string }> }
> = {
  identity: {
    label: "Government Identity",
    description: "Official government-issued identity verified by STARSKY compliance team.",
    icon: ShieldCheck,
  },
  qualification: {
    label: "Degree Qualifications",
    description: "Master's or bachelor's academic degree transcripts cross-checked.",
    icon: GraduationCap,
  },
  institution: {
    label: "Institutional Affiliation",
    description: "Verified institutional domain email & official institutional endorsement.",
    icon: Building2,
  },
  phd_status: {
    label: "Doctoral Candidacy",
    description: "Formal university doctoral enrollment & thesis registration verified.",
    icon: FileCheck,
  },
  research_profile: {
    label: "Research Record",
    description: "ORCID iD, Google Scholar index, and peer-reviewed DOI publications validated.",
    icon: BookOpen,
  },
};

export default function VerificationBadge({
  category,
  status = "Verified",
  badgeName,
  size = "md",
  showIcon = true,
  className = "",
}: VerificationBadgeProps) {
  const meta = category ? CATEGORY_METADATA[category] : null;
  const label = badgeName || meta?.label || "Verified Scholar";
  const IconComponent = meta ? meta.icon : ShieldCheck;

  const isVerified = status === "Verified";
  const isPending = status === "Pending Review" || status === "Under Review";
  const isActionNeeded = status === "Additional Information Required" || status === "Rejected";

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5 gap-1",
    md: "text-xs px-2.5 py-1 gap-1.5",
    lg: "text-sm px-3.5 py-1.5 gap-2",
  }[size];

  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-3.5 h-3.5",
    lg: "w-4 h-4",
  }[size];

  if (isVerified) {
    return (
      <span
        title={meta?.description || "Verified by STARSKY Academic Auditing Team"}
        className={`inline-flex items-center font-medium rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 shadow-xs hover:bg-blue-100/70 transition-colors cursor-default ${sizeClasses} ${className}`}
      >
        {showIcon && <CheckCircle2 className={`${iconSizes} text-blue-600 shrink-0`} />}
        <span>{label}</span>
      </span>
    );
  }

  if (isPending) {
    return (
      <span
        title="Verification documents currently under academic review"
        className={`inline-flex items-center font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200 shadow-xs cursor-default ${sizeClasses} ${className}`}
      >
        {showIcon && <Clock className={`${iconSizes} text-amber-600 shrink-0`} />}
        <span>{label} (Under Review)</span>
      </span>
    );
  }

  if (isActionNeeded) {
    return (
      <span
        title="Additional documentation requested by reviewer"
        className={`inline-flex items-center font-medium rounded-full bg-rose-50 text-rose-700 border border-rose-200 shadow-xs cursor-default ${sizeClasses} ${className}`}
      >
        {showIcon && <AlertCircle className={`${iconSizes} text-rose-600 shrink-0`} />}
        <span>{label} (Action Needed)</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200 cursor-default ${sizeClasses} ${className}`}
    >
      {showIcon && <IconComponent className={`${iconSizes} text-slate-400 shrink-0`} />}
      <span>{label}</span>
    </span>
  );
}

export function ResearcherVerifiedPill({
  isFullyVerified = true,
  badgesCount = 5,
  size = "md",
}: {
  isFullyVerified?: boolean;
  badgesCount?: number;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <div
      title="This researcher has completed STARSKY's 5-pillar credential auditing process."
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold shadow-xs"
    >
      <ShieldCheck className="w-3.5 h-3.5 text-blue-100" />
      <span>{isFullyVerified ? "Verified PhD Scholar" : "Candidacy Confirmed"}</span>
      <span className="bg-white/20 px-1.5 py-0.2 rounded-full text-[10px] font-bold">
        {badgesCount}/5
      </span>
    </div>
  );
}
