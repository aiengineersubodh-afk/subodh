"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Building2,
  CheckCheck,
  ChevronRight,
  Compass,
  GraduationCap,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const pathname = usePathname();
  const { session, notifications, settings, logout, markNotificationRead } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState<string>("domains");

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

  // Handle Escape key to close the left sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setNotifOpen(false);
      }
    };
    if (sidebarOpen || notifOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, notifOpen]);

  // Prevent background scrolling when left drawer is open
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (sidebarOpen) {
        document.body.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
      }
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
      }
    };
  }, [sidebarOpen]);

  const handleNavLinkClick = (tab?: string) => {
    setSidebarOpen(false);
    if (tab && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("starsky:switch-tab", { detail: tab })
      );
    }
  };

  const siteName = settings?.site_name || "STARSKY";
  const tagline = settings?.tagline || "Connecting Research Minds. Creating Opportunities.";

  const navLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/explore?tab=domains", label: "Open Internships", tab: "domains", icon: BookOpen },
    { href: "/knowledge-hub", label: "Knowledge Hub", icon: Sparkles },
    { href: "/institutions", label: "Institutions", icon: Building2 },
    { href: "/trust-and-verification", label: "Trust & Verification", icon: ShieldCheck },
    { href: "/explore?tab=scholars", label: "Researchers", tab: "scholars", icon: GraduationCap },
    { href: "/success-stories", label: "Success Stories", icon: Trophy },
    { href: "/about", label: "About Us", icon: Info },
    { href: "/contact", label: "Contact Us", icon: Mail },
    { href: "/careers", label: "Careers", icon: Compass },
  ];

  const dashboardHref =
    session?.user.role === "admin"
      ? "/admin"
      : session?.user.role === "faculty"
      ? "/dashboard/faculty"
      : session?.user.role === "scholar"
      ? "/dashboard/scholar"
      : "/dashboard/student";

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <header className="sticky top-0 z-50 bg-white shadow-xs">
      {/* =========================================================
          ROW 1 — Brand and Account Navigation
          Left: Hamburger (☰), Logo, Brand Name, Tagline
          Right: Login & Create Account (or Authenticated Controls)
          ========================================================= */}
      <div data-nav-row="brand-account" className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-[72px] gap-4">
            {/* Left Controls: Hamburger Button + Brand Identity */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              {/* Hamburger Menu Button (☰) */}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-2 sm:p-2.5 rounded-lg border border-gray-200 text-gray-700 hover:text-[#2563EB] hover:border-[#2563EB] hover:bg-blue-50/60 transition-colors flex items-center justify-center cursor-pointer group shrink-0"
                aria-label="Open Navigation Menu"
                title="Open Navigation Menu"
              >
                <Menu className="w-5 h-5 text-gray-700 group-hover:text-[#2563EB] transition-colors" />
              </button>

              {/* Brand Logo & Name */}
              <Link href="/" className="flex items-center gap-3 group shrink-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-xs group-hover:bg-[#1D4ED8] transition-colors shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-3">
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

                  {/* Dashboard Button */}
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-blue-50 text-[#2563EB] border border-blue-200 hover:bg-blue-100 transition-colors shadow-xs"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[#2563EB]" />
                    <span className="hidden sm:inline">
                      {session.user.role === "admin"
                        ? "Admin Panel"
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
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs font-medium border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-300 hover:bg-red-50/40 transition-colors cursor-pointer"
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
          ROW 2 — Main Website Navigation
          Clean, distinct horizontal row with all 10 navigation items
          Equal and consistent horizontal spacing, no wrapping, no overlaps
          ========================================================= */}
      <div data-nav-row="main-navigation" className="bg-[#FAFBFD] border-b border-gray-200/90 shadow-2xs hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center h-12 gap-1 sm:gap-2 md:gap-3 lg:gap-5 xl:gap-7 2xl:gap-8 overflow-x-auto no-scrollbar">
            {navLinks.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : item.tab
                  ? pathname.startsWith("/explore") && currentTab === item.tab
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => handleNavLinkClick(item.tab)}
                  className={`relative h-full flex items-center px-1.5 sm:px-2 py-1 text-xs lg:text-[13px] xl:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0 group ${
                    isActive
                      ? "text-[#2563EB] font-semibold"
                      : "text-gray-600 hover:text-[#2563EB]"
                  }`}
                >
                  <span>{item.label}</span>
                  {/* Professional Active Page Underline Indicator */}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#2563EB] rounded-t-full shadow-xs" />
                  )}
                  {/* Subtle Hover Underline Effect */}
                  {!isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-[2px] bg-blue-400/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-t-full" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* =========================================================
          3. Left-Side Vertical Sliding Navigation Drawer
          Accessible on all screens, especially tablet & mobile
          ========================================================= */}
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-xs z-50 transition-opacity duration-300 ${
          sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar from Left */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-80 max-w-[85vw] bg-white border-r border-gray-200 z-50 shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${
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

        {/* Drawer Navigation Links */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-3 mb-2 flex items-center justify-between">
            <span>Navigation Directory</span>
            <span className="text-[10px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-full border border-blue-200">
              10 Sections
            </span>
          </div>

          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : item.tab
                ? pathname.startsWith("/explore") && currentTab === item.tab
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => handleNavLinkClick(item.tab)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group cursor-pointer ${
                  isActive
                    ? "bg-blue-50 text-[#2563EB] font-semibold border-l-4 border-[#2563EB] shadow-xs"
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
