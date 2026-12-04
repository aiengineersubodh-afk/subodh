import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import {
  getEnrichedInternshipById,
  getEnrichedInternships,
  getEnrichedScholarById,
  getEnrichedScholars,
  getStudentApplicationMap,
  hasActivePremiumAccess,
  isRoleEligibleForInternship,
  readDb,
  writeDb,
} from "@/lib/db";
import { EnrichedScholar, LockedScholarPreview } from "@/types/database";

export async function GET(req: NextRequest) {
  const t0 = performance.now();
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");
  const scholarId = searchParams.get("scholarId");
  const internshipId = searchParams.get("internshipId");
  const incrementView = searchParams.get("incrementView") === "true";

  const db = readDb();

  // Fast Path 1: Lightweight taxonomy-only payload (~14 KB vs 400 KB) for dashboards & onboarding
  if (scope === "taxonomy") {
    const domains = db.academic_domains
      .filter((d) => d.is_active)
      .sort((a, b) => a.display_order - b.display_order);
    const specializations = db.specializations
      .filter((s) => s.is_active)
      .sort((a, b) => a.display_order - b.display_order);
    return NextResponse.json(
      { domains, specializations },
      {
        headers: {
          "Cache-Control": "private, max-age=60",
          "X-Starsky-Timing": `taxonomy=${(performance.now() - t0).toFixed(1)}ms`,
        },
      }
    );
  }

  // Fast Path 2: Specific bookmarked scholars only (for Student dashboard saved tab)
  if (scope === "saved") {
    const rawIds = searchParams.get("ids") || "";
    const idSet = new Set(
      rawIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    if (idSet.size === 0) {
      return NextResponse.json({ scholars: [] });
    }
    const scholars = getEnrichedScholars(true, db).filter((item) =>
      idSet.has(item.scholar.id)
    );
    return NextResponse.json(
      { scholars },
      {
        headers: {
          "X-Starsky-Timing": `saved=${(performance.now() - t0).toFixed(1)}ms`,
        },
      }
    );
  }

  const session = await getSessionContext(db);
  const isPremiumUnlocked = hasActivePremiumAccess(
    db,
    session?.user.id,
    session?.user.role
  );
  const freeScholarLimit = db.website_settings.free_scholar_limit || 5;
  const activePlans = (db.subscription_plans || [])
    .filter((p) => p.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  // Derive authenticated applicant's existing applications keyed by internship_id
  const studentApplications =
    session?.user.role === "student" ||
    session?.user.role === "scholar" ||
    session?.user.role === "faculty"
      ? getStudentApplicationMap(session.user.id, db)
      : {};

  // Single Internship Details lookup
  if (internshipId) {
    const enrichedInternship = getEnrichedInternshipById(internshipId, false);
    if (!enrichedInternship) {
      return NextResponse.json(
        { error: "Research opportunity not found." },
        { status: 404 }
      );
    }
    const scholarDetails =
      enrichedInternship.providerType !== "institution" && enrichedInternship.scholar?.id
        ? getEnrichedScholarById(enrichedInternship.scholar.id, false)
        : null;

    const isEligible = session
      ? isRoleEligibleForInternship(enrichedInternship.internship, session.user.role)
      : true;

    return NextResponse.json({
      internship: enrichedInternship,
      scholarDetails,
      isEligible,
      studentApplication: studentApplications[internshipId] || null,
      studentApplications,
      isPremiumUnlocked,
    });
  }

  if (scholarId) {
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required to view detailed PhD Scholar profiles." },
        { status: 401 }
      );
    }

    if (incrementView) {
      const target = db.phd_scholar_profiles.find((s) => s.id === scholarId);
      if (target) {
        target.profile_views += 1;
        writeDb(db);
      }
    }

    const enriched = getEnrichedScholarById(scholarId, false);
    if (!enriched) {
      return NextResponse.json(
        { error: "Scholar not found or not yet verified." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      scholar: enriched,
      isPremiumUnlocked,
      subscriptionPlans: activePlans,
      studentApplications,
    });
  }

  const allApprovedScholars = getEnrichedScholars(true, db);
  const domains = db.academic_domains
    .filter((d) => d.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const specializations = db.specializations
    .filter((s) => s.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const visibleScholars = allApprovedScholars;
  const lockedScholars: EnrichedScholar[] = [];
  const lockedScholarPreviews: LockedScholarPreview[] = [];

  const allPublicInternships = getEnrichedInternships(true, db);
  // Show only opportunities for which the logged-in applicant role (student/scholar/faculty) is eligible
  const internships =
    session &&
    (session.user.role === "student" ||
      session.user.role === "scholar" ||
      session.user.role === "faculty")
      ? allPublicInternships.filter((item) =>
          isRoleEligibleForInternship(item.internship, session.user.role)
        )
      : allPublicInternships;

  const careers = db.career_listings.filter((c) => c.is_published);
  const testimonials = db.testimonials
    .filter((t) => t.is_featured)
    .sort((a, b) => a.display_order - b.display_order);
  const announcements = db.announcements.filter((a) => a.is_active);

  const registeredStudents = db.profiles.filter(
    (p) => p.role === "student" && p.status === "active" && !p.deleted_at
  ).length;

  return NextResponse.json(
    {
      settings: db.website_settings,
      domains,
      specializations,
      scholars: visibleScholars,
      totalApprovedScholarsCount: allApprovedScholars.length,
      lockedScholarsCount: lockedScholars.length,
      lockedScholarPreviews,
      isPremiumUnlocked,
      freeScholarLimit,
      subscriptionPlans: activePlans,
      internships,
      studentApplications,
      careers,
      testimonials,
      announcements,
      stats: {
        verifiedScholars: allApprovedScholars.length,
        activeInternships: internships.length,
        registeredStudents,
        academicDomains: domains.length,
        specializationsCount: specializations.length,
        totalApplications: db.internship_applications.length,
      },
    },
    {
      headers: {
        "X-Starsky-Timing": `public=${(performance.now() - t0).toFixed(1)}ms`,
      },
    }
  );
}
