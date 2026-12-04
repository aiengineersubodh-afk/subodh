import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionContext } from "@/lib/auth";
import { applicationSchema } from "@/lib/validations";
import {
  createNotification,
  getEffectiveTargetAudiences,
  getEnrichedApplications,
  getStudentApplicationMap,
  logActivity,
  readDb,
  sanitizePublicScholarProfile,
  writeDb,
} from "@/lib/db";
import {
  ApplicationStatus,
  EnrichedApplication,
  InternshipApplication,
  TargetAudienceRole,
} from "@/types/database";

// Transaction-safe in-process mutex to prevent race conditions from simultaneous application submissions
const submissionQueue = new Map<string, Promise<unknown>>();

async function withSubmissionLock<T>(
  lockKey: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = submissionQueue.get(lockKey) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  submissionQueue.set(
    lockKey,
    prev.then(() => next)
  );
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (submissionQueue.get(lockKey) === next) {
      submissionQueue.delete(lockKey);
    }
  }
}

const MANAGE_APP_MEMBER_ROLES = [
  "owner",
  "admin",
  "department_coordinator",
  "research_supervisor",
];

function formatAudienceLabels(audiences: TargetAudienceRole[]): string {
  return audiences
    .map((a) =>
      a === "student" ? "Students" : a === "scholar" ? "PhD Scholars" : "Faculty / Professors"
    )
    .join(", ");
}

export async function GET(req: NextRequest) {
  const db = readDb();
  const session = await getSessionContext(db);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const internshipId = searchParams.get("internshipId");
  const scope = searchParams.get("scope");

  const allEnriched = getEnrichedApplications(db);

  if (session.user.role === "student") {
    const byInternshipId = getStudentApplicationMap(session.user.id, db);
    const mine = allEnriched
      .filter(
        (item) =>
          (session.studentProfile &&
            item.application.student_profile_id === session.studentProfile.id) ||
          item.application.applicant_profile_id === session.user.id
      )
      .map((item) => ({
        ...item,
        scholarUser: item.scholarUser
          ? sanitizePublicScholarProfile(item.scholarUser)
          : item.scholarUser,
        application: {
          ...item.application,
          scholar_private_notes: "",
        },
      }));

    return NextResponse.json({
      applications: internshipId
        ? mine.filter((m) => m.application.internship_id === internshipId)
        : mine,
      byInternshipId,
      applicationForInternship: internshipId
        ? byInternshipId[internshipId] || null
        : null,
    });
  }

  if (session.user.role === "institution" || scope === "institution") {
    const db = readDb();
    const membership = (db.institution_members || []).find(
      (m) => m.profile_id === session.user.id && m.is_active
    );
    const inst = (db.institutions || []).find(
      (i) =>
        i.owner_profile_id === session.user.id ||
        (membership && i.id === membership.institution_id) ||
        i.contact_person_email.toLowerCase() === session.user.email.toLowerCase()
    );
    if (!inst && session.user.role !== "admin") {
      return NextResponse.json({ applications: [] });
    }
    const instApps = allEnriched.filter(
      (item) =>
        (item.application.institution_id === inst?.id ||
          item.internship.institution_id === inst?.id) &&
        (!internshipId || item.application.internship_id === internshipId)
    );
    return NextResponse.json({ applications: instApps });
  }

  if (session.user.role === "scholar" || session.user.role === "faculty") {
    const researcherProfile = session.scholarProfile || session.facultyProfile;
    const incomingApps = researcherProfile
      ? allEnriched.filter(
          (item) =>
            item.application.scholar_profile_id === researcherProfile.id &&
            !item.internship.institution_id &&
            (!internshipId || item.application.internship_id === internshipId)
        )
      : [];

    const byInternshipId = getStudentApplicationMap(session.user.id);
    const submittedApplications = allEnriched
      .filter((item) => item.application.applicant_profile_id === session.user.id)
      .map((item) => ({
        ...item,
        scholarUser: item.scholarUser
          ? sanitizePublicScholarProfile(item.scholarUser)
          : item.scholarUser,
        application: {
          ...item.application,
          scholar_private_notes: "",
        },
      }));

    return NextResponse.json({
      applications: incomingApps,
      submittedApplications,
      byInternshipId,
      applicationForInternship: internshipId
        ? byInternshipId[internshipId] || null
        : null,
    });
  }

  if (session.user.role === "admin") {
    return NextResponse.json({
      applications: internshipId
        ? allEnriched.filter(
            (item) => item.application.internship_id === internshipId
          )
        : allEnriched,
    });
  }

  return NextResponse.json({ applications: [] });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required to apply for research opportunities." },
        { status: 401 }
      );
    }

    if (
      session.user.role !== "student" &&
      session.user.role !== "scholar" &&
      session.user.role !== "faculty"
    ) {
      return NextResponse.json(
        { error: "Only Student, PhD Scholar, or Faculty accounts can apply for research opportunities." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = applicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Please complete all required application fields.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const authenticatedUserId = session.user.id;
    const applicantRole = session.user.role as TargetAudienceRole;
    const lockKey = `${authenticatedUserId}:${data.internship_id}`;

    return await withSubmissionLock(lockKey, async () => {
      const db = readDb();
      const now = new Date().toISOString();

      const internship = db.internships.find((i) => i.id === data.internship_id);
      if (!internship || internship.status !== "Open") {
        return NextResponse.json(
          { error: "This opportunity is no longer open for applications." },
          { status: 400 }
        );
      }

      // SERVER-SIDE ELIGIBILITY ENFORCEMENT
      const effectiveAudiences = getEffectiveTargetAudiences(internship);
      if (!effectiveAudiences.includes(applicantRole)) {
        return NextResponse.json(
          {
            error: `Eligibility restricted: This opportunity is open exclusively to ${formatAudienceLabels(
              effectiveAudiences
            )}. Your account role (${applicantRole}) is not eligible to apply.`,
          },
          { status: 403 }
        );
      }

      // Resolve provider (Institution OR PhD Scholar / Faculty)
      const isInstitutional = Boolean(
        internship.provider_type === "institution" || internship.institution_id
      );
      const institution = isInstitutional
        ? (db.institutions || []).find((i) => i.id === internship.institution_id)
        : undefined;
      const scholar = !isInstitutional
        ? db.phd_scholar_profiles.find((s) => s.id === internship.scholar_profile_id)
        : undefined;

      if (isInstitutional && !institution) {
        return NextResponse.json(
          { error: "Associated Institution profile not found." },
          { status: 404 }
        );
      }
      if (!isInstitutional && !scholar) {
        return NextResponse.json(
          { error: "Associated Researcher profile not found." },
          { status: 404 }
        );
      }

      // Prevent owner self-application
      if (
        internship.provider_profile_id === authenticatedUserId ||
        (scholar && scholar.profile_id === authenticatedUserId) ||
        (institution && institution.owner_profile_id === authenticatedUserId)
      ) {
        return NextResponse.json(
          { error: "You cannot apply to your own published opportunity." },
          { status: 400 }
        );
      }

      // Resolve or create student profile ID for backward compatibility
      let studentProfile = db.student_profiles.find(
        (s) => s.profile_id === authenticatedUserId
      );
      if (applicantRole === "student" && !studentProfile) {
        studentProfile = {
          id: `stu-${crypto.randomUUID().slice(0, 8)}`,
          profile_id: authenticatedUserId,
          college_university: data.college_university,
          degree: data.degree,
          department: data.department,
          current_year_semester: data.current_academic_year,
          graduation_year: 2027,
          academic_interests: data.research_interests,
          preferred_domains: [],
          skills: data.technical_skills,
          programming_languages: [],
          previous_projects: data.relevant_experience,
          research_experience: data.relevant_experience,
          certifications: [],
          resume_url: data.resume_url,
          linkedin_url: data.linkedin_url || "",
          github_url: "",
          portfolio_url: data.portfolio_url || "",
          bio: "",
          created_at: now,
          updated_at: now,
        };
        db.student_profiles.push(studentProfile);
        const u = db.profiles.find((p) => p.id === authenticatedUserId);
        if (u) u.onboarding_completed = true;
      }

      const applicantRecordId = studentProfile ? studentProfile.id : `applicant-${authenticatedUserId}`;

      // Duplicate check across both applicant_profile_id and student_profile_id
      const duplicate = db.internship_applications.find(
        (a) =>
          a.internship_id === internship.id &&
          (a.applicant_profile_id === authenticatedUserId ||
            (studentProfile && a.student_profile_id === studentProfile.id)) &&
          a.status !== "Withdrawn"
      );

      if (duplicate) {
        return NextResponse.json(
          {
            error: `You have already applied for this opportunity (Current status: ${duplicate.status}).`,
            existingStatus: duplicate.status,
            applicationId: duplicate.id,
          },
          { status: 409 }
        );
      }

      const newApp: InternshipApplication = {
        id: `app-${crypto.randomUUID().slice(0, 8)}`,
        internship_id: internship.id,
        student_profile_id: applicantRecordId,
        applicant_profile_id: authenticatedUserId,
        applicant_role: applicantRole,
        scholar_profile_id: scholar ? scholar.id : "",
        institution_id: institution ? institution.id : undefined,
        student_full_name: data.student_full_name.trim(),
        student_email: data.student_email.trim(),
        student_phone: data.student_phone.trim(),
        college_university: data.college_university.trim(),
        degree: data.degree.trim(),
        department: data.department.trim(),
        current_academic_year: data.current_academic_year.trim(),
        research_interests: data.research_interests,
        technical_skills: data.technical_skills,
        statement_of_purpose: data.statement_of_purpose.trim(),
        relevant_experience: data.relevant_experience.trim(),
        expected_availability: data.expected_availability.trim(),
        preferred_duration: data.preferred_duration.trim(),
        resume_url: data.resume_url,
        portfolio_url: data.portfolio_url || "",
        linkedin_url: data.linkedin_url || "",
        additional_message: data.additional_message || "",
        status: "Submitted",
        scholar_private_notes: "",
        is_reported: false,
        submitted_at: now,
        updated_at: now,
      };

      db.internship_applications.unshift(newApp);

      // 1. Notify Applicant
      const applicantDashboardLink =
        applicantRole === "faculty"
          ? "/dashboard/faculty"
          : applicantRole === "scholar"
          ? "/dashboard/scholar"
          : "/dashboard/student/applications";

      const providerLabel = isInstitutional
        ? institution!.name
        : db.profiles.find((p) => p.id === scholar?.profile_id)?.role === "faculty"
        ? "the faculty supervisor"
        : "the PhD scholar";

      createNotification(db, {
        recipient_profile_id: authenticatedUserId,
        title: "Application Submitted Successfully",
        message: `Your application for '${internship.title}' has been sent to ${providerLabel}.`,
        type: "success",
        link_url: applicantDashboardLink,
      });

      // 2. Notify Opportunity Owner
      if (isInstitutional && institution?.owner_profile_id) {
        createNotification(db, {
          recipient_profile_id: institution.owner_profile_id,
          title: "New Institutional Opportunity Application",
          message: `${newApp.student_full_name} (${applicantRole}, ${newApp.college_university}) applied for '${internship.title}'.`,
          type: "info",
          link_url: "/dashboard/institution?tab=applications",
        });
      } else if (scholar) {
        const recipientUser = db.profiles.find((p) => p.id === scholar.profile_id);
        const isFaculty = recipientUser?.role === "faculty";
        createNotification(db, {
          recipient_profile_id: scholar.profile_id,
          title: "New Research Opportunity Application",
          message: `${newApp.student_full_name} (${applicantRole}, ${newApp.college_university}) applied for '${internship.title}'.`,
          type: "info",
          link_url: isFaculty
            ? "/dashboard/faculty/applications"
            : "/dashboard/scholar/applications",
        });
      }

      logActivity(db, {
        actor_profile_id: authenticatedUserId,
        actor_name: session.user.full_name,
        actor_role: applicantRole,
        action: "Submitted Opportunity Application",
        entity_type: "internship_applications",
        entity_id: newApp.id,
        details: `${newApp.student_full_name} (${applicantRole}) applied to '${internship.title}'.`,
      });

      writeDb(db);

      const enrichedApplication = getEnrichedApplications().find(
        (item) => item.application.id === newApp.id
      );

      return NextResponse.json({
        success: true,
        application: newApp,
        enrichedApplication: enrichedApplication
          ? {
              ...enrichedApplication,
              scholarUser: enrichedApplication.scholarUser
                ? sanitizePublicScholarProfile(enrichedApplication.scholarUser)
                : enrichedApplication.scholarUser,
              application: {
                ...enrichedApplication.application,
                scholar_private_notes: "",
              },
            }
          : undefined,
      });
    });
  } catch (err) {
    console.error("Application submission error:", err);
    return NextResponse.json(
      { error: "Failed to submit opportunity application." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const applicationId = body.applicationId || body.id;
    const {
      status,
      scholar_private_notes,
      is_reported,
      report_reason,
      interview_scheduled_at,
      interview_meeting_link,
      interview_notes,
      rejection_reason,
    } = body;

    if (!applicationId) {
      return NextResponse.json(
        { error: "Application ID is required." },
        { status: 400 }
      );
    }

    const db = readDb();
    const app = db.internship_applications.find((a) => a.id === applicationId);
    if (!app) {
      return NextResponse.json(
        { error: "Application not found." },
        { status: 404 }
      );
    }

    const internship = db.internships.find((i) => i.id === app.internship_id);
    const scholar = db.phd_scholar_profiles.find(
      (s) => s.id === app.scholar_profile_id
    );
    const student = db.student_profiles.find(
      (st) => st.id === app.student_profile_id
    );
    const applicantProfileId = app.applicant_profile_id || student?.profile_id;
    const isApplicantSelf = applicantProfileId === session.user.id;

    // 1. Applicant Withdrawal Flow (Student, or Scholar/Faculty withdrawing their own submitted app)
    if (session.user.role === "student" || (isApplicantSelf && status === "Withdrawn")) {
      if (!isApplicantSelf) {
        return NextResponse.json(
          { error: "Forbidden: You can only manage your own applications." },
          { status: 403 }
        );
      }
      if (status !== "Withdrawn") {
        return NextResponse.json(
          { error: "Applicants can only withdraw applications." },
          { status: 403 }
        );
      }
      if (app.status === "Accepted" || app.status === "Rejected") {
        return NextResponse.json(
          { error: "Finalized applications cannot be withdrawn." },
          { status: 400 }
        );
      }

      app.status = "Withdrawn";
      app.updated_at = new Date().toISOString();

      if (scholar) {
        createNotification(db, {
          recipient_profile_id: scholar.profile_id,
          title: "Application Withdrawn",
          message: `${app.student_full_name} withdrew their application for '${
            internship?.title || "Opportunity"
          }'.`,
          type: "warning",
          link_url: "/dashboard/scholar/applications",
        });
      } else if (internship?.institution_id) {
        const inst = (db.institutions || []).find((i) => i.id === internship.institution_id);
        if (inst?.owner_profile_id) {
          createNotification(db, {
            recipient_profile_id: inst.owner_profile_id,
            title: "Application Withdrawn",
            message: `${app.student_full_name} withdrew their application for '${internship.title}'.`,
            type: "warning",
            link_url: "/dashboard/institution?tab=applications",
          });
        }
      }

      logActivity(db, {
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        action: "Withdrew Opportunity Application",
        entity_type: "internship_applications",
        entity_id: app.id,
        details: `Withdrew application for '${internship?.title || app.internship_id}'.`,
      });

      writeDb(db);
      return NextResponse.json({ success: true, application: app });
    }

    // 2. Provider / Admin Review Authorization
    if (session.user.role !== "admin") {
      const targetInstitutionId = app.institution_id || internship?.institution_id;
      if (targetInstitutionId) {
        const inst = (db.institutions || []).find((i) => i.id === targetInstitutionId);
        const membership = (db.institution_members || []).find(
          (m) =>
            m.institution_id === targetInstitutionId &&
            m.profile_id === session.user.id &&
            m.is_active
        );
        const isOwner = inst?.owner_profile_id === session.user.id;
        const canManage = Boolean(
          isOwner || (membership && MANAGE_APP_MEMBER_ROLES.includes(membership.role))
        );
        if (!canManage) {
          return NextResponse.json(
            {
              error:
                "Forbidden: You do not have permission to review applications for this institutional opportunity.",
            },
            { status: 403 }
          );
        }
      } else if (session.user.role === "scholar" || session.user.role === "faculty") {
        if (!scholar || scholar.profile_id !== session.user.id) {
          return NextResponse.json(
            {
              error:
                "Forbidden: You can only access and update applications submitted to your own opportunities.",
            },
            { status: 403 }
          );
        }
      } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const validStatuses: ApplicationStatus[] = [
      "Draft",
      "Submitted",
      "Under Review",
      "Shortlisted",
      "Interview Scheduled",
      "Accepted",
      "Rejected",
      "Withdrawn",
    ];

    if (status && validStatuses.includes(status)) {
      const oldStatus = app.status;
      app.status = status;

      if (interview_scheduled_at !== undefined) app.interview_scheduled_at = interview_scheduled_at;
      if (interview_meeting_link !== undefined) app.interview_meeting_link = interview_meeting_link;
      if (interview_notes !== undefined) app.interview_notes = interview_notes;
      if (rejection_reason !== undefined) app.rejection_reason = rejection_reason;

      if (applicantProfileId && oldStatus !== status) {
        const notifType =
          status === "Accepted" || status === "Shortlisted" || status === "Interview Scheduled"
            ? "success"
            : status === "Rejected"
            ? "error"
            : "info";

        let notifMsg = `Your application for '${internship?.title || "Research Opportunity"}' has been updated to '${status}'.`;
        if (status === "Interview Scheduled" && interview_scheduled_at) {
          notifMsg += ` Interview scheduled for: ${new Date(interview_scheduled_at).toLocaleString()}.${interview_meeting_link ? ` Link: ${interview_meeting_link}` : ""}`;
        } else if (status === "Rejected" && rejection_reason) {
          notifMsg += ` Feedback: ${rejection_reason}`;
        }

        createNotification(db, {
          recipient_profile_id: applicantProfileId,
          title: `Application ${status}`,
          message: notifMsg,
          type: notifType,
          link_url:
            app.applicant_role === "faculty"
              ? "/dashboard/faculty"
              : app.applicant_role === "scholar"
              ? "/dashboard/scholar"
              : "/dashboard/student/applications",
        });
      }
    }

    if (scholar_private_notes !== undefined) {
      app.scholar_private_notes = String(scholar_private_notes);
    }

    if (is_reported !== undefined) {
      app.is_reported = Boolean(is_reported);
      if (report_reason !== undefined) {
        app.report_reason = String(report_reason);
      }
    }

    app.updated_at = new Date().toISOString();

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: `Updated Application (${app.status})`,
      entity_type: "internship_applications",
      entity_id: app.id,
      details: `Updated ${app.student_full_name}'s application status to ${app.status}.`,
    });

    writeDb(db);
    return NextResponse.json({ success: true, application: app });
  } catch {
    return NextResponse.json(
      { error: "Failed to update application." },
      { status: 500 }
    );
  }
}
