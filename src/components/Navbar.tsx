"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Compass,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface DropdownItem {
  label: string;
  description: string;
  href: string;
  tab?: string;
}

interface AudienceDropdown {
  id: "students" | "scholars" | "faculty" | "institutions";
  label: string;
  align?: "left" | "right";
  items: DropdownItem[];
}

const AUDIENCE_DROPDOWNS: AudienceDropdown[] = [
  {
    id: "students",
    label: "For Students",
    align: "left",
    items: [
      {
        label: "Student Overview",
        description: "Introduction to the STARSKY student ecosystem",
        href: "/for/students",
      },
      {
        label: "Explore Research",
        description: "Discover research domains and specializations",
        href: "/explore?tab=domains",
        tab: "domains",
      },
      {
        label: "Find Opportunities",
        description: "Explore internships and research openings",
        href: "/explore?tab=internships",
        tab: "internships",
      },
      {
        label: "Research Preparation",
        description: "Resources to prepare for research opportunities",
        href: "/knowledge-hub",
      },
      {
        label: "Application Centre",
        description: "Track applications and application status",
        href: "/dashboard/student/applications",
      },
      {
        label: "Student Success Stories",
        description: "Learn from other students' experiences",
        href: "/success-stories",
      },
    ],
  },
  {
    id: "scholars",
    label: "For PhD Scholars",
    align: "left",
    items: [
      {
        label: "Scholar Overview",
        description: "Discover the benefits of STARSKY",
        href: "/for/scholars",
      },
      {
        label: "Researcher Profile",
        description: "Build and manage your researcher profile",
        href: "/dashboard/scholar?tab=profile",
      },
      {
        label: "Publish Opportunities",
        description: "Create internships and research openings",
        href: "/dashboard/scholar?tab=internships",
      },
      {
        label: "Applicant Management",
        description: "Review and manage applications",
        href: "/dashboard/scholar/applications",
      },
      {
        label: "Research Collaborations",
        description: "Discover potential research collaborators",
        href: "/explore?tab=scholars",
        tab: "scholars",
      },
      {
        label: "Scholar Resources",
        description: "Research guidance and platform resources",
        href: "/knowledge-hub",
      },
    ],
  },
  {
    id: "faculty",
    label: "For Faculty",
    align: "left",
    items: [
      {
        label: "Faculty Overview",
        description: "Discover the STARSKY faculty ecosystem",
        href: "/for/faculty",
      },
      {
        label: "Research & Internship Publishing",
        description: "Publish opportunities for students and PhD scholars",
        href: "/dashboard/faculty?tab=internships",
      },
      {
        label: "Research Team Recruitment",
        description: "Build your research team",
        href: "/dashboard/faculty?tab=internships&action=post",
      },
      {
        label: "Manage Applications",
        description: "Review and shortlist applicants",
        href: "/dashboard/faculty/applications",
      },
      {
        label: "Academic Collaborations",
        description: "Connect with scholars and other faculty",
        href: "/explore?tab=scholars",
        tab: "scholars",
      },
      {
        label: "Faculty Resources",
        description: "Tools and resources for research supervision",
        href: "/knowledge-hub",
      },
    ],
  },
  {
    id: "institutions",
    label: "For Institutions",
    align: "right",
    items: [
      {
        label: "Institution Overview",
        description: "Discover the institutional research ecosystem",
        href: "/institutions",
      },
      {
        label: "Universities & Colleges",
        description: "Connect your campus with research opportunities",
        href: "/institutions#universities",
      },
      {
        label: "Research Laboratories",
        description: "Publish laboratory internships and projects",
        href: "/institutions#labs",
      },
      {
        label: "Institutional Opportunities",
        description: "Create opportunities for students, scholars, and faculty",
        href: "/dashboard/institution?tab=opportunities",
      },
      {
        label: "Research Team Building",
        description: "Recruit researchers for institutional projects",
        href: "/dashboard/institution?tab=post",
      },
      {
        label: "Institutional Membership",
        description: "Manage institutional profiles and members",
        href: "/dashboard/institution?tab=members",
      },
      {
        label: "Verification & Trust",
        description: "Learn about institutional verification",
        href: "/trust-and-verification",
      },
      {
        label: "Institutional Plans",
        description: "Explore available institutional services",
        href: "/institutions#tiers",
      },
    ],
  },
];

const HAMBURGER_DIRECTORY_LINKS = [
  { href: "/knowledge-hub", label: "Knowledge Hub", icon: Sparkles },
  { href: "/explore?tab=scholars", label: "Researchers", tab: "scholars", icon: GraduationCap },
  { href: "/institutions", label: "Institutions", icon: Building2 },
  { href: "/trust-and-verification", label: "Trust & Verification", icon: ShieldCheck },
  { href: "/success-stories", label: "Success Stories", icon: Trophy },
  { href: "/careers", label: "Careers", icon: Compass },
  { href: "/explore?tab=internships", label: "Research Resources", tab: "internships", icon: BookOpen },
  { href: "/contact", label: "Help & Support", icon: HelpCircle },
  { href: "/privacy", label: "Privacy Policy", icon: Shield },
  { href: "/terms", label: "Terms & Conditions", icon: Scale },
];

export function Navbar() {
  const pathname = usePathname();
  const { session, notifications, settings, logout, markNotificationRead } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileAccordion, setMobileAccordion] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<string>("domains");

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const updateFromUrl = () => {
        const params = new URLSearchParams(window.location.search);
        setCurrentTab(params.get("tab") || "domains");
      };
      updateFromUrl();
      const onTabChange = (e: Event) => {
        const ce = e as CustomEvent<string>;
        if (ce.detail) setCurrentTab(ce.detail);
      };
      window.addEventListener("starsky:switch-tab", onTabChange);
      window.addEventListener("popstate", updateFromUrl);
      return () => {
        window.removeEventListener("starsky:switch-tab", onTabChange);
        window.removeEventListener("popstate", updateFromUrl);
      };
    }
  }, [pathname]);

  // Close menus on route change
  useEffect(() => {
    setOpenDropdown(null);
    setSidebarOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  // Handle Escape key & outside clicks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setNotifOpen(false);
        setOpenDropdown(null);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Prevent background scrolling when drawer is open
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.style.overflow = sidebarOpen ? "hidden" : "";
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
      }
    };
  }, [sidebarOpen]);

  const handleNavLinkClick = (tab?: string) => {
    setSidebarOpen(false);
    setOpenDropdown(null);
    if (tab && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("starsky:switch-tab", { detail: tab }));
    }
  };

  const openMenuOnHover = (id: string) => {
    if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    setOpenDropdown(id);
  };

  const scheduleMenuClose = () => {
    if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setOpenDropdown(null);
    }, 140);
  };

  const siteName = settings?.site_name || "STARSKY";

  const dashboardHref =
    session?.user.role === "admin"
      ? "/admin"
      : session?.user.role === "institution"
      ? "/dashboard/institution"
      : session?.user.role === "faculty"
      ? "/dashboard/faculty"
      : session?.user.role === "scholar"
      ? "/dashboard/scholar"
      : "/dashboard/student";

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const isDropdownActive = (id: AudienceDropdown["id"]) => {
    if (id === "students") return pathname.startsWith("/for/students") || pathname.startsWith("/dashboard/student");
    if (id === "scholars") return pathname.startsWith("/for/scholars") || pathname.startsWith("/dashboard/scholar");
    if (id === "faculty") return pathname.startsWith("/for/faculty") || pathname.startsWith("/dashboard/faculty");
    if (id === "institutions") return pathname.startsWith("/institutions") || pathname.startsWith("/dashboard/institution");
    return false;
  };

  return (
    <header className="sticky top-0 z-50 bg-white shadow-xs">
      {/* =========================================================
          ROW 1 — Brand and Account Navigation
          Left: Three-line Hamburger (☰), STARSKY Logo, Tagline
          Right: Login & Create Account (or Authenticated Controls)
          ========================================================= */}
      <div data-nav-row="brand-account" className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-[70px] gap-4">
            {/* Left Controls: Hamburger Button + Brand Identity */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-2 sm:p-2.5 rounded-lg border border-gray-200 text-gray-700 hover:text-[#2563EB] hover:border-[#2563EB] hover:bg-blue-50/60 transition-colors flex items-center justify-center cursor-pointer group shrink-0"
                aria-label="Open Navigation Menu"
                title="Open Navigation Menu"
              >
                <Menu className="w-5 h-5 text-gray-700 group-hover:text-[#2563EB] transition-colors" />
              </button>

              <Link href="/" className="flex items-center gap-3 group shrink-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-xs group-hover:bg-[#1D4ED8] transition-colors shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                  <span className="text-xl sm:text-2xl font-black tracking-tight text-[#202124] group-hover:text-[#2563EB] transition-colors leading-none">
                    {siteName}
                  </span>
                  <span className="text-xs text-gray-500 font-semibold tracking-wide hidden sm:inline-flex items-center gap-2 before:content-['•'] before:text-gray-300">
                    Research Ecosystem
                  </span>
                </div>
              </Link>
            </div>

            {/* Right Controls: Account Actions */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {session ? (
                <div className="flex items-center gap-2 sm:gap-3">
                  {/* Notification Bell */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setNotifOpen((prev) => !prev)}
                      className="relative p-2 sm:p-2.5 rounded-lg border border-gray-200 text-gray-700 hover:text-[#2563EB] hover:border-[#2563EB] hover:bg-blue-50/60 transition-colors cursor-pointer"
                      aria-label="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#2563EB] text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center shadow-xs">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      )}
                    </button>

                    {notifOpen && (
                      <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E5E7EB] rounded-xl shadow-xl z-50 overflow-hidden">
                        <div className="px-4 py-3 bg-[#F7F8FA] border-b border-[#E5E7EB] flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#202124]">
                            Notifications ({unreadCount} unread)
                          </span>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(undefined, true)}
                              className="text-xs text-[#2563EB] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              Mark all read
                            </button>
                          )}
                        </div>
                        <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E7EB]">
                          {notifications.length === 0 ? (
                            <div className="p-6 text-center text-sm text-[#666666]">
                              No notifications yet.
                            </div>
                          ) : (
                            notifications.slice(0, 12).map((n) => (
                              <div
                                key={n.id}
                                onClick={() => {
                                  if (!n.is_read) markNotificationRead(n.id, false);
                                  setNotifOpen(false);
                                }}
                                className={`p-3.5 text-left transition-colors cursor-pointer hover:bg-[#F7F8FA] ${
                                  !n.is_read ? "bg-[#EFF6FF]" : "bg-white"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-semibold text-[#202124]">
                                    {n.title}
                                  </p>
                                  {!n.is_read && (
                                    <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0 mt-1" />
                                  )}
                                </div>
                                <p className="text-xs text-[#666666] mt-1 leading-relaxed">
                                  {n.message}
                                </p>
                                <div className="flex items-center justify-between mt-2">
                                  <span className="text-[10px] text-[#666666]">
                                    {new Date(n.created_at).toLocaleDateString()}
                                  </span>
                                  {n.link_url && (
                                    <Link
                                      href={n.link_url}
                                      className="text-[11px] font-medium text-[#2563EB] flex items-center gap-0.5"
                                    >
                                      View <ChevronRight className="w-3 h-3" />
                                    </Link>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Role-Aware Dashboard Button */}
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-blue-50 text-[#2563EB] border border-blue-200 hover:bg-blue-100 transition-colors shadow-xs"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[#2563EB]" />
                    <span className="hidden sm:inline">
                      {session.user.role === "admin"
                        ? "Admin Panel"
                        : session.user.role === "institution"
                        ? "Institution Dashboard"
                        : session.user.role === "faculty"
                        ? "Faculty Dashboard"
                        : session.user.role === "scholar"
                        ? "Scholar Dashboard"
                        : "Student Dashboard"}
                    </span>
                    <span className="sm:hidden">Dashboard</span>
                  </Link>

                  {/* Logout Button */}
                  <button
                    type="button"
                    onClick={logout}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-300 hover:bg-red-50/40 transition-colors cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                    <span className="hidden md:inline">Logout</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 sm:gap-3">
                  <Link
                    href="/login"
                    className="px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-gray-700 hover:text-[#2563EB] hover:bg-gray-100/80 transition-colors cursor-pointer"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-bold bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-all shadow-xs shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/30 cursor-pointer"
                  >
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          ROW 2 — Primary Four-Sided Ecosystem Navigation
          Order:
          1. Home
          2. For Students (Dropdown)
          3. For PhD Scholars (Dropdown)
          4. For Faculty (Dropdown)
          5. For Institutions (Dropdown)
          6. Open Internships
          7. About Us
          8. Contact Us
          ========================================================= */}
      <div
        ref={navContainerRef}
        data-nav-row="main-navigation"
        className="bg-[#FAFBFD] border-b border-gray-200/90 hidden md:block relative"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav
            aria-label="Primary Navigation"
            className="flex items-center justify-between lg:justify-start h-12 gap-2 md:gap-4 lg:gap-6 xl:gap-8"
          >
            {/* 1. Home */}
            <Link
              href="/"
              onClick={() => handleNavLinkClick()}
              className={`relative h-full flex items-center px-1 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pathname === "/"
                  ? "text-[#2563EB] font-semibold"
                  : "text-gray-700 hover:text-[#2563EB]"
              }`}
            >
              <span>Home</span>
              {pathname === "/" && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full" />
              )}
            </Link>

            {/* 2–5. Four Audience Dropdowns */}
            {AUDIENCE_DROPDOWNS.map((dropdown) => {
              const isOpen = openDropdown === dropdown.id;
              const active = isDropdownActive(dropdown.id);
              return (
                <div
                  key={dropdown.id}
                  className="relative h-full flex items-center shrink-0"
                  onMouseEnter={() => openMenuOnHover(dropdown.id)}
                  onMouseLeave={scheduleMenuClose}
                >
                  <button
                    type="button"
                    data-dropdown-trigger={dropdown.id}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => setOpenDropdown(isOpen ? null : dropdown.id)}
                    className={`relative h-full flex items-center gap-1 px-1 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isOpen || active
                        ? "text-[#2563EB] font-semibold"
                        : "text-gray-700 hover:text-[#2563EB]"
                    }`}
                  >
                    <span>{dropdown.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isOpen ? "rotate-180 text-[#2563EB]" : "text-gray-400"
                      }`}
                    />
                    {active && (
                      <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full" />
                    )}
                  </button>

                  {/* Dropdown Panel */}
                  {isOpen && (
                    <div
                      role="menu"
                      data-dropdown-panel={dropdown.id}
                      onMouseEnter={() => openMenuOnHover(dropdown.id)}
                      onMouseLeave={scheduleMenuClose}
                      className={`absolute top-full mt-0.5 w-80 bg-white rounded-xl border border-gray-200 shadow-xl py-2 z-50 ${
                        dropdown.align === "right" ? "right-0" : "left-0"
                      }`}
                    >
                      <div className="px-4 py-2 border-b border-gray-100">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                          {dropdown.label}
                        </span>
                      </div>
                      <div className="py-1 max-h-[70vh] overflow-y-auto">
                        {dropdown.items.map((sub) => (
                          <Link
                            key={sub.label}
                            href={sub.href}
                            role="menuitem"
                            onClick={() => handleNavLinkClick(sub.tab)}
                            className="block px-4 py-2.5 hover:bg-blue-50/70 transition-colors group"
                          >
                            <div className="text-xs font-bold text-[#202124] group-hover:text-[#2563EB] transition-colors flex items-center justify-between">
                              <span>{sub.label}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all" />
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                              {sub.description}
                            </p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* 6. Open Internships (Preserved Route) */}
            <Link
              href="/explore?tab=domains"
              onClick={() => handleNavLinkClick("domains")}
              className={`relative h-full flex items-center px-1 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pathname.startsWith("/explore") && (currentTab === "domains" || currentTab === "internships")
                  ? "text-[#2563EB] font-semibold"
                  : "text-gray-700 hover:text-[#2563EB]"
              }`}
            >
              <span>Open Internships</span>
              {pathname.startsWith("/explore") &&
                (currentTab === "domains" || currentTab === "internships") && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full" />
                )}
            </Link>

            {/* 7. About Us */}
            <Link
              href="/about"
              onClick={() => handleNavLinkClick()}
              className={`relative h-full flex items-center px-1 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pathname.startsWith("/about")
                  ? "text-[#2563EB] font-semibold"
                  : "text-gray-700 hover:text-[#2563EB]"
              }`}
            >
              <span>About Us</span>
              {pathname.startsWith("/about") && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full" />
              )}
            </Link>

            {/* 8. Contact Us */}
            <Link
              href="/contact"
              onClick={() => handleNavLinkClick()}
              className={`relative h-full flex items-center px-1 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pathname.startsWith("/contact")
                  ? "text-[#2563EB] font-semibold"
                  : "text-gray-700 hover:text-[#2563EB]"
              }`}
            >
              <span>Contact Us</span>
              {pathname.startsWith("/contact") && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full" />
              )}
            </Link>
          </nav>
        </div>
      </div>

      {/* =========================================================
          3. Left-Side Three-Line Hamburger Drawer
          Desktop: Remaining website pages & platform resources
          Mobile: Expandable audience accordions + remaining pages
          ========================================================= */}
      <div
        className={`fixed inset-0 bg-black/50 backdrop-blur-xs z-50 transition-opacity duration-200 ${
          sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`fixed top-0 left-0 bottom-0 w-80 max-w-[88vw] bg-white border-r border-gray-200 z-50 shadow-2xl flex flex-col transform transition-transform duration-200 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
      >
        {/* Drawer Header */}
        <div className="p-5 border-b border-gray-200 flex items-center justify-between bg-gray-50/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-black text-gray-900 block tracking-tight leading-none">
                {siteName}
              </span>
              <span className="text-[10px] text-gray-500 font-semibold block mt-1">
                Research Ecosystem
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-200/60 transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
          {/* Mobile-only Primary Navigation & Expandable Audience Accordions */}
          <div className="md:hidden space-y-1.5 pb-4 border-b border-gray-200">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-3 mb-2">
              Ecosystem Navigation
            </div>

            <Link
              href="/"
              onClick={() => handleNavLinkClick()}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                pathname === "/" ? "bg-blue-50 text-[#2563EB] font-semibold" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Home className="w-4 h-4 text-[#2563EB]" />
              <span>Home</span>
            </Link>

            {AUDIENCE_DROPDOWNS.map((group) => {
              const expanded = mobileAccordion === group.id;
              return (
                <div key={group.id} className="rounded-xl border border-gray-100 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMobileAccordion(expanded ? null : group.id)}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        expanded ? "rotate-180 text-[#2563EB]" : ""
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="bg-gray-50/70 px-3 py-1.5 space-y-1 border-t border-gray-100">
                      {group.items.map((sub) => (
                        <Link
                          key={sub.label}
                          href={sub.href}
                          onClick={() => handleNavLinkClick(sub.tab)}
                          className="block py-2 px-2.5 rounded-lg hover:bg-white transition-colors"
                        >
                          <div className="text-xs font-bold text-gray-900">{sub.label}</div>
                          <div className="text-[11px] text-gray-500">{sub.description}</div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href="/explore?tab=domains"
              onClick={() => handleNavLinkClick("domains")}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              <span>Open Internships</span>
            </Link>
            <Link
              href="/about"
              onClick={() => handleNavLinkClick()}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Info className="w-4 h-4 text-[#2563EB]" />
              <span>About Us</span>
            </Link>
            <Link
              href="/contact"
              onClick={() => handleNavLinkClick()}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Mail className="w-4 h-4 text-[#2563EB]" />
              <span>Contact Us</span>
            </Link>
          </div>

          {/* Explore & Platform Resources (All Remaining Pages) */}
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-3 mb-2 flex items-center justify-between">
              <span>Explore &amp; Resources</span>
              <span className="text-[10px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-full border border-blue-200">
                Directory
              </span>
            </div>

            {HAMBURGER_DIRECTORY_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = item.tab
                ? pathname.startsWith("/explore") && currentTab === item.tab
                : pathname === item.href;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => handleNavLinkClick(item.tab)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group cursor-pointer ${
                    isActive
                      ? "bg-blue-50 text-[#2563EB] font-semibold border-l-4 border-[#2563EB]"
                      : "text-gray-700 hover:text-[#2563EB] hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? "text-[#2563EB]" : "text-gray-400 group-hover:text-[#2563EB]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${
                      isActive
                        ? "text-[#2563EB] translate-x-0.5"
                        : "text-gray-400 group-hover:text-gray-600 group-hover:translate-x-0.5"
                    }`}
                  />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Drawer Footer Account Controls */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          {session ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 px-2 py-1">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-[#2563EB] flex items-center justify-center font-bold text-xs shrink-0">
                  {session.user.full_name.charAt(0)}
                </div>
                <div className="truncate">
                  <div className="text-xs text-gray-900 font-semibold truncate">
                    {session.user.full_name}
                  </div>
                  <div className="text-[10px] text-gray-500 capitalize">
                    {session.user.role} Account
                  </div>
                </div>
              </div>

              <Link
                href={dashboardHref}
                onClick={() => setSidebarOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Go to Dashboard</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  logout();
                }}
                className="w-full py-2 px-3 rounded-lg border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-medium transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setSidebarOpen(false)}
                className="w-full py-2.5 text-center text-xs font-bold text-gray-700 border border-gray-200 rounded-xl hover:border-[#2563EB] hover:text-[#2563EB] hover:bg-white transition-colors"
              >
                Login to Your Account
              </Link>
              <Link
                href="/register"
                onClick={() => setSidebarOpen(false)}
                className="w-full py-2.5 text-center text-xs font-bold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] transition-colors shadow-xs"
              >
                Create a Free Account
              </Link>
            </div>
          )}
        </div>
      </aside>
    </header>
  );
}
