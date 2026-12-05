"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  AcademicDomain,
  ApplicationStatus,
  EnrichedApplication,
  Internship,
  Specialization,
} from "@/types/database";
import { TagInput } from "@/components/TagInput";
import { CascadingAcademicSelector } from "@/components/CascadingAcademicSelector";

type FacultyTab =
  | "overview"
  | "internships"
  | "applications"
  | "collaborations"
  | "notifications"
  | "profile"
  | "settings";

const FACULTY_OPPORTUNITY_TYPES = [
  "Research Internship",
  "Research Assistantship",
  "Research Project",
  "Collaborative Research",
  "Research Team Recruitment",
];

function FacultyDashboardContent({ initialTab = "overview" }: { initialTab?: FacultyTab }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, notifications, loading: authLoading, logout, refreshSession, markNotificationRead } = useAuth();

  const [activeTab, setActiveTab] = useState<FacultyTab>(initialTab);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [applications, setApplications] = useState<EnrichedApplication[]>([]);
  const [submittedApplications, setSubmittedApplications] = useState<EnrichedApplication[]>([]);
  const [domains, setDomains] = useState<AcademicDomain[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Application Filter & Search state
  const [selectedInternshipFilter, setSelectedInternshipFilter] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Selected Student Application Modal State
  const [selectedApp, setSelectedApp] = useState<EnrichedApplication | null>(null);
  const [privateNotes, setPrivateNotes] = useState("");
  const [updatingApp, setUpdatingApp] = useState(false);
  const [statusActionMessage, setStatusActionMessage] = useState("");

  // Post / Edit Opportunity Modal State
  const [internshipModalOpen, setInternshipModalOpen] = useState(false);
  const [editingInternship, setEditingInternship] = useState<Internship | null>(null);
  const [modalTitle, setModalTitle] = useState("");
  const [modalOpportunityType, setModalOpportunityType] = useState("Research Internship");
  const [modalTargetAudiences, setModalTargetAudiences] = useState<("student" | "scholar")[]>(["student"]);
  const [modalDomainId, setModalDomainId] = useState("");
  const [modalSpecId, setModalSpecId] = useState("");
  const [modalDescription, setModalDescription] = useState("");
  const [modalSkills, setModalSkills] = useState<string[]>([]);
  const [modalEligibility, setModalEligibility] = useState("");
  const [modalQualifications, setModalQualifications] = useState("");
  const [modalDepartment, setModalDepartment] = useState("");
  const [modalInstructions, setModalInstructions] = useState("");
  const [modalDuration, setModalDuration] = useState("8 Weeks");
  const [modalPositions, setModalPositions] = useState(2);
  const [modalMode, setModalMode] = useState<"Remote" | "On-site" | "Hybrid">("Hybrid");
  const [modalStipend, setModalStipend] = useState("Academic Credit / Certificate");
  const [modalDeadline, setModalDeadline] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [modalStatus, setModalStatus] = useState<"Open" | "Closed" | "Draft">("Open");
  const [savingInternship, setSavingInternship] = useState(false);
  const [modalError, setModalError] = useState("");

  // Settings State
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");

  // Sync tab & quick-post action with URL
  useEffect(() => {
    const tabParam = searchParams.get("tab") as FacultyTab | null;
    if (
      tabParam &&
      ["overview", "internships", "applications", "collaborations", "notifications", "profile", "settings"].includes(
        tabParam
      )
    ) {
      setActiveTab(tabParam);
    }
    const actionParam = searchParams.get("action");
    if (actionParam === "post") {
      handleOpenCreateModal("Research Team Recruitment");
    } else if (actionParam === "post-project") {
      handleOpenCreateModal("Research Project");
    }
  }, [searchParams]);

  const handleTabClick = (tab: FacultyTab) => {
    setActiveTab(tab);
    router.replace(`/dashboard/faculty?tab=${tab}`);
  };

  // Fetch faculty internships and applications
  const loadDashboardData = async () => {
    try {
      setLoadingData(true);
      const [intRes, appRes, pubRes] = await Promise.all([
        fetch("/api/internships"),
        fetch("/api/applications"),
        fetch("/api/public?scope=taxonomy"),
      ]);

      if (intRes.ok) {
        const intData = await intRes.json();
        setInternships(intData.internships || []);
      }
      if (appRes.ok) {
        const appData = await appRes.json();
        setApplications(appData.applications || []);
        setSubmittedApplications(appData.submittedApplications || []);
      }
      if (pubRes.ok) {
        const pubData = await pubRes.json();
        setDomains(pubData.domains || []);
        setSpecializations(pubData.specializations || []);
      }
    } catch (err) {
      console.error("Failed to load faculty dashboard data:", err);
    } finally {
      setLoadingData(false);
    }
  };

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (sessionUserId) {
      loadDashboardData();
    }
  }, [sessionUserId]);

  // Open Create Opportunity Modal
  const handleOpenCreateModal = (defaultType?: string | React.MouseEvent) => {
    const resolvedType = typeof defaultType === "string" ? defaultType : "Research Internship";
    setEditingInternship(null);
    setModalTitle("");
    setModalOpportunityType(resolvedType);
    setModalTargetAudiences(
      resolvedType === "Research Project" || resolvedType === "Collaborative Research"
        ? ["student", "scholar"]
        : ["student"]
    );
    setModalDomainId(session?.facultyProfile?.domain_id || "");
    setModalSpecId(session?.facultyProfile?.specialization_id || "");
    setModalDescription("");
    setModalSkills([]);
    setModalEligibility(
      "Enrolled university students or doctoral scholars with foundational coursework and interest in research."
    );
    setModalQualifications("");
    setModalDepartment(
      session?.facultyProfile
        ? `${session.facultyProfile.department}, ${session.facultyProfile.university_institution}`
        : ""
    );
    setModalInstructions("");
    setModalDuration("8 Weeks");
    setModalPositions(2);
    setModalMode("Hybrid");
    setModalStipend("Academic Credit / Certificate");
    setModalDeadline(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
    setModalStatus("Open");
    setModalError("");
    setInternshipModalOpen(true);
  };

  // Open Edit Opportunity Modal
  const handleOpenEditModal = (int: Internship) => {
    setEditingInternship(int);
    setModalTitle(int.title);
    setModalOpportunityType(int.opportunity_type || "Research Internship");
    const aud = (int.target_audiences || ["student"]).filter(
      (a): a is "student" | "scholar" => a === "student" || a === "scholar"
    );
    setModalTargetAudiences(aud.length > 0 ? aud : ["student"]);
    setModalDomainId(int.domain_id || session?.facultyProfile?.domain_id || "");
    setModalSpecId(int.specialization_id || session?.facultyProfile?.specialization_id || "");
    setModalDescription(int.description);
    setModalSkills(int.required_skills || []);
    setModalEligibility(int.eligibility_criteria);
    setModalQualifications(int.required_qualifications || "");
    setModalDepartment(int.institution_department || "");
    setModalInstructions(int.application_instructions || "");
    setModalDuration(int.duration);
    setModalPositions(int.available_positions);
    setModalMode(int.mode);
    setModalStipend(int.stipend);
    setModalDeadline(int.application_deadline ? int.application_deadline.split("T")[0] : "");
    setModalStatus(int.status);
    setModalError("");
    setInternshipModalOpen(true);
  };

  const toggleFacultyAudience = (aud: "student" | "scholar") => {
    setModalTargetAudiences((prev) => {
      if (prev.includes(aud)) {
        const next = prev.filter((a) => a !== aud);
        return next.length > 0 ? next : prev;
      }
      return [...prev, aud];
    });
  };

  // Save Opportunity (Create or Update)
  const handleSaveInternship = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInternship(true);
    setModalError("");

    const payload = {
      title: modalTitle.trim(),
      opportunity_type: modalOpportunityType,
      target_audiences: modalTargetAudiences,
      domain_id: modalDomainId || undefined,
      specialization_id: modalSpecId || undefined,
      description: modalDescription.trim(),
      required_skills: modalSkills,
      eligibility_criteria: modalEligibility.trim(),
      required_qualifications: modalQualifications.trim(),
      institution_department: modalDepartment.trim(),
      application_instructions: modalInstructions.trim(),
      duration: modalDuration.trim(),
      available_positions: modalPositions,
      mode: modalMode,
      stipend: modalStipend.trim(),
      application_deadline: modalDeadline,
      status: modalStatus,
    };

    try {
      if (editingInternship) {
        const res = await fetch("/api/internships", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingInternship.id, ...payload }),
        });
        const data = await res.json();
        if (!res.ok) {
          setModalError(data.error || "Failed to update opportunity.");
        } else {
          setInternshipModalOpen(false);
          await loadDashboardData();
        }
      } else {
        const res = await fetch("/api/internships", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setModalError(data.error || "Failed to publish opportunity.");
        } else {
          setInternshipModalOpen(false);
          await loadDashboardData();
        }
      }
    } catch {
      setModalError("Network error while saving opportunity.");
    } finally {
      setSavingInternship(false);
    }
  };

  // Toggle Internship Status (Open / Closed)
  const handleToggleStatus = async (int: Internship) => {
    const nextStatus = int.status === "Open" ? "Closed" : "Open";
    try {
      const res = await fetch("/api/internships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: int.id, status: nextStatus }),
      });
      if (res.ok) {
        await loadDashboardData();
      }
    } catch (err) {
      console.error("Failed to toggle internship status:", err);
    }
  };

  // Delete Internship
  const handleDeleteInternship = async (intId: string) => {
    if (!confirm("Are you sure you want to delete this research internship? All associated student applications will be removed.")) {
      return;
    }
    try {
      const res = await fetch(`/api/internships?id=${intId}`, { method: "DELETE" });
      if (res.ok) {
        await loadDashboardData();
      }
    } catch (err) {
      console.error("Failed to delete internship:", err);
    }
  };

  // Update Application Status (Shortlisted, Accepted, Rejected)
  const handleUpdateApplicationStatus = async (
    applicationId: string,
    newStatus: ApplicationStatus,
    notes?: string
  ) => {
    setUpdatingApp(true);
    setStatusActionMessage("");
    try {
      const res = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId,
          status: newStatus,
          scholar_private_notes: notes !== undefined ? notes : privateNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusActionMessage(`Candidate status successfully updated to '${newStatus}'.`);
        await loadDashboardData();
        if (selectedApp) {
          setSelectedApp((prev) =>
            prev
              ? {
                  ...prev,
                  application: {
                    ...prev.application,
                    status: newStatus,
                    scholar_private_notes: notes !== undefined ? notes : privateNotes,
                  },
                }
              : null
          );
        }
      } else {
        setStatusActionMessage(data.error || "Failed to update status.");
      }
    } catch {
      setStatusActionMessage("Network error while updating applicant.");
    } finally {
      setUpdatingApp(false);
    }
  };

  // Save private notes without changing status
  const handleSaveNotes = async () => {
    if (!selectedApp) return;
    setUpdatingApp(true);
    setStatusActionMessage("");
    try {
      const res = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: selectedApp.application.id,
          scholar_private_notes: privateNotes,
        }),
      });
      if (res.ok) {
        setStatusActionMessage("Faculty private notes saved.");
        await loadDashboardData();
      }
    } catch {
      setStatusActionMessage("Failed to save private notes.");
    } finally {
      setUpdatingApp(false);
    }
  };

  // Password reset handler
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      if (res.ok) {
        setPasswordMsg("Password updated successfully.");
        setNewPassword("");
      } else {
        setPasswordMsg("Failed to update password.");
      }
    } catch {
      setPasswordMsg("Network error.");
    }
  };

  if (authLoading || !session) {
    return (
      <div className="p-16 text-center text-sm text-[#666666] flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#F97316] mb-3" />
        <span>Loading Professor & Faculty Dashboard...</span>
      </div>
    );
  }

  const facultyProfile = session.scholarProfile || session.facultyProfile;
  const activeInternshipsCount = internships.filter((i) => i.status === "Open").length;
  const pendingApplicationsCount = applications.filter(
    (a) => a.application.status === "Submitted" || a.application.status === "Under Review"
  ).length;
  const shortlistedCount = applications.filter((a) => a.application.status === "Shortlisted").length;
  const acceptedCount = applications.filter((a) => a.application.status === "Accepted").length;

  // Filtered applications
  const filteredApplications = applications.filter((item) => {
    if (selectedInternshipFilter !== "all" && item.application.internship_id !== selectedInternshipFilter) {
      return false;
    }
    if (selectedStatusFilter !== "all" && item.application.status !== selectedStatusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.application.student_full_name.toLowerCase().includes(q);
      const matchUniv = item.application.college_university.toLowerCase().includes(q);
      const matchSkills = item.application.technical_skills?.some((s) => s.toLowerCase().includes(q));
      return matchName || matchUniv || matchSkills;
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Accepted":
        return "bg-green-50 text-green-700 border-green-200";
      case "Shortlisted":
        return "bg-blue-50 text-[#2563EB] border-blue-200";
      case "Under Review":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "Rejected":
        return "bg-red-50 text-red-700 border-red-200";
      case "Withdrawn":
        return "bg-gray-100 text-gray-600 border-gray-200";
      default:
        return "bg-[#F7F8FA] text-[#202124] border-[#E5E7EB]";
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* FACULTY SIDEBAR */}
          <aside className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-6 sticky top-24 shadow-xs">
              {/* Profile Card Summary */}
              <div className="flex items-center gap-3 pb-4 border-b border-[#E5E7EB]">
                <img
                  src={session.user.avatar_url || "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"}
                  alt={session.user.full_name}
                  className="w-12 h-12 rounded-xl object-cover border border-[#E5E7EB]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-bold text-[#202124] truncate">
                      {session.user.full_name}
                    </p>
                    <ShieldCheck className="w-4 h-4 text-[#F97316] shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#F97316] font-bold">
                    {facultyProfile?.designation || "Faculty / Professor"}
                  </p>
                  <p className="text-[11px] text-[#666666] truncate">
                    {facultyProfile?.university_institution || "Academic Institution"}
                  </p>
                </div>
              </div>

              {/* Navigation Items */}
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleTabClick("overview")}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "overview"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#F97316]" />
                  <span>Dashboard Overview</span>
                </button>

                <button
                  type="button"
                  data-tab="internships"
                  onClick={() => handleTabClick("internships")}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "internships"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4 text-[#F97316]" />
                    <span>My Internships</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F7F8FA] text-[#202124] text-[10px] font-bold">
                    {internships.length}
                  </span>
                </button>

                <button
                  type="button"
                  data-tab="applications"
                  onClick={() => handleTabClick("applications")}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "applications"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Users className="w-4 h-4 text-[#F97316]" />
                    <span>Student Applicants</span>
                  </span>
                  {pendingApplicationsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F97316] text-white text-[10px] font-bold">
                      {pendingApplicationsCount}
                    </span>
                  )}
                </button>

                <Link
                  href="/dashboard/faculty/assessments"
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#666666] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <Award className="w-4 h-4 text-[#2563EB]" />
                    <span>Assessment Center</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                    Studio
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => handleTabClick("collaborations")}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "collaborations"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-[#F97316]" />
                    <span>Research Collaborations</span>
                  </span>
                  {submittedApplications.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F7F8FA] text-[#202124] text-[10px] font-bold">
                      {submittedApplications.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTabClick("notifications")}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "notifications"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#F97316]" />
                    <span>Notifications</span>
                  </span>
                  {notifications.filter((n) => !n.is_read).length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold">
                      {notifications.filter((n) => !n.is_read).length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTabClick("profile")}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "profile"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <User className="w-4 h-4 text-[#F97316]" />
                  <span>Research Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabClick("settings")}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === "settings"
                      ? "bg-[#202124] text-white"
                      : "text-[#666666] hover:bg-[#F7F8FA] hover:text-[#202124]"
                  }`}
                >
                  <Settings className="w-4 h-4 text-[#F97316]" />
                  <span>Account Settings</span>
                </button>
              </nav>

              {/* Quick Action Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal("Research Internship")}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post an Internship</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal("Research Project")}
                  className="w-full py-2.5 px-3 rounded-xl bg-white border border-blue-200 text-[#2563EB] text-xs font-bold hover:bg-blue-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Post a Research Project</span>
                </button>
              </div>

              {/* Logout Button */}
              <div className="pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT AREA */}
          <main className="lg:col-span-9 space-y-6">
            {/* VIEW 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {/* Hero Banner */}
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-orange-100 text-[#F97316]">
                          Faculty Hiring Portal
                        </span>
                        <span className="text-xs text-[#666666]">
                          {facultyProfile?.department || "Department"}
                        </span>
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#202124] tracking-tight">
                        Welcome, {session.user.full_name}
                      </h1>
                      <p className="text-xs sm:text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
                        Manage your laboratory research internships, review student Statement of Purposes, and hire top undergraduate and postgraduate research assistants.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleOpenCreateModal("Research Internship")}
                        className="px-4 py-2.5 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Post Internship</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenCreateModal("Research Project")}
                        className="px-4 py-2.5 rounded-lg bg-[#202124] text-white text-xs font-bold hover:bg-[#111214] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Briefcase className="w-4 h-4 text-blue-400" />
                        <span>Post Project</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Overview Metric Stats Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#E5E7EB]">
                    <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] block">
                        Active Internships
                      </span>
                      <span className="text-2xl font-black text-[#202124] block mt-1">
                        {activeInternshipsCount}
                      </span>
                      <span className="text-[10px] text-green-700 font-semibold block mt-0.5">
                        Open for applications
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] block">
                        Total Applicants
                      </span>
                      <span className="text-2xl font-black text-[#202124] block mt-1">
                        {applications.length}
                      </span>
                      <span className="text-[10px] text-[#2563EB] font-semibold block mt-0.5">
                        {pendingApplicationsCount} awaiting review
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] block">
                        Shortlisted
                      </span>
                      <span className="text-2xl font-black text-[#202124] block mt-1">
                        {shortlistedCount}
                      </span>
                      <span className="text-[10px] text-[#F97316] font-semibold block mt-0.5">
                        Under discussion
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] block">
                        Hired / Accepted
                      </span>
                      <span className="text-2xl font-black text-green-700 block mt-1">
                        {acceptedCount}
                      </span>
                      <span className="text-[10px] text-green-700 font-semibold block mt-0.5">
                        Joined research lab
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recent Student Applications Preview */}
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E7EB]">
                    <div>
                      <h2 className="text-base font-bold text-[#202124]">Recent Student Applications</h2>
                      <p className="text-xs text-[#666666]">Candidates who recently applied to your research openings.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabClick("applications")}
                      className="text-xs font-bold text-[#F97316] hover:underline flex items-center gap-1"
                    >
                      <span>View All ({applications.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {applications.length === 0 ? (
                    <div className="p-8 text-center bg-[#F7F8FA] rounded-xl border border-dashed border-[#E5E7EB]">
                      <Users className="w-8 h-8 text-[#999999] mx-auto mb-2" />
                      <p className="text-xs font-bold text-[#202124]">No applications received yet</p>
                      <p className="text-[11px] text-[#666666] mt-0.5">
                        Publish research internships to attract students seeking academic mentorship and assistantships.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB]">
                      {applications.slice(0, 5).map((app) => (
                        <div
                          key={app.application.id}
                          className="py-3 flex items-center justify-between gap-4 hover:bg-[#F7F8FA] px-2 rounded-lg transition-colors cursor-pointer"
                          onClick={() => {
                            setSelectedApp(app);
                            setPrivateNotes(app.application.scholar_private_notes || "");
                            setActiveTab("applications");
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#202124] truncate">
                              {app.application.student_full_name}
                            </p>
                            <p className="text-[11px] text-[#666666] truncate">
                              {app.application.college_university} • {app.application.degree}
                            </p>
                            <p className="text-[10px] text-[#2563EB] font-medium mt-0.5">
                              Applied to: {app.internship.title}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                                app.application.status
                              )}`}
                            >
                              {app.application.status}
                            </span>
                            <span className="text-xs text-[#666666]">
                              {new Date(app.application.submitted_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Active Internships Summary */}
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E7EB]">
                    <div>
                      <h2 className="text-base font-bold text-[#202124]">Your Research Internships</h2>
                      <p className="text-xs text-[#666666]">Open assistantship positions currently visible to students.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabClick("internships")}
                      className="text-xs font-bold text-[#F97316] hover:underline flex items-center gap-1"
                    >
                      <span>Manage All ({internships.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {internships.length === 0 ? (
                    <div className="p-8 text-center bg-[#F7F8FA] rounded-xl border border-dashed border-[#E5E7EB]">
                      <BookOpen className="w-8 h-8 text-[#999999] mx-auto mb-2" />
                      <p className="text-xs font-bold text-[#202124]">No internships posted yet</p>
                      <button
                        type="button"
                        onClick={handleOpenCreateModal}
                        className="mt-3 px-4 py-2 rounded-lg bg-[#F97316] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Your First Opening</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {internships.slice(0, 4).map((int) => {
                        const appCount = applications.filter((a) => a.application.internship_id === int.id).length;
                        return (
                          <div
                            key={int.id}
                            className="p-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#D1D5DB] transition-all flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    int.status === "Open"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-gray-200 text-gray-700"
                                  }`}
                                >
                                  {int.status}
                                </span>
                                <span className="text-[11px] font-semibold text-[#666666]">
                                  {int.mode} • {int.duration}
                                </span>
                              </div>
                              <h3 className="text-xs font-bold text-[#202124] line-clamp-2 leading-snug">
                                {int.title}
                              </h3>
                              <p className="text-[11px] text-[#666666] line-clamp-2 mt-1">
                                {int.description}
                              </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                              <span className="text-[11px] font-bold text-[#2563EB]">
                                {appCount} {appCount === 1 ? "applicant" : "applicants"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedInternshipFilter(int.id);
                                  handleTabClick("applications");
                                }}
                                className="text-[11px] font-bold text-[#F97316] hover:underline"
                              >
                                View Applicants →
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* VIEW 2: INTERNSHIPS MANAGEMENT */}
            {activeTab === "internships" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#202124]">Research Internships & Openings</h1>
                    <p className="text-xs text-[#666666] mt-0.5">
                      Create, edit, and toggle application statuses for your academic research opportunities.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="px-4 py-2.5 rounded-lg bg-[#F97316] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors flex items-center gap-1.5 shadow-xs shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post New Internship</span>
                  </button>
                </div>

                {internships.length === 0 ? (
                  <div className="p-12 text-center bg-white rounded-2xl border border-[#E5E7EB] shadow-xs">
                    <BookOpen className="w-10 h-10 text-[#999999] mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-[#202124]">No internships published</h3>
                    <p className="text-xs text-[#666666] mt-1 max-w-sm mx-auto">
                      Publish student assistantship openings so students across universities can apply to work with you.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreateModal}
                      className="mt-4 px-5 py-2.5 rounded-lg bg-[#F97316] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create First Internship</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {internships.map((int) => {
                      const appCount = applications.filter((a) => a.application.internship_id === int.id).length;
                      return (
                        <div
                          key={int.id}
                          className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs hover:border-[#D1D5DB] transition-all space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 mb-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${
                                    int.status === "Open"
                                      ? "bg-green-100 text-green-800 border border-green-200"
                                      : "bg-gray-100 text-gray-700 border border-gray-200"
                                  }`}
                                >
                                  {int.status}
                                </span>
                                <span className="px-2.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/20 text-[11px] font-semibold">
                                  {int.mode}
                                </span>
                                <span className="px-2.5 py-0.5 rounded bg-[#F7F8FA] text-[#202124] border border-[#E5E7EB] text-[11px] font-semibold">
                                  {int.available_positions} {int.available_positions === 1 ? "Position" : "Positions"}
                                </span>
                                <span className="text-xs text-[#666666]">
                                  Deadline: {new Date(int.application_deadline).toLocaleDateString()}
                                </span>
                              </div>
                              <h2 className="text-base font-extrabold text-[#202124] hover:text-[#2563EB] transition-colors">
                                {int.title}
                              </h2>
                              <p className="text-xs text-[#666666] mt-1.5 leading-relaxed">
                                {int.description}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 self-start shrink-0">
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(int)}
                                className="p-2 rounded-lg border border-[#E5E7EB] text-[#202124] hover:bg-[#F7F8FA] transition-colors text-xs font-semibold flex items-center gap-1"
                                title="Edit Internship"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#666666]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(int)}
                                className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                                  int.status === "Open"
                                    ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                    : "border border-green-200 bg-green-50 text-green-800 hover:bg-green-100"
                                }`}
                              >
                                {int.status === "Open" ? "Close" : "Reopen"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteInternship(int.id)}
                                className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                                title="Delete Internship"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Skills & Footer */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold text-[#666666] mr-1">Skills:</span>
                              {int.required_skills?.map((sk) => (
                                <span
                                  key={sk}
                                  className="px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E5E7EB] text-[10px] font-medium text-[#202124]"
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-xs font-bold text-[#202124]">
                                {appCount} {appCount === 1 ? "applicant" : "applicants"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedInternshipFilter(int.id);
                                  handleTabClick("applications");
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#202124] text-white text-xs font-bold hover:bg-[#111214] transition-colors"
                              >
                                Review Applicants →
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 3: STUDENT APPLICANTS / HIRING PIPELINE */}
            {activeTab === "applications" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h1 className="text-xl font-extrabold text-[#202124]">Applicant Hiring Pipeline</h1>
                      <p className="text-xs text-[#666666] mt-0.5">
                        Review student candidates, inspect SOP & resumes, and make hiring decisions.
                      </p>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
                    {/* Search */}
                    <div className="sm:col-span-5 relative">
                      <Search className="w-4 h-4 text-[#666666] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search applicant name, college, skill..."
                        className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#F97316]"
                      />
                    </div>

                    {/* Internship Dropdown */}
                    <div className="sm:col-span-4">
                      <select
                        value={selectedInternshipFilter}
                        onChange={(e) => setSelectedInternshipFilter(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white focus:outline-none focus:border-[#F97316]"
                      >
                        <option value="all">All Internships ({applications.length})</option>
                        {internships.map((int) => (
                          <option key={int.id} value={int.id}>
                            {int.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Status Dropdown */}
                    <div className="sm:col-span-3">
                      <select
                        value={selectedStatusFilter}
                        onChange={(e) => setSelectedStatusFilter(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white focus:outline-none focus:border-[#F97316]"
                      >
                        <option value="all">All Statuses</option>
                        <option value="Submitted">Submitted</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Shortlisted">Shortlisted</option>
                        <option value="Accepted">Accepted (Hired)</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Withdrawn">Withdrawn</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Applicants List */}
                {filteredApplications.length === 0 ? (
                  <div className="p-12 text-center bg-white rounded-2xl border border-[#E5E7EB] shadow-xs">
                    <Users className="w-10 h-10 text-[#999999] mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-[#202124]">No matching applicants found</h3>
                    <p className="text-xs text-[#666666] mt-1">
                      Try clearing filters or check another internship opening.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredApplications.map((item) => (
                      <div
                        key={item.application.id}
                        className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-5 shadow-xs hover:border-[#D1D5DB] transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-[#202124]">
                              {item.application.student_full_name}
                            </h3>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                                item.application.status
                              )}`}
                            >
                              {item.application.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#666666]">
                            {item.application.college_university} • {item.application.degree} ({item.application.department})
                          </p>
                          <p className="text-[11px] text-[#2563EB] font-medium">
                            Role: {item.internship.title}
                          </p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {item.application.technical_skills?.slice(0, 5).map((sk) => (
                              <span
                                key={sk}
                                className="px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E5E7EB] text-[10px] text-[#666666]"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                          <span className="text-[11px] text-[#666666]">
                            {new Date(item.application.submitted_at).toLocaleDateString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedApp(item);
                              setPrivateNotes(item.application.scholar_private_notes || "");
                              setStatusActionMessage("");
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#202124] text-white text-xs font-bold hover:bg-[#111214] transition-colors flex items-center gap-1.5 shadow-xs"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#F97316]" />
                            <span>Review SOP & Hire</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 4: FACULTY & LAB PROFILE */}
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#202124]">Faculty Profile & Research Lab</h1>
                    <p className="text-xs text-[#666666] mt-0.5">
                      Your public academic profile visible to students and fellow researchers.
                    </p>
                  </div>
                  <Link
                    href="/onboarding/faculty"
                    className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-xs font-bold text-[#202124] hover:bg-[#F7F8FA] flex items-center gap-1.5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Edit Profile Form</span>
                  </Link>
                </div>

                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-5 pb-6 border-b border-[#E5E7EB]">
                    <img
                      src={session.user.avatar_url || "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"}
                      alt={session.user.full_name}
                      className="w-20 h-20 rounded-2xl object-cover border border-[#E5E7EB]"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-extrabold text-[#202124]">{session.user.full_name}</h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 text-[10px] font-bold">
                          Verified Faculty
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#F97316]">
                        {facultyProfile?.designation || "Professor"} • {facultyProfile?.highest_qualification || "Ph.D."}
                      </p>
                      <p className="text-xs text-[#666666]">
                        {facultyProfile?.department}, {facultyProfile?.university_institution}
                      </p>
                      {facultyProfile?.lab_name && (
                        <p className="text-xs text-[#202124] font-semibold flex items-center gap-1.5 pt-1">
                          <Building2 className="w-3.5 h-3.5 text-[#F97316]" />
                          <span>{facultyProfile.lab_name}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Research Focus & Biography */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                      Research Thrust & Focus Area
                    </h3>
                    <p className="text-sm font-semibold text-[#202124]">
                      {facultyProfile?.current_research_topic || "Not provided"}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                      Academic Biography
                    </h3>
                    <p className="text-xs text-[#202124] leading-relaxed whitespace-pre-line">
                      {facultyProfile?.biography || "No biography provided yet."}
                    </p>
                  </div>

                  {/* Research Interests Tags */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                      Research Keywords & Topics
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {facultyProfile?.research_interests?.map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-1 rounded-lg bg-[#F7F8FA] border border-[#E5E7EB] text-xs font-medium text-[#202124]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Links */}
                  <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap gap-4 text-xs font-semibold text-[#2563EB]">
                    {facultyProfile?.google_scholar_url && (
                      <a
                        href={facultyProfile.google_scholar_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Google Scholar</span>
                      </a>
                    )}
                    {facultyProfile?.orcid_id && (
                      <span className="text-[#666666]">ORCID: {facultyProfile.orcid_id}</span>
                    )}
                    {facultyProfile?.linkedin_url && (
                      <a
                        href={facultyProfile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>LinkedIn</span>
                      </a>
                    )}
                    {facultyProfile?.lab_website_url && (
                      <a
                        href={facultyProfile.lab_website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Lab Website</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW: RESEARCH COLLABORATIONS */}
            {activeTab === "collaborations" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#202124]">
                      Research Collaborations &amp; Institutional Openings
                    </h1>
                    <p className="text-xs text-[#666666] mt-0.5">
                      Connect with PhD scholars, peer faculty, and institutional research initiatives open to Faculty.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/explore?tab=internships"
                      className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
                    >
                      Explore Faculty-Eligible Projects
                    </Link>
                    <Link
                      href="/explore?tab=scholars"
                      className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
                    >
                      Browse Researchers
                    </Link>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
                  <h2 className="text-sm font-bold text-[#202124]">
                    My Applications to Institutional &amp; Collaborative Opportunities ({submittedApplications.length})
                  </h2>
                  {submittedApplications.length === 0 ? (
                    <p className="text-xs text-[#666666] py-6 text-center bg-[#F7F8FA] rounded-xl border border-dashed border-gray-300">
                      You haven&apos;t applied to any institutional faculty research positions or collaborative projects yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {submittedApplications.map((item) => (
                        <div
                          key={item.application.id}
                          className="p-4 rounded-xl border border-gray-200 bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-bold text-sm text-[#202124]">
                              {item.internship.title}
                            </div>
                            <div className="text-xs text-[#666666] mt-0.5">
                              {item.institution?.name || item.scholar.university_institution} •{" "}
                              {item.internship.opportunity_type || "Research Collaboration"}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${getStatusBadge(
                                item.application.status
                              )}`}
                            >
                              {item.application.status}
                            </span>
                            <Link
                              href={`/internships/${item.internship.id}`}
                              className="text-xs font-semibold text-[#2563EB] hover:underline"
                            >
                              View →
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* VIEW: NOTIFICATIONS */}
            {activeTab === "notifications" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#202124]">Notifications</h1>
                    <p className="text-xs text-[#666666] mt-0.5">
                      Applicant updates, collaboration alerts, and platform notices.
                    </p>
                  </div>
                  {notifications.some((n) => !n.is_read) && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(undefined, true)}
                      className="px-3.5 py-2 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="bg-white rounded-2xl border border-[#E5E7EB] divide-y divide-gray-200 shadow-xs overflow-hidden">
                  {notifications.length === 0 ? (
                    <div className="p-10 text-center text-xs text-gray-500">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.is_read && markNotificationRead(n.id, false)}
                        className={`p-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-gray-50 ${
                          !n.is_read ? "bg-blue-50/40" : ""
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-[#202124]">{n.title}</div>
                          <p className="text-xs text-[#666666] mt-1">{n.message}</p>
                          <span className="text-[10px] text-gray-400 mt-1 block">
                            {new Date(n.created_at).toLocaleString()}
                          </span>
                        </div>
                        {n.link_url && (
                          <Link
                            href={n.link_url}
                            className="text-xs font-semibold text-[#2563EB] hover:underline shrink-0"
                          >
                            Open →
                          </Link>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* VIEW 5: SETTINGS */}
            {activeTab === "settings" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs">
                  <h1 className="text-xl font-extrabold text-[#202124]">Account Security & Settings</h1>
                  <p className="text-xs text-[#666666] mt-0.5">
                    Update your password and manage platform preferences.
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xs space-y-6 max-w-xl">
                  <h2 className="text-sm font-bold text-[#202124] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#F97316]" />
                    <span>Change Account Password</span>
                  </h2>

                  {passwordMsg && (
                    <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-xs text-green-800">
                      {passwordMsg}
                    </div>
                  )}

                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202124] mb-1">
                        New Password (min 8 characters)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#F97316]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-lg bg-[#202124] text-white text-xs font-bold hover:bg-[#111214] transition-colors"
                    >
                      Update Password
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* APPLICANT REVIEW & HIRING MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-lg font-bold text-[#202124]">
                    {selectedApp.application.student_full_name}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                      selectedApp.application.status
                    )}`}
                  >
                    {selectedApp.application.status}
                  </span>
                </div>
                <p className="text-xs text-[#666666]">
                  Applied for: <span className="font-semibold text-[#202124]">{selectedApp.internship.title}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1 rounded-lg hover:bg-[#F7F8FA] text-[#666666] hover:text-[#202124]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {statusActionMessage && (
              <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-xs text-green-800 font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                <span>{statusActionMessage}</span>
              </div>
            )}

            {/* Applicant Academic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB] text-xs">
              <div>
                <span className="text-[#666666] text-[10px] uppercase font-bold block">University / College</span>
                <span className="font-semibold text-[#202124]">{selectedApp.application.college_university}</span>
              </div>
              <div>
                <span className="text-[#666666] text-[10px] uppercase font-bold block">Degree & Department</span>
                <span className="font-semibold text-[#202124]">
                  {selectedApp.application.degree} ({selectedApp.application.department})
                </span>
              </div>
              <div>
                <span className="text-[#666666] text-[10px] uppercase font-bold block">Email & Phone</span>
                <span className="font-semibold text-[#202124]">
                  {selectedApp.application.student_email} • {selectedApp.application.student_phone}
                </span>
              </div>
              <div>
                <span className="text-[#666666] text-[10px] uppercase font-bold block">Availability & Preferred Duration</span>
                <span className="font-semibold text-[#202124]">
                  {selectedApp.application.expected_availability || "Immediate"} ({selectedApp.application.preferred_duration || "8 Weeks"})
                </span>
              </div>
            </div>

            {/* Statement of Purpose */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#202124]">
                Statement of Purpose (SOP)
              </h3>
              <div className="p-4 rounded-xl bg-white border border-[#E5E7EB] text-xs text-[#202124] leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto">
                {selectedApp.application.statement_of_purpose || "No statement of purpose provided."}
              </div>
            </div>

            {/* Relevant Experience */}
            {selectedApp.application.relevant_experience && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#202124]">
                  Relevant Research & Project Experience
                </h3>
                <div className="p-4 rounded-xl bg-white border border-[#E5E7EB] text-xs text-[#202124] leading-relaxed whitespace-pre-line">
                  {selectedApp.application.relevant_experience}
                </div>
              </div>
            )}

            {/* Student Skills & Links */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#202124]">
                Technical Skills & Credentials
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedApp.application.technical_skills?.map((sk) => (
                  <span
                    key={sk}
                    className="px-2.5 py-0.5 rounded bg-blue-50 text-[#2563EB] border border-blue-200 text-xs font-medium"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 pt-2 text-xs font-semibold">
                {selectedApp.application.resume_url && (
                  <a
                    href={selectedApp.application.resume_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#2563EB] hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Student Resume / CV</span>
                  </a>
                )}
                {selectedApp.application.linkedin_url && (
                  <a
                    href={selectedApp.application.linkedin_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#2563EB] hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>LinkedIn Profile</span>
                  </a>
                )}
                {selectedApp.application.portfolio_url && (
                  <a
                    href={selectedApp.application.portfolio_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#2563EB] hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Portfolio / GitHub</span>
                  </a>
                )}
              </div>
            </div>

            {/* Private Faculty Notes */}
            <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#202124]">
                Private Faculty Notes (Confidential)
              </label>
              <textarea
                rows={2}
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Add private evaluation notes, interview impressions, or project allocation plans..."
                className="w-full p-3 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#F97316]"
              />
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={updatingApp}
                className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[11px] font-semibold text-[#202124] hover:bg-[#F7F8FA]"
              >
                Save Notes
              </button>
            </div>

            {/* Hiring Decision Actions */}
            <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#666666]">Change Status:</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() =>
                    handleUpdateApplicationStatus(selectedApp.application.id, "Shortlisted")
                  }
                  className="px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB] text-xs font-bold hover:bg-blue-100 transition-colors"
                >
                  Shortlist Candidate
                </button>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() =>
                    handleUpdateApplicationStatus(selectedApp.application.id, "Accepted")
                  }
                  className="px-4 py-2 rounded-lg bg-green-600 text-white text-xs font-bold hover:bg-green-700 transition-colors shadow-xs flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Accept / Hire Student</span>
                </button>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={() =>
                    handleUpdateApplicationStatus(selectedApp.application.id, "Rejected")
                  }
                  className="px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POST / EDIT INTERNSHIP MODAL */}
      {internshipModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#202124]">
                  {editingInternship ? "Edit Research Internship" : "Post New Research Internship"}
                </h2>
                <p className="text-xs text-[#666666] mt-0.5">
                  Publish openings for undergraduate and graduate student assistants in your lab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInternshipModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F7F8FA] text-[#666666] hover:text-[#202124]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveInternship} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Opportunity Title <span className="text-[#2563EB]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={modalTitle}
                    onChange={(e) => setModalTitle(e.target.value)}
                    placeholder="e.g. Research Assistant in Autonomous Navigation"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Opportunity Type <span className="text-[#2563EB]">*</span>
                  </label>
                  <select
                    value={modalOpportunityType}
                    onChange={(e) => setModalOpportunityType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {FACULTY_OPPORTUNITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Eligible Target Audience Selection */}
              <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124]">
                  Eligible Target Audience <span className="text-[#2563EB]">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { key: "student", label: "Students (UG / PG)" },
                      { key: "scholar", label: "PhD Scholars" },
                    ] as const
                  ).map((aud) => {
                    const active = modalTargetAudiences.includes(aud.key);
                    return (
                      <button
                        key={aud.key}
                        type="button"
                        onClick={() => toggleFacultyAudience(aud.key)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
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
                    onClick={() => setModalTargetAudiences(["student", "scholar"])}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-300 text-blue-700 bg-white hover:bg-blue-50 cursor-pointer"
                  >
                    Select Both
                  </button>
                </div>
              </div>

              {/* Domain & Specialization */}
              {domains.length > 0 && (
                <CascadingAcademicSelector
                  domains={domains}
                  specializations={specializations}
                  domainId={modalDomainId}
                  specializationId={modalSpecId}
                  onChange={(sel) => {
                    setModalDomainId(sel.domainId);
                    setModalSpecId(sel.specializationId);
                  }}
                />
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                  Description &amp; Research Goals <span className="text-[#2563EB]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={modalDescription}
                  onChange={(e) => setModalDescription(e.target.value)}
                  placeholder="Describe the research goals, candidate responsibilities, lab environment, and expected outputs."
                  className="w-full p-3.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <TagInput
                  label="Required Skills"
                  values={modalSkills}
                  onChange={setModalSkills}
                  placeholder="e.g. Python, PyTorch, Linear Algebra, ROS"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Eligibility Criteria <span className="text-[#2563EB]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={modalEligibility}
                    onChange={(e) => setModalEligibility(e.target.value)}
                    placeholder="Enrolled in B.Tech / M.Tech / M.Sc. / PhD..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Required Qualifications
                  </label>
                  <input
                    type="text"
                    value={modalQualifications}
                    onChange={(e) => setModalQualifications(e.target.value)}
                    placeholder="e.g. Strong coursework in ML / Publications preferred"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Institution / Department
                  </label>
                  <input
                    type="text"
                    value={modalDepartment}
                    onChange={(e) => setModalDepartment(e.target.value)}
                    placeholder="e.g. Dept. of Computer Science, IIT Bombay"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Application Instructions
                  </label>
                  <input
                    type="text"
                    value={modalInstructions}
                    onChange={(e) => setModalInstructions(e.target.value)}
                    placeholder="e.g. Include GitHub repo / prior paper links in SOP"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Mode
                  </label>
                  <select
                    value={modalMode}
                    onChange={(e) => setModalMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    required
                    value={modalDuration}
                    onChange={(e) => setModalDuration(e.target.value)}
                    placeholder="8 Weeks"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Positions
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={modalPositions}
                    onChange={(e) => setModalPositions(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Stipend / Support
                  </label>
                  <input
                    type="text"
                    value={modalStipend}
                    onChange={(e) => setModalStipend(e.target.value)}
                    placeholder="Academic Credit / Certificate"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                    Application Deadline
                  </label>
                  <input
                    type="date"
                    required
                    value={modalDeadline}
                    onChange={(e) => setModalDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1">
                  Status
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white"
                >
                  <option value="Open">Open (Accepting Applications)</option>
                  <option value="Closed">Closed</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setInternshipModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-xs font-semibold text-[#666666] hover:bg-[#F7F8FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInternship}
                  className="px-5 py-2 rounded-lg bg-[#F97316] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-60"
                >
                  {savingInternship ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingInternship ? "Save Changes" : "Publish Internship"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FacultyDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-16 text-center text-sm text-[#666666]">
          Loading Professor Dashboard...
        </div>
      }
    >
      <FacultyDashboardContent />
    </Suspense>
  );
}
