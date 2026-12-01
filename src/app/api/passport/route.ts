import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, logActivity, getResearchPassport } from "@/lib/db";
import { ResearchPassport } from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const slug = searchParams.get("slug");
    const profileId = searchParams.get("profile_id");

    const session = await getSessionContext();

    const lookupKey = id || slug || profileId || session?.user?.id;
    if (!lookupKey) {
      return NextResponse.json(
        { success: false, error: "Passport identifier is required" },
        { status: 400 }
      );
    }

    const passport = getResearchPassport(lookupKey);
    if (!passport) {
      return NextResponse.json(
        { success: false, error: "Research Passport not found" },
        { status: 404 }
      );
    }

    const isOwner = session?.user?.id === passport.profile_id;
    const isAdmin = session?.user?.role === "admin";
    const isLoggedIn = Boolean(session?.user);

    // Enforce privacy controls
    if (passport.visibility === "private" && !isOwner && !isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "This Research Passport is private.",
          visibility: "private",
        },
        { status: 403 }
      );
    }

    if (passport.visibility === "registered_only" && !isLoggedIn) {
      return NextResponse.json(
        {
          success: false,
          error: "This Research Passport requires an active STARSKY account to view.",
          visibility: "registered_only",
        },
        { status: 401 }
      );
    }

    // Enrich with user profile info
    const db = readDb();
    const user = db.profiles.find((p) => p.id === passport.profile_id);
    const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === passport.profile_id);
    const student = db.student_profiles.find((s) => s.profile_id === passport.profile_id);

    return NextResponse.json({
      success: true,
      passport,
      user: user
        ? {
            id: user.id,
            full_name: user.full_name,
            avatar_url: user.avatar_url,
            city: user.city,
            state: user.state,
            country: user.country,
            role: user.role,
          }
        : null,
      verified_badges: scholar?.verified_badges || (user?.email_verified ? ["Email Verified"] : []),
      isOwner,
    });
  } catch (error) {
    console.error("Passport GET error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      headline,
      bio,
      research_domains,
      skills,
      primary_affiliation,
      orcid,
      google_scholar_id,
      visibility,
      experiences,
      publications,
      achievements,
      custom_links,
    } = body;

    const db = readDb();
    db.research_passports = db.research_passports || [];

    const now = new Date().toISOString();
    let passport = db.research_passports.find((p) => p.profile_id === session.user.id);

    if (passport) {
      // Update existing passport
      if (headline !== undefined) passport.headline = headline;
      if (bio !== undefined) passport.bio = bio;
      if (Array.isArray(research_domains)) passport.research_domains = research_domains;
      if (Array.isArray(skills)) passport.skills = skills;
      if (primary_affiliation !== undefined) passport.primary_affiliation = primary_affiliation;
      if (orcid !== undefined) passport.orcid = orcid;
      if (google_scholar_id !== undefined) passport.google_scholar_id = google_scholar_id;
      if (visibility) passport.visibility = visibility;
      if (Array.isArray(experiences)) passport.experiences = experiences;
      if (Array.isArray(publications)) passport.publications = publications;
      if (Array.isArray(achievements)) passport.achievements = achievements;
      if (Array.isArray(custom_links)) passport.custom_links = custom_links;
      passport.updated_at = now;
    } else {
      // Create new passport
      const slug =
        session.user.full_name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") +
        "-" +
        Math.random().toString(36).substring(2, 6);

      const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === session.user.id);
      const student = db.student_profiles.find((s) => s.profile_id === session.user.id);

      passport = {
        id: `pass-${session.user.id}`,
        profile_id: session.user.id,
        slug,
        headline: headline || `${session.user.role === "scholar" ? "PhD Doctoral Researcher" : "Student Researcher"} in ${scholar?.research_field || student?.preferred_domains?.[0] || "Academic Research"}`,
        bio: bio || scholar?.biography || student?.bio || "",
        research_domains: research_domains || (scholar ? [scholar.research_field, scholar.specialization] : student?.academic_interests || []),
        skills: skills || scholar?.technical_skills || student?.skills || [],
        primary_affiliation: primary_affiliation || scholar?.university_institution || student?.college_university || "Independent Researcher",
        orcid: orcid || scholar?.orcid_id || "",
        google_scholar_id: google_scholar_id || scholar?.google_scholar_url || "",
        visibility: visibility || "public",
        verified_status: scholar?.verification_status === "approved" ? "fully_verified" : "partially_verified",
        experiences: experiences || [],
        publications: publications || [],
        achievements: achievements || [],
        metrics: {
          collaborations_count: 0,
          projects_completed: 0,
          mentorship_hours: 0,
          endorsements_count: 0,
        },
        custom_links: custom_links || [],
        created_at: now,
        updated_at: now,
      };

      db.research_passports.push(passport);
    }

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      session.user.role,
      "Updated Research Passport",
      "research_passports",
      passport.id,
      `Updated academic portfolio and privacy settings (visibility: ${passport.visibility}).`
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Research Passport updated successfully.",
      passport,
    });
  } catch (error) {
    console.error("Passport POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
