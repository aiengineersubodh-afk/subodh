"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  AcademicDomain,
  ApplicationStatus,
  EnrichedApplication,
  Institution,
  InstitutionMember,
  InstitutionRole,
  Internship,
  Profile,
  Specialization,
  TargetAudienceRole,
} from "@/types/database";
import { useAuth } from "@/context/AuthContext";
import { TagInput } from "@/components/TagInput";
import { CascadingAcademicSelector } from "@/components/CascadingAcademicSelector";

type InstTab =
  | "overview"
  | "profile"
  | "post"
  | "opportunities"
  | "applications"
  | "collaborations"
  | "members"
  | "notifications"
  | "settings";

const INSTITUTION_OPPORTUNITY_TYPES = [
  "Student Internship",
  "PhD Research Opportunity",
  "Faculty Research Position",
  "Research Assistantship",
  "Collaborative Research Project",
  "Interdisciplinary Research Project",
  "Research Team Recruitment",
  "Institutional Research Program",
];

interface MemberWithProfile extends InstitutionMember {
  profile: Omit<Profile, "password_hash"> | null;
}

function InstitutionDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, notifications, loading: authLoading, logout, refreshSession, markNotificationRead } = useAuth();

  const [activeTab, setActiveTab] = useState<InstTab>("overview");
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [allInstitutions, setAllInstitutions] = useState<Institution[]>([]);
  const [opportunities, setOpportunities] = useState<Internship[]>([]);
  const [applications, setApplications] = useState<EnrichedApplication[]>([]);
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [currentMemberRole, setCurrentMemberRole] = useState<string | null>(null);
  const [domains, setDomains] = useState<AcademicDomain[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Post / Edit Opportunity state
  const [editingOpp, setEditingOpp] = useState<Internship | null>(null);
  const [oppTitle, setOppTitle] = useState("");
  const [oppType, setOppType] = useState("Student Internship");
  const [oppAudiences, setOppAudiences] = useState<TargetAudienceRole[]>(["student"]);
  const [oppDomainId, setOppDomainId] = useState("");
  const [oppSpecId, setOppSpecId] = useState("");
  const [oppDescription, setOppDescription] = useState("");
  const [oppSkills, setOppSkills] = useState<string[]>([]);
  const [oppEligibility, setOppEligibility] = useState("");
  const [oppQualifications, setOppQualifications] = useState("");
  const [oppDepartment, setOppDepartment] = useState("");
  const [oppInstructions, setOppInstructions] = useState("");
  const [oppDuration, setOppDuration] = useState("12 Weeks");
  const [oppPositions, setOppPositions] = useState(3);
  const [oppMode, setOppMode] = useState<"Remote" | "On-site" | "Hybrid">("Hybrid");
  const [oppStipend, setOppStipend] = useState("Institutional Research Grant / Stipend");
  const [oppDeadline, setOppDeadline] = useState(
    new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [oppStatus, setOppStatus] = useState<"Open" | "Closed" | "Draft">("Open");
  const [savingOpp, setSavingOpp] = useState(false);
  const [oppError, setOppError] = useState("");

  // Application review modal
  const [selectedApp, setSelectedApp] = useState<EnrichedApplication | null>(null);
  const [appNotes, setAppNotes] = useState("");
  const [updatingApp, setUpdatingApp] = useState(false);

  // Member add state
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<InstitutionRole>("department_coordinator");
  const [newMemberDept, setNewMemberDept] = useState("");
  const [newMemberTitle, setNewMemberTitle] = useState("");
  const [memberError, setMemberError] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  // Settings password change
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  // Sync tab from URL
  useEffect(() => {
    const tabParam = searchParams.get("tab") as InstTab | null;
    if (
      tabParam &&
      [
        "overview",
        "profile",
        "post",
        "opportunities",
        "applications",
        "collaborations",
        "members",
        "notifications",
        "settings",
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
    const presetType = searchParams.get("type");
    if (presetType && INSTITUTION_OPPORTUNITY_TYPES.includes(presetType)) {
      setOppType(presetType);
      if (presetType === "Faculty Research Position") setOppAudiences(["faculty"]);
      else if (presetType === "PhD Research Opportunity") setOppAudiences(["scholar"]);
      else if (presetType === "Student Internship") setOppAudiences(["student"]);
      else setOppAudiences(["student", "scholar", "faculty"]);
    }
  }, [searchParams]);

  const loadData = async () => {
    try {
      setLoading(true);
      const isAdminUser = session?.user?.role === "admin";
      const [pubRes, oppRes, appRes, memRes, instsRes] = await Promise.all([
        fetch("/api/public?scope=taxonomy"),
        fetch("/api/internships?scope=institution", { cache: "no-store" }),
        fetch("/api/applications?scope=institution", { cache: "no-store" }),
        fetch("/api/institutions/members", { cache: "no-store" }),
        isAdminUser ? fetch("/api/institutions", { cache: "no-store" }) : Promise.resolve(null),
      ]);

      if (pubRes.ok) {
        const pub = await pubRes.json();
        setDomains(pub.domains || []);
        setSpecializations(pub.specializations || []);
      }

      let resolvedInst: Institution | null = null;
      if (oppRes.ok) {
        const oppData = await oppRes.json();
        setOpportunities(oppData.internships || []);
        if (oppData.institution) resolvedInst = oppData.institution;
      }

      if (instsRes && instsRes.ok) {
        const instData = await instsRes.json();
        const list: Institution[] = instData.institutions || [];
        setAllInstitutions(list);
        if (!resolvedInst && list.length > 0) {
          resolvedInst = list[0];
        }
      }

      if (resolvedInst) setInstitution(resolvedInst);

      if (appRes.ok) {
        const appData = await appRes.json();
        setApplications(appData.applications || []);
      }

      if (memRes.ok) {
        const memData = await memRes.json();
        setMembers(memData.members || []);
        setIsOwner(Boolean(memData.isOwner));
        setCurrentMemberRole(memData.currentMemberRole || null);
      }
    } catch (err) {
      console.error("Failed to load institutional dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (!authLoading && sessionUserId) {
      loadData();
    } else if (!authLoading && !sessionUserId) {
      setLoading(false);
    }
  }, [authLoading, sessionUserId]);

  const switchTab = (tab: InstTab) => {
    setActiveTab(tab);
    router.replace(`/dashboard/institution?tab=${tab}`);
  };

  const toggleAudience = (role: TargetAudienceRole) => {
    setOppAudiences((prev) => {
      if (prev.includes(role)) {
        const next = prev.filter((r) => r !== role);
        return next.length > 0 ? next : prev;
      }
      return [...prev, role];
    });
  };

  const openQuickPost = (type: string, defaultAudiences: TargetAudienceRole[]) => {
    setEditingOpp(null);
    setOppTitle("");
    setOppType(type);
    setOppAudiences(defaultAudiences);
    setOppDescription("");
    setOppSkills([]);
    setOppEligibility("");
    setOppQualifications("");
    setOppDepartment(institution?.departments?.[0] || "");
    setOppInstructions("");
    setOppError("");
    switchTab("post");
  };

  const openEditOpportunity = (opp: Internship) => {
    setEditingOpp(opp);
    setOppTitle(opp.title);
    setOppType(opp.opportunity_type || "Institutional Research Program");
    setOppAudiences(
      opp.target_audiences && opp.target_audiences.length > 0
        ? opp.target_audiences
        : ["student"]
    );
    setOppDomainId(opp.domain_id || "");
    setOppSpecId(opp.specialization_id || "");
    setOppDescription(opp.description);
    setOppSkills(opp.required_skills || []);
    setOppEligibility(opp.eligibility_criteria);
    setOppQualifications(opp.required_qualifications || "");
    setOppDepartment(opp.institution_department || "");
    setOppInstructions(opp.application_instructions || "");
    setOppDuration(opp.duration);
    setOppPositions(opp.available_positions);
    setOppMode(opp.mode);
    setOppStipend(opp.stipend);
    setOppDeadline(opp.application_deadline ? opp.application_deadline.split("T")[0] : "");
    setOppStatus(opp.status);
    setOppError("");
    switchTab("post");
  };

  const handleSaveOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setOppError("");
    if (oppSkills.length === 0) {
      setOppError("Please add at least one required skill.");
      return;
    }
    setSavingOpp(true);
    try {
      const payload = {
        as_institution: true,
        title: oppTitle.trim(),
        opportunity_type: oppType,
        target_audiences: oppAudiences,
        domain_id: oppDomainId || undefined,
        specialization_id: oppSpecId || undefined,
        description: oppDescription.trim(),
        required_skills: oppSkills,
        eligibility_criteria: oppEligibility.trim(),
        required_qualifications: oppQualifications.trim(),
        institution_department: oppDepartment.trim(),
        application_instructions: oppInstructions.trim(),
        duration: oppDuration.trim(),
        available_positions: oppPositions,
        mode: oppMode,
        stipend: oppStipend.trim(),
        application_deadline: oppDeadline,
        status: oppStatus,
      };

      const res = await fetch("/api/internships", {
        method: editingOpp ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingOpp ? { id: editingOpp.id, ...payload } : payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setOppError(data.error || "Failed to save opportunity.");
      } else {
        showToast(
          editingOpp
            ? "Institutional opportunity updated successfully."
            : "Institutional opportunity published successfully!"
        );
        setEditingOpp(null);
        await loadData();
        switchTab("opportunities");
      }
    } catch {
      setOppError("Network error while publishing opportunity.");
    } finally {
      setSavingOpp(false);
    }
  };

  const handleToggleOppStatus = async (opp: Internship) => {
    const nextStatus = opp.status === "Open" ? "Closed" : "Open";
    const res = await fetch("/api/internships", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: opp.id, status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Opportunity marked as ${nextStatus}.`);
      await loadData();
    }
  };

  const handleDeleteOpp = async (oppId: string) => {
    if (!confirm("Delete this institutional opportunity and its associated applications?")) return;
    const res = await fetch(`/api/internships?id=${oppId}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Opportunity deleted.");
      await loadData();
    }
  };

  const handleUpdateApplicationStatus = async (appId: string, status: ApplicationStatus) => {
    setUpdatingApp(true);
    try {
      const res = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: appId,
          status,
          scholar_private_notes: appNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to update application.");
      } else {
        showToast(`Application updated to ${status}.`);
        await loadData();
        setSelectedApp((prev) =>
          prev ? { ...prev, application: { ...prev.application, status, scholar_private_notes: appNotes } } : null
        );
      }
    } finally {
      setUpdatingApp(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberError("");
    setAddingMember(true);
    try {
      const res = await fetch("/api/institutions/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newMemberEmail.trim(),
          role: newMemberRole,
          department: newMemberDept.trim() || "Research Office",
          title: newMemberTitle.trim() || "Authorized Member",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMemberError(data.error || "Failed to add member.");
      } else {
        setNewMemberEmail("");
        setNewMemberDept("");
        setNewMemberTitle("");
        showToast("Authorized institution member added.");
        await loadData();
      }
    } finally {
      setAddingMember(false);
    }
  };

  const handleUpdateMemberRole = async (memberId: string, role: InstitutionRole) => {
    const res = await fetch("/api/institutions/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId, role }),
    });
    if (res.ok) {
      showToast("Member permissions updated.");
      await loadData();
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm("Remove this member's institutional permissions?")) return;
    const res = await fetch(`/api/institutions/members?memberId=${memberId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Institution member removed.");
      await loadData();
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: session.user.email, newPassword }),
    });
    const d = await res.json();
    setPasswordMsg(res.ok ? "Password updated successfully." : d.error || "Failed to update password.");
    if (res.ok) setNewPassword("");
  };

  const handleExportCSV = () => {
    if (!institution) return;
    const csvContent =
      "data:text/csv;charset=utf-8," +
      `Institution,${institution.name}\n` +
      `Type,${institution.type}\n` +
      `Verification Status,${institution.verification_status}\n` +
      `Active Opportunities,${opportunities.filter((o) => o.status === "Open").length}\n` +
      `Total Applications,${applications.length}\n` +
      `Authorized Members,${members.length}\n` +
      `Exported At,${new Date().toISOString()}\n`;
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `${institution.slug || "institution"}-starsky-report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
          <p className="text-sm font-medium text-gray-600">Loading Institutional Command Center...</p>
        </div>
      </div>
    );
  }

  if (!institution) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-gray-200 text-center max-w-md shadow-xs">
          <Building2 className="w-12 h-12 text-[#2563EB] mx-auto mb-3" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Complete Your Institutional Setup</h2>
          <p className="text-xs text-gray-600 mb-6">
            Register or complete your institution profile to unlock opportunity publishing and team management.
          </p>
          <Link
            href="/onboarding/institution"
            className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8]"
          >
            Complete Institutional Onboarding
          </Link>
        </div>
      </div>
    );
  }

  const canManageOps =
    isOwner ||
    session?.user.role === "admin" ||
    ["owner", "admin", "department_coordinator", "research_supervisor"].includes(
      currentMemberRole || ""
    );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-16">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#202124] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Institutional Banner */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#1E3A8A] text-white py-7 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 text-[11px] font-bold border border-blue-400/30">
                {institution.type} • {institution.tier} Portal
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  institution.verification_status === "verified"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : institution.verification_status === "rejected"
                    ? "bg-red-500/20 text-red-200 border border-red-400/30"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                }`}
              >
                {institution.verification_status === "verified"
                  ? "✓ Verified Institution"
                  : institution.verification_status === "rejected"
                  ? "Verification Declined"
                  : "Verification Pending Review"}
              </span>
              {currentMemberRole && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-gray-200 text-[11px] font-semibold capitalize">
                  Role: {currentMemberRole.replace(/_/g, " ")}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{institution.name}</h1>
            <p className="text-xs text-slate-300 mt-1">
              {institution.city}, {institution.state}, {institution.country} • Domain: @
              {institution.domain_email_suffix}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {session?.user.role === "admin" && allInstitutions.length > 1 && (
              <select
                value={institution.id}
                onChange={(e) => {
                  const found = allInstitutions.find((i) => i.id === e.target.value);
                  if (found) setInstitution(found);
                }}
                className="bg-slate-800 text-white border border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                {allInstitutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            )}
            <Link
              href="/dashboard/institution/assessments"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <Award className="w-4 h-4" />
              <span>Assessment Center</span>
            </Link>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Report</span>
            </button>
            {canManageOps && (
              <button
                type="button"
                onClick={() => openQuickPost("Institutional Research Program", ["student", "scholar", "faculty"])}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Publish Opportunity</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Dashboard Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-5 sticky top-24 shadow-xs">
              <nav className="space-y-1">
                {(
                  [
                    { id: "overview", label: "Institutional Overview", icon: LayoutDashboard },
                    { id: "profile", label: "Institution Profile", icon: Building2 },
                    { id: "post", label: "Post Opportunity", icon: Plus, hidden: !canManageOps },
                    {
                      id: "opportunities",
                      label: "Manage Opportunities",
                      icon: BookOpen,
                      badge: opportunities.length,
                    },
                    {
                      id: "applications",
                      label: "Manage Applications",
                      icon: FileText,
                      badge: applications.length,
                    },
                    { id: "collaborations", label: "Research Collaborations", icon: Sparkles },
                    { id: "members", label: "Institution Members", icon: Users, badge: members.length },
                    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount || undefined },
                    { id: "settings", label: "Account Settings", icon: Settings },
                  ] as Array<{
                    id: InstTab;
                    label: string;
                    icon: React.ComponentType<{ className?: string }>;
                    badge?: number;
                    hidden?: boolean;
                  }>
                )
                  .filter((t) => !t.hidden)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchTab(item.id)}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-[#2563EB] text-white shadow-xs"
                            : "text-gray-700 hover:bg-gray-50 hover:text-[#2563EB]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 ${active ? "text-white" : "text-[#2563EB]"}`} />
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              active ? "bg-white/20 text-white" : "bg-blue-50 text-[#2563EB]"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </nav>

              {/* Quick Create Shortcuts */}
              {canManageOps && (
                <div className="pt-4 border-t border-gray-200 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1">
                    Quick Publish Shortcuts
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickPost("Student Internship", ["student"])}
                    className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-blue-50 text-xs font-semibold text-gray-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    + Post Student Internship
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickPost("PhD Research Opportunity", ["scholar"])}
                    className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-blue-50 text-xs font-semibold text-gray-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    + Post Research Project (PhD)
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickPost("Faculty Research Position", ["faculty"])}
                    className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-blue-50 text-xs font-semibold text-gray-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    + Post Faculty Opportunity
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openQuickPost("Research Team Recruitment", ["student", "scholar", "faculty"])
                    }
                    className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-blue-50 text-xs font-semibold text-gray-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    + Research Team Recruitment
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content Panel */}
          <div className="lg:col-span-9 space-y-6">
            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                    <span className="text-xs font-semibold text-gray-500">Published Opportunities</span>
                    <div className="text-2xl font-black text-gray-900 mt-1">{opportunities.length}</div>
                    <span className="text-[11px] text-emerald-600 font-semibold">
                      {opportunities.filter((o) => o.status === "Open").length} currently open
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                    <span className="text-xs font-semibold text-gray-500">Total Applications</span>
                    <div className="text-2xl font-black text-gray-900 mt-1">{applications.length}</div>
                    <span className="text-[11px] text-[#2563EB] font-semibold">
                      Across Students, PhDs &amp; Faculty
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                    <span className="text-xs font-semibold text-gray-500">Authorized Members</span>
                    <div className="text-2xl font-black text-gray-900 mt-1">{members.length}</div>
                    <span className="text-[11px] text-gray-500">Team coordinators &amp; leads</span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                    <span className="text-xs font-semibold text-gray-500">Verification Status</span>
                    <div className="text-sm font-extrabold text-gray-900 mt-2 capitalize">
                      {institution.verification_status}
                    </div>
                    <span className="text-[11px] text-gray-500">{institution.accreditation}</span>
                  </div>
                </div>

                {/* Departments & Protocol */}
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs">
                    <h3 className="font-bold text-gray-900 text-sm mb-3 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#2563EB]" />
                      <span>Participating Departments &amp; Research Centers</span>
                    </h3>
                    {institution.departments && institution.departments.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {institution.departments.map((d, i) => (
                          <span
                            key={i}
                            className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500">
                        No departments added yet. Update your Institution Profile to list departments.
                      </p>
                    )}
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs">
                    <h3 className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                      <span>Multi-Audience Targeting Active</span>
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Your institutional portal can target <strong>Students</strong>,{" "}
                      <strong>PhD Scholars</strong>, <strong>Faculty / Professors</strong>, or{" "}
                      <strong>All Eligible Audiences</strong> per listing. STARSKY automatically
                      enforces role-based eligibility on discovery and application submission.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PROFILE */}
            {activeTab === "profile" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">Institution Profile</h2>
                    <p className="text-xs text-gray-500">
                      Official institutional metadata and verification credentials.
                    </p>
                  </div>
                  {isOwner && (
                    <Link
                      href="/onboarding/institution"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Full Profile</span>
                    </Link>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="text-gray-500 font-semibold">Institution Name</div>
                    <div className="text-gray-900 font-bold mt-1">{institution.name}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="text-gray-500 font-semibold">Institution Type &amp; Code</div>
                    <div className="text-gray-900 font-bold mt-1">
                      {institution.type} ({institution.code})
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="text-gray-500 font-semibold">Primary Contact</div>
                    <div className="text-gray-900 font-bold mt-1">
                      {institution.contact_person_name}{" "}
                      {institution.contact_designation ? `(${institution.contact_designation})` : ""}
                    </div>
                    <div className="text-gray-600 mt-0.5">{institution.contact_person_email}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                    <div className="text-gray-500 font-semibold">Website &amp; Location</div>
                    <div className="text-gray-900 font-bold mt-1">
                      {institution.city}, {institution.state}, {institution.country}
                    </div>
                    {institution.website_url && (
                      <a
                        href={institution.website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2563EB] hover:underline inline-flex items-center gap-1 mt-0.5"
                      >
                        <Globe className="w-3 h-3" />
                        <span>{institution.website_url}</span>
                      </a>
                    )}
                  </div>
                </div>

                {institution.description && (
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700 leading-relaxed">
                    <div className="font-bold text-gray-900 mb-1">About Institution</div>
                    {institution.description}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: POST / EDIT OPPORTUNITY */}
            {activeTab === "post" && canManageOps && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">
                      {editingOpp ? "Edit Institutional Opportunity" : "Publish Institutional Research Opportunity"}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Create opportunities for Students, PhD Scholars, Faculty, or All Eligible Audiences.
                    </p>
                  </div>
                  {editingOpp && (
                    <button
                      type="button"
                      onClick={() => setEditingOpp(null)}
                      className="text-xs font-semibold text-gray-500 hover:text-gray-900 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {oppError && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{oppError}</span>
                  </div>
                )}

                <form onSubmit={handleSaveOpportunity} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Opportunity Title <span className="text-[#2563EB]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        minLength={5}
                        value={oppTitle}
                        onChange={(e) => setOppTitle(e.target.value)}
                        placeholder="e.g. Interdisciplinary Climate AI Research Project"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Opportunity Category <span className="text-[#2563EB]">*</span>
                      </label>
                      <select
                        value={oppType}
                        onChange={(e) => setOppType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-[#2563EB]"
                      >
                        {INSTITUTION_OPPORTUNITY_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Target Audience Selection */}
                  <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-900">
                      Target Eligible Audiences <span className="text-[#2563EB]">*</span>
                    </label>
                    <p className="text-[11px] text-gray-600">
                      Select one or more academic roles allowed to discover and apply for this opportunity.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { key: "student", label: "Students (UG / PG)" },
                          { key: "scholar", label: "PhD Scholars" },
                          { key: "faculty", label: "Faculty / Professors" },
                        ] as const
                      ).map((aud) => {
                        const active = oppAudiences.includes(aud.key);
                        return (
                          <button
                            key={aud.key}
                            type="button"
                            onClick={() => toggleAudience(aud.key)}
                            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#2563EB] text-white border-[#2563EB]"
                                : "bg-white text-gray-700 border-gray-300 hover:border-[#2563EB]"
                            }`}
                          >
                            {active ? "✓ " : ""}
                            {aud.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setOppAudiences(["student", "scholar", "faculty"])}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-blue-300 bg-white text-blue-700 hover:bg-blue-50 cursor-pointer"
                      >
                        All Eligible Audiences
                      </button>
                    </div>
                  </div>

                  {domains.length > 0 && (
                    <CascadingAcademicSelector
                      domains={domains}
                      specializations={specializations}
                      domainId={oppDomainId}
                      specializationId={oppSpecId}
                      required={false}
                      onChange={(sel) => {
                        setOppDomainId(sel.domainId);
                        setOppSpecId(sel.specializationId);
                      }}
                    />
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                      Detailed Research Description <span className="text-[#2563EB]">*</span>
                    </label>
                    <textarea
                      required
                      minLength={20}
                      rows={4}
                      value={oppDescription}
                      onChange={(e) => setOppDescription(e.target.value)}
                      placeholder="Describe the research scope, institutional lab facilities, expected deliverables, and team structure..."
                      className="w-full p-3.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <TagInput
                    label="Required Skills"
                    values={oppSkills}
                    onChange={setOppSkills}
                    placeholder="e.g. Python, Wet Lab Techniques, Grant Writing, Data Modeling"
                    required
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Eligibility Criteria <span className="text-[#2563EB]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={oppEligibility}
                        onChange={(e) => setOppEligibility(e.target.value)}
                        placeholder="e.g. Open to PhD Scholars and Faculty in Computational Sciences"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Required Qualifications
                      </label>
                      <input
                        type="text"
                        value={oppQualifications}
                        onChange={(e) => setOppQualifications(e.target.value)}
                        placeholder="e.g. M.Tech / PhD / Prior peer-reviewed publications"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Hosting Department / Lab
                      </label>
                      <input
                        type="text"
                        value={oppDepartment}
                        onChange={(e) => setOppDepartment(e.target.value)}
                        placeholder="e.g. Centre for Interdisciplinary Research"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Application Instructions
                      </label>
                      <input
                        type="text"
                        value={oppInstructions}
                        onChange={(e) => setOppInstructions(e.target.value)}
                        placeholder="e.g. Attach CV and 1-page research statement"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Working Mode
                      </label>
                      <select
                        value={oppMode}
                        onChange={(e) => setOppMode(e.target.value as "Remote" | "On-site" | "Hybrid")}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-xs"
                      >
                        <option value="Hybrid">Hybrid</option>
                        <option value="Remote">Online / Remote</option>
                        <option value="On-site">Offline / On-site</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Duration
                      </label>
                      <input
                        type="text"
                        required
                        value={oppDuration}
                        onChange={(e) => setOppDuration(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Positions
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={oppPositions}
                        onChange={(e) => setOppPositions(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Stipend / Grant Support
                      </label>
                      <input
                        type="text"
                        value={oppStipend}
                        onChange={(e) => setOppStipend(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Application Deadline
                      </label>
                      <input
                        type="date"
                        required
                        value={oppDeadline}
                        onChange={(e) => setOppDeadline(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-800 mb-1">
                        Listing Status
                      </label>
                      <select
                        value={oppStatus}
                        onChange={(e) => setOppStatus(e.target.value as "Open" | "Closed" | "Draft")}
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-xs"
                      >
                        <option value="Open">Open (Published)</option>
                        <option value="Draft">Draft (Hidden)</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={savingOpp}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
                    >
                      {savingOpp ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>{editingOpp ? "Save Opportunity Changes" : "Publish Institutional Opportunity"}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 4: MANAGE OPPORTUNITIES */}
            {activeTab === "opportunities" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">
                      Institutional Opportunities ({opportunities.length})
                    </h2>
                    <p className="text-xs text-gray-500">
                      Edit, open/close, or delete research openings published by {institution.name}.
                    </p>
                  </div>
                  {canManageOps && (
                    <button
                      type="button"
                      onClick={() => openQuickPost("Institutional Research Program", ["student", "scholar", "faculty"])}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Opportunity</span>
                    </button>
                  )}
                </div>

                {opportunities.length === 0 ? (
                  <div className="p-10 text-center rounded-xl bg-gray-50 border border-dashed border-gray-300 space-y-3">
                    <BookOpen className="w-8 h-8 text-gray-400 mx-auto" />
                    <p className="text-xs text-gray-600">
                      No institutional opportunities published yet.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {opportunities.map((opp) => (
                      <div
                        key={opp.id}
                        className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-gray-900">{opp.title}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                opp.status === "Open"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : opp.status === "Draft"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-gray-100 text-gray-600 border border-gray-200"
                              }`}
                            >
                              {opp.status}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                              {opp.opportunity_type || "Institutional Opportunity"}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500">
                            Eligible:{" "}
                            <strong className="text-gray-700">
                              {(opp.target_audiences || ["student"]).join(", ")}
                            </strong>{" "}
                            • {opp.mode} • {opp.duration} • Deadline: {opp.application_deadline}
                          </div>
                        </div>

                        {canManageOps && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditOpportunity(opp)}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleOppStatus(opp)}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                            >
                              {opp.status === "Open" ? "Close" : "Reopen"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOpp(opp.id)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete opportunity"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: MANAGE APPLICATIONS */}
            {activeTab === "applications" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-4">
                  <h2 className="text-lg font-extrabold text-gray-900">
                    Incoming Applications ({applications.length})
                  </h2>
                  <p className="text-xs text-gray-500">
                    Review student, PhD scholar, and faculty applications submitted to {institution.name}.
                  </p>
                </div>

                {applications.length === 0 ? (
                  <div className="p-10 text-center rounded-xl bg-gray-50 border border-dashed border-gray-300 text-xs text-gray-500">
                    No applications received yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {applications.map((item) => (
                      <div
                        key={item.application.id}
                        className="p-4 rounded-xl border border-gray-200 bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-gray-900">
                              {item.application.student_full_name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase">
                              {item.application.applicant_role || "student"}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-[10px] font-bold">
                              {item.application.status}
                            </span>
                          </div>
                          <div className="text-xs text-gray-600 mt-1">
                            Applied for: <strong>{item.internship.title}</strong> •{" "}
                            {item.application.college_university} ({item.application.degree})
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedApp(item);
                            setAppNotes(item.application.scholar_private_notes || "");
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] shrink-0 cursor-pointer"
                        >
                          Review Candidate
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: COLLABORATIONS */}
            {activeTab === "collaborations" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-5">
                <h2 className="text-lg font-extrabold text-gray-900">
                  Institutional Research Collaborations
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Discover verified PhD scholars, faculty leads, and peer research laboratories across
                  STARSKY for joint proposals, sponsored research, and academic exchanges.
                </p>
                <div className="grid sm:grid-cols-3 gap-4">
                  <Link
                    href="/explore?tab=scholars"
                    className="p-4 rounded-xl border border-gray-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition-colors"
                  >
                    <GraduationCap className="w-5 h-5 text-[#2563EB] mb-2" />
                    <div className="font-bold text-sm text-gray-900">Explore Researchers</div>
                    <p className="text-xs text-gray-500 mt-1">
                      Browse verified PhD scholars and faculty leads across 9 academic domains.
                    </p>
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      openQuickPost("Interdisciplinary Research Project", ["scholar", "faculty"])
                    }
                    className="text-left p-4 rounded-xl border border-gray-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5 text-[#2563EB] mb-2" />
                    <div className="font-bold text-sm text-gray-900">Launch Joint Project</div>
                    <p className="text-xs text-gray-500 mt-1">
                      Publish an interdisciplinary call targeting PhD Scholars and Faculty.
                    </p>
                  </button>
                  <Link
                    href="/institutions"
                    className="p-4 rounded-xl border border-gray-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition-colors"
                  >
                    <Building2 className="w-5 h-5 text-[#2563EB] mb-2" />
                    <div className="font-bold text-sm text-gray-900">Partner Network</div>
                    <p className="text-xs text-gray-500 mt-1">
                      View accredited universities and research institutes in STARSKY.
                    </p>
                  </Link>
                </div>
              </div>
            )}

            {/* TAB 7: INSTITUTION MEMBERS (OWNER-ONLY MANAGEMENT) */}
            {activeTab === "members" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
                <div className="border-b border-gray-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">
                      Institutional Team &amp; Permissions ({members.length})
                    </h2>
                    <p className="text-xs text-gray-500">
                      Only the primary institutional account owner can add, modify, or remove authorized members.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                      isOwner
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {isOwner ? "Owner Access Granted" : "Member View (Owner-Only Edits)"}
                  </span>
                </div>

                {isOwner ? (
                  <form
                    onSubmit={handleAddMember}
                    className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3"
                  >
                    <div className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4 text-[#2563EB]" />
                      <span>Authorize Existing STARSKY User as Institution Member</span>
                    </div>
                    {memberError && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                        {memberError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="email"
                        required
                        value={newMemberEmail}
                        onChange={(e) => setNewMemberEmail(e.target.value)}
                        placeholder="user@institution.edu"
                        className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      />
                      <select
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value as InstitutionRole)}
                        className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      >
                        <option value="admin">Institutional Admin</option>
                        <option value="department_coordinator">Department Coordinator</option>
                        <option value="research_supervisor">Research Supervisor</option>
                        <option value="read_only">Read-Only Observer</option>
                      </select>
                      <input
                        type="text"
                        value={newMemberDept}
                        onChange={(e) => setNewMemberDept(e.target.value)}
                        placeholder="Department"
                        className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={addingMember}
                        className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {addingMember ? "Adding..." : "Add Member"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    You are viewing this directory as an authorized institution member. Owner-only settings
                    and member management are restricted to the primary institutional owner.
                  </div>
                )}

                <div className="divide-y divide-gray-200 border border-gray-200 rounded-xl overflow-hidden">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                    >
                      <div>
                        <div className="font-bold text-xs text-gray-900">
                          {m.profile?.full_name || m.title}{" "}
                          <span className="text-gray-400 font-normal">({m.profile?.email || m.profile_id})</span>
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {m.department} • {m.title}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {m.role === "owner" ? (
                          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                            Primary Owner
                          </span>
                        ) : isOwner ? (
                          <>
                            <select
                              value={m.role}
                              onChange={(e) =>
                                handleUpdateMemberRole(m.id, e.target.value as InstitutionRole)
                              }
                              className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs bg-white"
                            >
                              <option value="admin">Admin</option>
                              <option value="department_coordinator">Coordinator</option>
                              <option value="research_supervisor">Supervisor</option>
                              <option value="read_only">Read-Only</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.id)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-semibold capitalize">
                            {m.role.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 8: NOTIFICATIONS */}
            {activeTab === "notifications" && (
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
                <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">Notifications</h2>
                    <p className="text-xs text-gray-500">Verification status and incoming candidate alerts.</p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(undefined, true)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-gray-200">
                  {notifications.length === 0 ? (
                    <div className="p-10 text-center text-xs text-gray-500">No notifications yet.</div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.is_read && markNotificationRead(n.id, false)}
                        className={`p-4 cursor-pointer hover:bg-gray-50 ${!n.is_read ? "bg-blue-50/40" : ""}`}
                      >
                        <div className="text-xs font-bold text-gray-900">{n.title}</div>
                        <p className="text-xs text-gray-600 mt-1">{n.message}</p>
                        <span className="text-[10px] text-gray-400 mt-1 block">
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 9: ACCOUNT SETTINGS */}
            {activeTab === "settings" && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs max-w-xl space-y-5">
                <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#2563EB]" />
                  <span>Account Security &amp; Settings</span>
                </h2>
                {passwordMsg && (
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                    {passwordMsg}
                  </div>
                )}
                <form onSubmit={handlePasswordChange} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-800 mb-1">
                      New Account Password (min 8 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
                  >
                    Update Password
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Candidate Review Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  {selectedApp.application.student_full_name}
                </h3>
                <p className="text-xs text-gray-500">
                  Role: <strong className="uppercase">{selectedApp.application.applicant_role || "student"}</strong>{" "}
                  • {selectedApp.application.college_university} • {selectedApp.application.degree}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-gray-700">
              <div>
                <div className="font-bold text-gray-900 mb-1">Statement of Purpose</div>
                <p className="p-3 rounded-xl bg-gray-50 border border-gray-200 leading-relaxed">
                  {selectedApp.application.statement_of_purpose}
                </p>
              </div>
              <div>
                <div className="font-bold text-gray-900 mb-1">Relevant Research Experience</div>
                <p className="p-3 rounded-xl bg-gray-50 border border-gray-200 leading-relaxed">
                  {selectedApp.application.relevant_experience}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedApp.application.resume_url && (
                  <a
                    href={selectedApp.application.resume_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] font-bold hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Resume / CV</span>
                  </a>
                )}
              </div>
              <div>
                <label className="block font-bold text-gray-900 mb-1">Internal Evaluation Notes</label>
                <textarea
                  rows={2}
                  value={appNotes}
                  onChange={(e) => setAppNotes(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-gray-300 text-xs"
                />
              </div>
            </div>

            {canManageOps && (
              <div className="pt-3 border-t border-gray-200 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() => handleUpdateApplicationStatus(selectedApp.application.id, "Shortlisted")}
                  className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                >
                  Shortlist
                </button>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() => handleUpdateApplicationStatus(selectedApp.application.id, "Accepted")}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  Accept Candidate
                </button>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() => handleUpdateApplicationStatus(selectedApp.application.id, "Rejected")}
                  className="px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function InstitutionalDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
          <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" />
        </div>
      }
    >
      <InstitutionDashboardContent />
    </Suspense>
  );
}
