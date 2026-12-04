import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionContext } from "@/lib/auth";
import {
  facultyOnboardingSchema,
  validateAcademicDomainAndSpecialization,
} from "@/lib/validations";
import { createNotification, logActivity, readDb, writeDb } from "@/lib/db";
import { Internship, PhdScholarProfile } from "@/types/database";

export async function GET() {
  const session = await getSessionContext();
  if (!session || (session.user.role !== "faculty" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const db = readDb();
  const facultyProfile = db.phd_scholar_profiles.find(
    (s) => s.profile_id === session.user.id
  );
  const internships = facultyProfile
    ? db.internships.filter((i) => i.scholar_profile_id === facultyProfile.id)
    : [];

  return NextResponse.json({
    user: session.user,
    facultyProfile: facultyProfile || null,
    internships,
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || (session.user.role !== "faculty" && session.user.role !== "admin")) {
      return NextResponse.json(
        { error: "Unauthorized: Only registered Faculty can update faculty profiles." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const isDraft = Boolean(body.is_draft);
    const onboardingStep = Number(body.onboarding_step) || 1;

    const db = readDb();
    const now = new Date().toISOString();

    const userRecord = db.profiles.find((p) => p.id === session.user.id);
    if (!userRecord) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const existingIdx = db.phd_scholar_profiles.findIndex(
      (s) => s.profile_id === session.user.id
    );
    const existing = existingIdx >= 0 ? db.phd_scholar_profiles[existingIdx] : null;
    const facultyId = existing ? existing.id : `fac-${crypto.randomUUID().slice(0, 8)}`;

    if (isDraft) {
      // Validate domain & specialization if provided in draft
      let draftDomainName = existing?.research_field || "Engineering";
      let draftSpecName = existing?.specialization || "";
      if (body.domain_id || body.specialization_id) {
        const val = validateAcademicDomainAndSpecialization(
          db.academic_domains,
          db.specializations,
          body.domain_id ? String(body.domain_id) : undefined,
          body.specialization_id ? String(body.specialization_id) : undefined,
          false
        );
        if (!val.valid) {
          return NextResponse.json({ error: val.error }, { status: 400 });
        }
        if (val.domain) draftDomainName = val.domain.name;
        if (val.specialization) draftSpecName = val.specialization.name;
      }

      if (body.full_name) userRecord.full_name = String(body.full_name).trim();
      if (body.phone) userRecord.phone = String(body.phone).trim();
      if (body.gender !== undefined) userRecord.gender = String(body.gender);
      if (body.country) userRecord.country = String(body.country).trim();
      if (body.state !== undefined) userRecord.state = String(body.state).trim();
      if (body.city !== undefined) userRecord.city = String(body.city).trim();
      if (body.avatar_url) userRecord.avatar_url = String(body.avatar_url);
      userRecord.updated_at = now;

      const draftFaculty: PhdScholarProfile = {
        id: facultyId,
        profile_id: session.user.id,
        university_institution:
          body.university_institution !== undefined
            ? String(body.university_institution)
            : existing?.university_institution || "",
        department:
          body.department !== undefined
            ? String(body.department)
            : existing?.department || "",
        designation:
          body.designation !== undefined
            ? String(body.designation)
            : existing?.designation || "Professor",
        highest_qualification:
          body.highest_qualification !== undefined
            ? String(body.highest_qualification)
            : existing?.highest_qualification || "Ph.D.",
        years_of_experience:
          body.years_of_experience !== undefined
            ? Number(body.years_of_experience) || 0
            : existing?.years_of_experience || 0,
        research_field: draftDomainName,
        specialization: draftSpecName,
        domain_id: body.domain_id ? String(body.domain_id) : existing?.domain_id || "",
        specialization_id: body.specialization_id
          ? String(body.specialization_id)
          : existing?.specialization_id || "",
        enrollment_year: 2015,
        expected_completion_year: 2030,
        current_research_topic:
          body.current_research_topic !== undefined
            ? String(body.current_research_topic)
            : existing?.current_research_topic || "",
        biography:
          body.biography !== undefined
            ? String(body.biography)
            : existing?.biography || "",
        lab_name:
          body.lab_name !== undefined ? String(body.lab_name) : existing?.lab_name || "",
        lab_website_url:
          body.lab_website_url !== undefined
            ? String(body.lab_website_url)
            : existing?.lab_website_url || "",
        laboratory_experience:
          body.laboratory_experience !== undefined
            ? String(body.laboratory_experience)
            : existing?.laboratory_experience || "",
        education_summary:
          body.education_summary !== undefined
            ? String(body.education_summary)
            : existing?.education_summary || "",
        research_interests: Array.isArray(body.research_interests)
          ? body.research_interests
          : existing?.research_interests || [],
        technical_skills: Array.isArray(body.technical_skills)
          ? body.technical_skills
          : existing?.technical_skills || [],
        research_tools: [],
        certifications: [],
        google_scholar_url:
          body.google_scholar_url !== undefined
            ? String(body.google_scholar_url)
            : existing?.google_scholar_url || "",
        orcid_id:
          body.orcid_id !== undefined ? String(body.orcid_id) : existing?.orcid_id || "",
        linkedin_url:
          body.linkedin_url !== undefined
            ? String(body.linkedin_url)
            : existing?.linkedin_url || "",
        github_url: "",
        personal_website_url:
          body.personal_website_url !== undefined
            ? String(body.personal_website_url)
            : existing?.personal_website_url || "",
        internship_availability:
          body.internship_availability !== undefined
            ? Boolean(body.internship_availability)
            : existing?.internship_availability ?? true,
        verification_status: existing?.verification_status || "approved",
        profile_views: existing?.profile_views || 0,
        is_featured: existing?.is_featured ?? true,
        onboarding_step: onboardingStep,
        created_at: existing ? existing.created_at : now,
        updated_at: now,
      };

      if (existingIdx >= 0) {
        db.phd_scholar_profiles[existingIdx] = draftFaculty;
      } else {
        db.phd_scholar_profiles.push(draftFaculty);
      }

      writeDb(db);
      return NextResponse.json({
        success: true,
        isDraft: true,
        facultyProfile: draftFaculty,
      });
    }

    const parsed = facultyOnboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid faculty profile data." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Strict Domain & Specialization Validation
    const acadValidation = validateAcademicDomainAndSpecialization(
      db.academic_domains,
      db.specializations,
      data.domain_id,
      data.specialization_id,
      true
    );
    if (!acadValidation.valid) {
      return NextResponse.json(
        { error: acadValidation.error || "Selected domain or specialization is invalid." },
        { status: 400 }
      );
    }

    const domain = acadValidation.domain!;
    const specialization = acadValidation.specialization!;

    // 1. Update Core Profile
    userRecord.full_name = data.full_name.trim();
    userRecord.phone = data.phone.trim();
    userRecord.country = data.country.trim();
    userRecord.state = data.state.trim();
    userRecord.city = data.city.trim();
    if (data.avatar_url) userRecord.avatar_url = data.avatar_url.trim();
    userRecord.onboarding_completed = true;
    userRecord.updated_at = now;

    // 2. Create or Update Faculty Profile in Researcher Store
    const facultyRecord: PhdScholarProfile = {
      id: facultyId,
      profile_id: session.user.id,
      university_institution: data.university_institution.trim(),
      department: data.department.trim(),
      designation: data.designation.trim(),
      highest_qualification: data.highest_qualification || "Ph.D.",
      years_of_experience: data.years_of_experience ?? existing?.years_of_experience ?? 0,
      research_field: domain.name,
      specialization: specialization.name,
      domain_id: domain.id,
      specialization_id: specialization.id,
      enrollment_year: 2015,
      expected_completion_year: 2030,
      current_research_topic: data.current_research_topic.trim(),
      biography: data.biography.trim(),
      lab_name: data.lab_name?.trim() || "",
      lab_website_url: data.lab_website_url?.trim() || "",
      laboratory_experience: data.laboratory_experience?.trim() || data.lab_name?.trim() || "",
      education_summary: `${data.highest_qualification || "Ph.D."}, ${data.department}, ${data.university_institution}`,
      research_interests: data.research_interests,
      technical_skills: data.technical_skills || [],
      research_tools: [],
      certifications: [],
      google_scholar_url: data.google_scholar_url?.trim() || "",
      orcid_id: data.orcid_id?.trim() || "",
      linkedin_url: data.linkedin_url?.trim() || "",
      github_url: "",
      personal_website_url: data.personal_website_url?.trim() || "",
      internship_availability: data.internship_availability,
      verification_status: "approved",
      profile_views: existing?.profile_views || 0,
      is_featured: true,
      onboarding_step: 4,
      created_at: existing ? existing.created_at : now,
      updated_at: now,
    };

    if (existingIdx >= 0) {
      db.phd_scholar_profiles[existingIdx] = facultyRecord;
    } else {
      db.phd_scholar_profiles.push(facultyRecord);
    }

    // 3. Optional Initial Internship Creation during Onboarding
    let createdInternship: Internship | null = null;
    if (data.create_initial_internship && data.internship_title && data.internship_description) {
      createdInternship = {
        id: `int-${crypto.randomUUID().slice(0, 8)}`,
        scholar_profile_id: facultyId,
        domain_id: domain.id,
        specialization_id: specialization.id,
        title: data.internship_title.trim(),
        description: data.internship_description.trim(),
        required_skills: data.required_student_skills || [],
        eligibility_criteria: data.eligibility_criteria?.trim() || "Enrolled university students with foundational research coursework.",
        duration: data.duration?.trim() || "8 Weeks",
        available_positions: data.available_positions || 2,
        mode: data.internship_mode || "Hybrid",
        application_deadline:
          data.application_deadline ||
          new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
        stipend: data.stipend?.trim() || "Academic Credit / Certificate",
        status: data.internship_status || "Open",
        moderation_status: "approved",
        created_at: now,
        updated_at: now,
      };
      db.internships.unshift(createdInternship);
    }

    // 4. Notifications & Audit Log
    const admins = db.profiles.filter((p) => p.role === "admin" && p.status === "active");
    for (const admin of admins) {
      createNotification(db, {
        recipient_profile_id: admin.id,
        title: "New Faculty Profile Active",
        message: `${userRecord.full_name} (${facultyRecord.designation}, ${facultyRecord.university_institution}) completed onboarding under ${domain.name}.`,
        type: "success",
        link_url: "/admin/scholars",
      });
    }

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: userRecord.full_name,
      actor_role: "faculty",
      action: "Completed Faculty Profile Onboarding",
      entity_type: "phd_scholar_profiles",
      entity_id: facultyId,
      details: `${userRecord.full_name} (${facultyRecord.designation}, ${facultyRecord.university_institution}) completed faculty onboarding.`,
    });

    writeDb(db);

    return NextResponse.json({
      success: true,
      redirectUrl: "/dashboard/faculty",
      facultyProfile: facultyRecord,
      createdInternship,
    });
  } catch (err) {
    console.error("Faculty onboarding error:", err);
    return NextResponse.json(
      { error: "Failed to complete faculty onboarding." },
      { status: 500 }
    );
  }
}
