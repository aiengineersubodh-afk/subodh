import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionContext } from "@/lib/auth";
import {
  internshipSchema,
  validateAcademicDomainAndSpecialization,
} from "@/lib/validations";
import {
  createNotification,
  getEffectiveTargetAudiences,
  logActivity,
  readDb,
  writeDb,
} from "@/lib/db";
import { Institution, InstitutionMember, Internship, TargetAudienceRole } from "@/types/database";

const MANAGE_OPPORTUNITY_MEMBER_ROLES = [
  "owner",
  "admin",
  "department_coordinator",
  "research_supervisor",
];

function resolveInstitutionAccess(
  db: ReturnType<typeof readDb>,
  userId: string,
  userEmail: string,
  userRole: string
): { institution?: Institution; membership?: InstitutionMember; canManage: boolean } {
  const membership = (db.institution_members || []).find(
    (m) => m.profile_id === userId && m.is_active
  );
  const institution = (db.institutions || []).find(
    (i) =>
      i.owner_profile_id === userId ||
      (membership && i.id === membership.institution_id) ||
      (userRole === "institution" && i.contact_person_email.toLowerCase() === userEmail.toLowerCase())
  );
  if (!institution) return { canManage: false };

  const isOwner = institution.owner_profile_id === userId || userRole === "institution";
  const memberCanManage = Boolean(
    membership &&
      membership.institution_id === institution.id &&
      MANAGE_OPPORTUNITY_MEMBER_ROLES.includes(membership.role)
  );
  return { institution, membership, canManage: isOwner || memberCanManage };
}

export async function GET(req: NextRequest) {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = readDb();
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");

  if (session.user.role === "institution" || scope === "institution") {
    const { institution } = resolveInstitutionAccess(
      db,
      session.user.id,
      session.user.email,
      session.user.role
    );
    if (!institution && session.user.role !== "admin") {
      return NextResponse.json({ internships: [] });
    }
    const instId = searchParams.get("institutionId") || institution?.id;
    const internships = db.internships
      .filter((i) => i.institution_id === instId)
      .map((i) => ({ ...i, target_audiences: getEffectiveTargetAudiences(i) }));
    return NextResponse.json({ internships, institution });
  }

  if (session.user.role === "scholar" || session.user.role === "faculty") {
    const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === session.user.id);
    if (!scholar) {
      return NextResponse.json({ internships: [] });
    }
    const internships = db.internships
      .filter((i) => i.scholar_profile_id === scholar.id && !i.institution_id)
      .map((i) => ({ ...i, target_audiences: getEffectiveTargetAudiences(i) }));
    return NextResponse.json({ internships });
  }

  if (session.user.role === "admin") {
    return NextResponse.json({
      internships: db.internships.map((i) => ({
        ...i,
        target_audiences: getEffectiveTargetAudiences(i),
      })),
    });
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = readDb();
    const body = await req.json();
    const isInstitutionalPost =
      session.user.role === "institution" || Boolean(body.as_institution);

    // 1. Validate opportunity fields
    const parsed = internshipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid opportunity details." },
        { status: 400 }
      );
    }
    const data = parsed.data;
    const now = new Date().toISOString();

    // 2. INSTITUTIONAL OPPORTUNITY FLOW
    if (isInstitutionalPost) {
      const { institution, canManage } = resolveInstitutionAccess(
        db,
        session.user.id,
        session.user.email,
        session.user.role
      );
      if (!institution || !canManage) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Only authorized Institution owners or designated coordinators can publish institutional opportunities.",
          },
          { status: 403 }
        );
      }

      // Resolve domain & specialization (optional for institution, defaults to first active if omitted)
      const requestedDomainId = data.domain_id || db.academic_domains.find((d) => d.is_active)?.id || "";
      const requestedSpecId =
        data.specialization_id ||
        db.specializations.find((s) => s.domain_id === requestedDomainId && s.is_active)?.id ||
        db.specializations.find((s) => s.is_active)?.id ||
        "";

      const acadValidation = validateAcademicDomainAndSpecialization(
        db.academic_domains,
        db.specializations,
        requestedDomainId,
        requestedSpecId,
        true
      );
      if (!acadValidation.valid) {
        return NextResponse.json(
          { error: acadValidation.error || "Selected academic domain or specialization is invalid." },
          { status: 400 }
        );
      }
      const domain = acadValidation.domain!;
      const specialization = acadValidation.specialization!;

      const targetAudiences: TargetAudienceRole[] =
        data.target_audiences && data.target_audiences.length > 0
          ? Array.from(new Set(data.target_audiences))
          : ["student", "scholar", "faculty"];

      const newOpportunity: Internship = {
        id: `int-${crypto.randomUUID().slice(0, 8)}`,
        scholar_profile_id: "",
        provider_type: "institution",
        provider_profile_id: session.user.id,
        institution_id: institution.id,
        target_audiences: targetAudiences,
        domain_id: domain.id,
        specialization_id: specialization.id,
        title: data.title.trim(),
        description: data.description.trim(),
        required_skills: data.required_skills,
        eligibility_criteria: data.eligibility_criteria.trim(),
        required_qualifications: data.required_qualifications?.trim() || "",
        institution_department:
          data.institution_department?.trim() || institution.departments?.[0] || institution.name,
        application_instructions: data.application_instructions?.trim() || "",
        duration: data.duration.trim(),
        available_positions: data.available_positions,
        mode: data.mode,
        application_deadline: data.application_deadline,
        stipend: data.stipend || "Institutional Grant / Stipend",
        is_paid:
          body.is_paid !== undefined
            ? Boolean(body.is_paid)
            : !data.stipend?.toLowerCase().includes("unpaid"),
        opportunity_type: data.opportunity_type || "Institutional Research Program",
        objectives: Array.isArray(body.objectives) ? body.objectives : [],
        deliverables: Array.isArray(body.deliverables) ? body.deliverables : [],
        prerequisites: Array.isArray(body.prerequisites) ? body.prerequisites : [],
        status: data.status,
        moderation_status: "approved",
        created_at: now,
        updated_at: now,
      };

      db.internships.unshift(newOpportunity);
      institution.active_internships_count = db.internships.filter(
        (i) => i.institution_id === institution.id && i.status === "Open"
      ).length;
      institution.updated_at = now;

      const admins = db.profiles.filter((p) => p.role === "admin" && p.status === "active");
      for (const admin of admins) {
        createNotification(db, {
          recipient_profile_id: admin.id,
          title: "New Institutional Research Opportunity",
          message: `${institution.name} published '${newOpportunity.title}' (${newOpportunity.opportunity_type}) for ${targetAudiences.join(", ")}.`,
          type: "info",
          link_url: "/admin/internships",
        });
      }

      logActivity(db, {
        actor_profile_id: session.user.id,
        actor_name: institution.name,
        actor_role: session.user.role,
        action: "Created Institutional Opportunity",
        entity_type: "internships",
        entity_id: newOpportunity.id,
        details: `${institution.name} published '${newOpportunity.title}' targeting ${targetAudiences.join(", ")}.`,
      });

      writeDb(db);

      return NextResponse.json({
        success: true,
        internship: newOpportunity,
        domain,
        specialization,
        institution,
      });
    }

    // 3. PHD SCHOLAR & FACULTY OPPORTUNITY FLOW
    if (session.user.role !== "scholar" && session.user.role !== "faculty") {
      return NextResponse.json(
        {
          error:
            "Unauthorized: Only PhD Scholars, Faculty Members, and authorized Institutions can publish research opportunities.",
        },
        { status: 403 }
      );
    }

    const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === session.user.id);
    if (!scholar) {
      return NextResponse.json(
        { error: "Please complete your research profile before publishing opportunities." },
        { status: 400 }
      );
    }

    const resolvedDomainId = data.domain_id || scholar.domain_id;
    const resolvedSpecId = data.specialization_id || scholar.specialization_id;

    if (!resolvedDomainId || !resolvedSpecId) {
      return NextResponse.json(
        {
          error:
            "Your profile is missing required academic domain and specialization details. Please complete your academic profile first.",
        },
        { status: 400 }
      );
    }

    const acadValidation = validateAcademicDomainAndSpecialization(
      db.academic_domains,
      db.specializations,
      resolvedDomainId,
      resolvedSpecId,
      true
    );
    if (!acadValidation.valid) {
      return NextResponse.json(
        { error: acadValidation.error || "Academic domain or specialization is invalid." },
        { status: 400 }
      );
    }

    const domain = acadValidation.domain!;
    const specialization = acadValidation.specialization!;

    // Target audience enforcement:
    // - PhD Scholars publish for students (default ["student"])
    // - Faculty can publish for Students, PhD Scholars, or Both Students & PhD Scholars
    let targetAudiences: TargetAudienceRole[] = ["student"];
    if (session.user.role === "faculty" && data.target_audiences && data.target_audiences.length > 0) {
      const allowedFacultyAudiences = data.target_audiences.filter(
        (a): a is "student" | "scholar" => a === "student" || a === "scholar"
      );
      targetAudiences =
        allowedFacultyAudiences.length > 0
          ? Array.from(new Set(allowedFacultyAudiences))
          : ["student"];
    }

    const newInternship: Internship = {
      id: `int-${crypto.randomUUID().slice(0, 8)}`,
      scholar_profile_id: scholar.id,
      provider_type: session.user.role === "faculty" ? "faculty" : "scholar",
      provider_profile_id: session.user.id,
      target_audiences: targetAudiences,
      domain_id: domain.id,
      specialization_id: specialization.id,
      title: data.title.trim(),
      description: data.description.trim(),
      required_skills: data.required_skills,
      eligibility_criteria: data.eligibility_criteria.trim(),
      required_qualifications: data.required_qualifications?.trim() || "",
      institution_department:
        data.institution_department?.trim() ||
        `${scholar.department}, ${scholar.university_institution}`,
      application_instructions: data.application_instructions?.trim() || "",
      duration: data.duration.trim(),
      available_positions: data.available_positions,
      mode: data.mode,
      application_deadline: data.application_deadline,
      stipend: data.stipend || "Unpaid / Academic Credit",
      is_paid:
        body.is_paid !== undefined
          ? Boolean(body.is_paid)
          : !data.stipend?.toLowerCase().includes("unpaid"),
      opportunity_type: data.opportunity_type || "Research Internship",
      objectives: Array.isArray(body.objectives) ? body.objectives : [],
      deliverables: Array.isArray(body.deliverables) ? body.deliverables : [],
      prerequisites: Array.isArray(body.prerequisites) ? body.prerequisites : [],
      status: data.status,
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    };

    db.internships.unshift(newInternship);

    // Notify Admins
    const admins = db.profiles.filter((p) => p.role === "admin" && p.status === "active");
    for (const admin of admins) {
      createNotification(db, {
        recipient_profile_id: admin.id,
        title: `New ${session.user.role === "faculty" ? "Faculty" : "PhD Scholar"} Opportunity`,
        message: `${session.user.full_name} posted '${newInternship.title}' under ${domain.name} → ${specialization.name}.`,
        type: "info",
        link_url: "/admin/internships",
      });
    }

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Created Research Opportunity",
      entity_type: "internships",
      entity_id: newInternship.id,
      details: `Published '${newInternship.title}' (${newInternship.opportunity_type}) targeting ${targetAudiences.join(", ")}.`,
    });

    writeDb(db);

    return NextResponse.json({
      success: true,
      internship: newInternship,
      domain,
      specialization,
      scholar: {
        id: scholar.id,
        research_field: scholar.research_field,
        specialization: scholar.specialization,
        university_institution: scholar.university_institution,
        department: scholar.department,
      },
    });
  } catch (err) {
    console.error("Create opportunity error:", err);
    return NextResponse.json(
      { error: "Failed to create opportunity." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role === "student") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: "Opportunity ID is required." }, { status: 400 });
    }

    const db = readDb();
    const internship = db.internships.find((i) => i.id === id);
    if (!internship) {
      return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
    }

    // Strict ownership & RBAC verification
    if (session.user.role !== "admin") {
      if (internship.institution_id) {
        const { institution, canManage } = resolveInstitutionAccess(
          db,
          session.user.id,
          session.user.email,
          session.user.role
        );
        if (!institution || institution.id !== internship.institution_id || !canManage) {
          return NextResponse.json(
            { error: "Forbidden: You do not have permission to manage this institutional opportunity." },
            { status: 403 }
          );
        }
      } else {
        const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === session.user.id);
        if (!scholar || internship.scholar_profile_id !== scholar.id) {
          return NextResponse.json(
            { error: "Forbidden: You can only manage your own opportunities." },
            { status: 403 }
          );
        }
      }
    }

    if (updates.title !== undefined) internship.title = String(updates.title);
    if (updates.description !== undefined) internship.description = String(updates.description);
    if (
      (session.user.role === "admin" ||
        session.user.role === "faculty" ||
        session.user.role === "institution") &&
      updates.domain_id &&
      updates.specialization_id
    ) {
      const val = validateAcademicDomainAndSpecialization(
        db.academic_domains,
        db.specializations,
        String(updates.domain_id),
        String(updates.specialization_id),
        true
      );
      if (val.valid) {
        internship.domain_id = String(updates.domain_id);
        internship.specialization_id = String(updates.specialization_id);
      }
    }
    if (Array.isArray(updates.required_skills))
      internship.required_skills = updates.required_skills;
    if (updates.eligibility_criteria !== undefined)
      internship.eligibility_criteria = String(updates.eligibility_criteria);
    if (updates.required_qualifications !== undefined)
      internship.required_qualifications = String(updates.required_qualifications);
    if (updates.institution_department !== undefined)
      internship.institution_department = String(updates.institution_department);
    if (updates.application_instructions !== undefined)
      internship.application_instructions = String(updates.application_instructions);
    if (Array.isArray(updates.target_audiences) && updates.target_audiences.length > 0) {
      if (internship.institution_id || session.user.role === "admin") {
        internship.target_audiences = updates.target_audiences.filter((a: string) =>
          ["student", "scholar", "faculty"].includes(a)
        );
      } else if (session.user.role === "faculty") {
        internship.target_audiences = updates.target_audiences.filter((a: string) =>
          ["student", "scholar"].includes(a)
        );
      }
    }
    if (updates.duration !== undefined) internship.duration = String(updates.duration);
    if (updates.available_positions !== undefined)
      internship.available_positions = Number(updates.available_positions);
    if (updates.mode !== undefined) internship.mode = updates.mode;
    if (updates.application_deadline !== undefined)
      internship.application_deadline = String(updates.application_deadline);
    if (updates.stipend !== undefined) internship.stipend = String(updates.stipend);
    if (updates.is_paid !== undefined) internship.is_paid = Boolean(updates.is_paid);
    if (updates.opportunity_type !== undefined) internship.opportunity_type = updates.opportunity_type;
    if (Array.isArray(updates.objectives)) internship.objectives = updates.objectives;
    if (Array.isArray(updates.deliverables)) internship.deliverables = updates.deliverables;
    if (Array.isArray(updates.prerequisites)) internship.prerequisites = updates.prerequisites;
    if (updates.status !== undefined) internship.status = updates.status;
    internship.updated_at = new Date().toISOString();

    if (internship.institution_id) {
      const inst = (db.institutions || []).find((i) => i.id === internship.institution_id);
      if (inst) {
        inst.active_internships_count = db.internships.filter(
          (i) => i.institution_id === inst.id && i.status === "Open"
        ).length;
      }
    }

    // Notify applicants of opportunity status changes
    if (updates.status) {
      const apps = db.internship_applications.filter((a) => a.internship_id === internship.id);
      for (const app of apps) {
        const st = db.student_profiles.find((s) => s.id === app.student_profile_id);
        const recipientId = app.applicant_profile_id || st?.profile_id;
        if (recipientId) {
          createNotification(db, {
            recipient_profile_id: recipientId,
            title: "Opportunity Status Updated",
            message: `The opportunity '${internship.title}' is now marked as ${internship.status}.`,
            type: "info",
            link_url:
              app.applicant_role === "faculty"
                ? "/dashboard/faculty"
                : app.applicant_role === "scholar"
                ? "/dashboard/scholar"
                : "/dashboard/student/applications",
          });
        }
      }
    }

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Updated Research Opportunity",
      entity_type: "internships",
      entity_id: internship.id,
      details: `Updated '${internship.title}' (Status: ${internship.status}).`,
    });

    writeDb(db);

    return NextResponse.json({
      success: true,
      internship,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update opportunity." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role === "student") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Opportunity ID is required." }, { status: 400 });
    }

    const db = readDb();
    const internship = db.internships.find((i) => i.id === id);
    if (!internship) {
      return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
    }

    if (session.user.role !== "admin") {
      if (internship.institution_id) {
        const { institution, canManage } = resolveInstitutionAccess(
          db,
          session.user.id,
          session.user.email,
          session.user.role
        );
        if (!institution || institution.id !== internship.institution_id || !canManage) {
          return NextResponse.json(
            { error: "Forbidden: You cannot delete this institutional opportunity." },
            { status: 403 }
          );
        }
      } else {
        const scholar = db.phd_scholar_profiles.find((s) => s.profile_id === session.user.id);
        if (!scholar || internship.scholar_profile_id !== scholar.id) {
          return NextResponse.json(
            { error: "Forbidden: You can only delete your own opportunities." },
            { status: 403 }
          );
        }
      }
    }

    db.internships = db.internships.filter((i) => i.id !== id);
    db.internship_applications = db.internship_applications.filter(
      (a) => a.internship_id !== id
    );

    if (internship.institution_id) {
      const inst = (db.institutions || []).find((i) => i.id === internship.institution_id);
      if (inst) {
        inst.active_internships_count = db.internships.filter(
          (i) => i.institution_id === inst.id && i.status === "Open"
        ).length;
      }
    }

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Deleted Research Opportunity",
      entity_type: "internships",
      entity_id: id,
      details: `Deleted opportunity '${internship.title}'.`,
    });

    writeDb(db);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete opportunity." },
      { status: 500 }
    );
  }
}
