import crypto from "crypto";
import {
  Assessment,
  AssessmentAnswer,
  AssessmentAttempt,
  AssessmentCreatorType,
  AssessmentEligibilityCriteria,
  AssessmentEvent,
  AssessmentQuestion,
  AssessmentQuestionType,
  AssessmentResult,
  AssessmentSection,
  AssessmentStatus,
  AssessmentVersion,
  DatabaseStore,
  Institution,
  InstitutionMember,
  InstitutionRole,
  Profile,
  StudentProfile,
} from "@/types/database";
import { SessionContext } from "@/lib/auth";
import { createNotification, logActivity } from "@/lib/db";

export const AUTO_GRADABLE_TYPES = new Set<AssessmentQuestionType>([
  "mcq_single",
  "mcq_multi",
  "true_false",
  "numerical",
]);

export const MANUAL_GRADABLE_TYPES = new Set<AssessmentQuestionType>([
  "short_answer",
  "long_descriptive",
  "case_study",
  "research_analysis",
  "code_editor",
  "data_interpretation",
  "file_upload",
  "video_response",
  "essay",
]);

export const ALL_QUESTION_TYPES: AssessmentQuestionType[] = [
  "mcq_single",
  "mcq_multi",
  "true_false",
  "short_answer",
  "long_descriptive",
  "numerical",
  "case_study",
  "research_analysis",
  "code_editor",
  "data_interpretation",
  "file_upload",
  "video_response",
  "essay",
];

export const INSTITUTION_WRITE_ROLES: InstitutionRole[] = [
  "owner",
  "admin",
  "department_coordinator",
  "research_supervisor",
];

export interface CreatorAuthority {
  canCreate: boolean;
  canViewStudio: boolean;
  creatorType?: AssessmentCreatorType;
  institutionId?: string;
  institutionName?: string;
  institutionRole?: InstitutionRole;
  affiliation?: string;
  denialReason?: string;
}

/**
 * Resolves whether the current authenticated user is authorized to create, manage,
 * or view creator studio assessments.
 * - Students: ALWAYS denied creation.
 * - PhD Scholars: Must be active AND verification_status === "approved".
 * - Faculty: Active faculty profile (and if acting in institutional scope, checks active membership).
 * - Institution & Institution Members: Active non-rejected institution; read_only members can view only.
 * - Admin: Can view/moderate all assessments via Admin Control Center.
 */
export function resolveCreatorAuthority(
  session: SessionContext,
  db: DatabaseStore,
  requestedScope?: "personal" | "institution"
): CreatorAuthority {
  const { user } = session;
  if (!user || user.status !== "active" || user.deleted_at) {
    return {
      canCreate: false,
      canViewStudio: false,
      denialReason: "Account is not active.",
    };
  }

  if (user.role === "student") {
    return {
      canCreate: false,
      canViewStudio: false,
      denialReason: "Students cannot create or manage assessments.",
    };
  }

  if (user.role === "admin") {
    return {
      canCreate: false,
      canViewStudio: true,
      denialReason: "Admins moderate assessments via the Admin Control Center.",
    };
  }

  // Check active institution membership (can apply to institution, faculty, or scholar users)
  const membership: InstitutionMember | undefined = (db.institution_members || []).find(
    (m) => m.profile_id === user.id && m.is_active
  );
  const ownedInstitution: Institution | undefined = (db.institutions || []).find(
    (inst) => inst.owner_profile_id === user.id
  );
  const linkedInstitution: Institution | undefined =
    ownedInstitution ||
    (membership
      ? (db.institutions || []).find((inst) => inst.id === membership.institution_id)
      : session.institutionProfile);

  // Institutional account or explicitly requested institutional scope
  if (user.role === "institution" || (requestedScope === "institution" && linkedInstitution)) {
    if (!linkedInstitution) {
      return {
        canCreate: false,
        canViewStudio: true,
        creatorType: "institution",
        denialReason: "Complete institutional onboarding before creating institutional assessments.",
      };
    }
    if (linkedInstitution.verification_status === "rejected") {
      return {
        canCreate: false,
        canViewStudio: true,
        creatorType: "institution",
        institutionId: linkedInstitution.id,
        institutionName: linkedInstitution.name,
        denialReason: "Rejected institutions cannot create or publish assessments.",
      };
    }

    const effectiveRole: InstitutionRole =
      ownedInstitution?.id === linkedInstitution.id
        ? "owner"
        : membership?.role || (user.role === "institution" ? "owner" : "read_only");

    if (!INSTITUTION_WRITE_ROLES.includes(effectiveRole)) {
      return {
        canCreate: false,
        canViewStudio: true,
        creatorType: "institution",
        institutionId: linkedInstitution.id,
        institutionName: linkedInstitution.name,
        institutionRole: effectiveRole,
        affiliation: linkedInstitution.name,
        denialReason: "Read-only institutional members cannot create, edit, publish, or evaluate assessments.",
      };
    }

    return {
      canCreate: true,
      canViewStudio: true,
      creatorType: "institution",
      institutionId: linkedInstitution.id,
      institutionName: linkedInstitution.name,
      institutionRole: effectiveRole,
      affiliation: linkedInstitution.name,
    };
  }

  if (user.role === "faculty") {
    const facultyProfile =
      session.facultyProfile ||
      db.phd_scholar_profiles.find((s) => s.profile_id === user.id);
    return {
      canCreate: true,
      canViewStudio: true,
      creatorType: "faculty",
      institutionId: facultyProfile?.institution_id || linkedInstitution?.id,
      affiliation: facultyProfile?.university_institution || linkedInstitution?.name || "Faculty",
    };
  }

  if (user.role === "scholar") {
    const scholarProfile =
      session.scholarProfile ||
      db.phd_scholar_profiles.find((s) => s.profile_id === user.id);

    if (!scholarProfile || scholarProfile.verification_status !== "approved") {
      return {
        canCreate: false,
        canViewStudio: true,
        creatorType: "scholar",
        affiliation: scholarProfile?.university_institution || "PhD Scholar",
        denialReason:
          "Only verified and approved PhD Scholars can create or publish assessments. Your scholar profile is currently pending verification.",
      };
    }

    return {
      canCreate: true,
      canViewStudio: true,
      creatorType: "scholar",
      institutionId: scholarProfile.institution_id,
      affiliation: scholarProfile.university_institution || "PhD Scholar",
    };
  }

  return {
    canCreate: false,
    canViewStudio: false,
    denialReason: "Unauthorized role.",
  };
}

/**
 * Checks whether a user can manage (view analytics, edit, publish, evaluate) a specific assessment.
 * Enforces strict creator ownership and cross-institution isolation.
 */
export function resolveAssessmentAccess(
  session: SessionContext,
  db: DatabaseStore,
  assessment: Assessment
): {
  canView: boolean;
  canEdit: boolean;
  canPublish: boolean;
  canEvaluate: boolean;
  canViewAnalytics: boolean;
  reason?: string;
} {
  const { user } = session;
  if (!user || user.status !== "active" || user.deleted_at) {
    return { canView: false, canEdit: false, canPublish: false, canEvaluate: false, canViewAnalytics: false, reason: "Account inactive." };
  }

  if (user.role === "admin") {
    return { canView: true, canEdit: false, canPublish: false, canEvaluate: false, canViewAnalytics: true };
  }

  // Institutional assessment: strictly enforce institution_id match + membership role
  if (assessment.creator_type === "institution" && assessment.institution_id) {
    const inst = (db.institutions || []).find((i) => i.id === assessment.institution_id);
    const isOwner = inst?.owner_profile_id === user.id;
    const member = (db.institution_members || []).find(
      (m) => m.institution_id === assessment.institution_id && m.profile_id === user.id && m.is_active
    );

    if (!isOwner && !member) {
      // Allow explicitly assigned evaluator ONLY to evaluate & view
      if (assessment.evaluator_profile_ids?.includes(user.id)) {
        return { canView: true, canEdit: false, canPublish: false, canEvaluate: true, canViewAnalytics: true };
      }
      return {
        canView: false,
        canEdit: false,
        canPublish: false,
        canEvaluate: false,
        canViewAnalytics: false,
        reason: "Cross-institution access denied.",
      };
    }

    const effectiveRole: InstitutionRole = isOwner ? "owner" : member!.role;
    if (effectiveRole === "read_only") {
      return {
        canView: true,
        canEdit: false,
        canPublish: false,
        canEvaluate: false,
        canViewAnalytics: true,
        reason: "Read-only institutional member.",
      };
    }

    return {
      canView: true,
      canEdit: true,
      canPublish: true,
      canEvaluate: true,
      canViewAnalytics: true,
    };
  }

  // Personal Faculty / PhD Scholar assessment
  if (assessment.creator_profile_id === user.id) {
    if (user.role === "scholar") {
      const sp = db.phd_scholar_profiles.find((s) => s.profile_id === user.id);
      if (!sp || sp.verification_status !== "approved") {
        return {
          canView: true,
          canEdit: false,
          canPublish: false,
          canEvaluate: false,
          canViewAnalytics: true,
          reason: "Scholar verification required.",
        };
      }
    }
    return { canView: true, canEdit: true, canPublish: true, canEvaluate: true, canViewAnalytics: true };
  }

  // Assigned evaluator
  if (assessment.evaluator_profile_ids?.includes(user.id)) {
    return { canView: true, canEdit: false, canPublish: false, canEvaluate: true, canViewAnalytics: true };
  }

  return {
    canView: false,
    canEdit: false,
    canPublish: false,
    canEvaluate: false,
    canViewAnalytics: false,
    reason: "Access denied to this assessment.",
  };
}

export function getEffectiveAssessmentStatus(assessment: Assessment, nowMs = Date.now()): AssessmentStatus {
  if (
    assessment.status === "draft" ||
    assessment.status === "archived" ||
    assessment.status === "suspended"
  ) {
    return assessment.status;
  }
  const startMs = new Date(assessment.start_at).getTime();
  const endMs = new Date(assessment.end_at).getTime();
  if (!Number.isNaN(endMs) && nowMs > endMs) {
    return "completed";
  }
  if (!Number.isNaN(startMs) && nowMs < startMs) {
    return "scheduled";
  }
  return "active";
}

export interface SafeCandidateRecord {
  profile_id: string;
  student_profile_id: string;
  full_name: string;
  email: string;
  avatar_url: string;
  college_university: string;
  degree: string;
  department: string;
  domain_id?: string;
  domain_name?: string;
  specialization_id?: string;
  specialization_name?: string;
  current_year_semester: string;
  graduation_year: number;
  skills: string[];
  academic_interests: string[];
  email_verified: boolean;
  onboarding_completed: boolean;
}

export interface CandidateFilterParams {
  search?: string;
  domain_id?: string;
  specialization_id?: string;
  university?: string;
  degree?: string;
  department?: string;
  academic_year?: string;
  graduation_year?: number;
  skill?: string;
  interest?: string;
  verified_only?: boolean;
  criteria?: AssessmentEligibilityCriteria;
}

/**
 * Queries real registered STARSKY students matching filter criteria.
 * Never returns passwords, tokens, non-student accounts, or suspended/deleted users.
 */
export function queryRegisteredCandidates(
  db: DatabaseStore,
  filters: CandidateFilterParams = {}
): SafeCandidateRecord[] {
  const domainMap = new Map(db.academic_domains.map((d) => [d.id, d.name]));
  const specMap = new Map(db.specializations.map((s) => [s.id, s.name]));
  const studentByProfileId = new Map(db.student_profiles.map((sp) => [sp.profile_id, sp]));

  const results: SafeCandidateRecord[] = [];
  const searchLower = filters.search?.trim().toLowerCase() || "";
  const uniLower = filters.university?.trim().toLowerCase() || "";
  const degreeLower = filters.degree?.trim().toLowerCase() || "";
  const deptLower = filters.department?.trim().toLowerCase() || "";
  const yearLower = filters.academic_year?.trim().toLowerCase() || "";
  const skillLower = filters.skill?.trim().toLowerCase() || "";
  const interestLower = filters.interest?.trim().toLowerCase() || "";
  const criteria = filters.criteria;

  for (const profile of db.profiles) {
    if (profile.role !== "student" || profile.status !== "active" || profile.deleted_at) {
      continue;
    }

    const sp: StudentProfile | undefined = studentByProfileId.get(profile.id);
    const domainId = sp?.domain_id || sp?.academic_domain_id || "";
    const specId = sp?.specialization_id || "";
    const domainName = domainId ? domainMap.get(domainId) : undefined;
    const specName = specId ? specMap.get(specId) : sp?.specialization;
    const college = sp?.college_university || "";
    const degree = sp?.degree || "";
    const department = sp?.department || "";
    const currentYear = sp?.current_year_semester || "";
    const gradYear = sp?.graduation_year || 0;
    const skills = sp?.skills || [];
    const interests = sp?.academic_interests || [];

    if (filters.verified_only && !profile.email_verified) continue;
    if (filters.domain_id && domainId !== filters.domain_id) continue;
    if (filters.specialization_id && specId !== filters.specialization_id) continue;
    if (uniLower && !college.toLowerCase().includes(uniLower)) continue;
    if (degreeLower && !degree.toLowerCase().includes(degreeLower)) continue;
    if (deptLower && !department.toLowerCase().includes(deptLower)) continue;
    if (yearLower && !currentYear.toLowerCase().includes(yearLower)) continue;
    if (filters.graduation_year && gradYear !== filters.graduation_year) continue;
    if (skillLower && !skills.some((s) => s.toLowerCase().includes(skillLower))) continue;
    if (interestLower && !interests.some((i) => i.toLowerCase().includes(interestLower))) continue;

    if (criteria) {
      if (criteria.verified_only && !profile.email_verified) continue;
      if (criteria.domain_ids?.length && !criteria.domain_ids.includes(domainId)) continue;
      if (criteria.specialization_ids?.length && !criteria.specialization_ids.includes(specId)) continue;
      if (
        criteria.universities?.length &&
        !criteria.universities.some((u) => college.toLowerCase().includes(u.toLowerCase()))
      ) {
        continue;
      }
      if (
        criteria.degrees?.length &&
        !criteria.degrees.some((d) => degree.toLowerCase().includes(d.toLowerCase()))
      ) {
        continue;
      }
      if (
        criteria.departments?.length &&
        !criteria.departments.some((d) => department.toLowerCase().includes(d.toLowerCase()))
      ) {
        continue;
      }
      if (
        criteria.academic_years?.length &&
        !criteria.academic_years.some((y) => currentYear.toLowerCase().includes(y.toLowerCase()))
      ) {
        continue;
      }
      if (criteria.graduation_years?.length && !criteria.graduation_years.includes(gradYear)) {
        continue;
      }
      if (
        criteria.skills?.length &&
        !criteria.skills.some((reqSkill) =>
          skills.some((s) => s.toLowerCase().includes(reqSkill.toLowerCase()))
        )
      ) {
        continue;
      }
      if (
        criteria.academic_interests?.length &&
        !criteria.academic_interests.some((reqInt) =>
          interests.some((i) => i.toLowerCase().includes(reqInt.toLowerCase()))
        )
      ) {
        continue;
      }
    }

    if (searchLower) {
      const hay = [
        profile.full_name,
        profile.email,
        college,
        degree,
        department,
        domainName || "",
        specName || "",
        currentYear,
        ...skills,
        ...interests,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(searchLower)) continue;
    }

    results.push({
      profile_id: profile.id,
      student_profile_id: sp?.id || `stu-ref-${profile.id}`,
      full_name: profile.full_name,
      email: profile.email,
      avatar_url: profile.avatar_url || "",
      college_university: college,
      degree,
      department,
      domain_id: domainId || undefined,
      domain_name: domainName,
      specialization_id: specId || undefined,
      specialization_name: specName,
      current_year_semester: currentYear,
      graduation_year: gradYear,
      skills,
      academic_interests: interests,
      email_verified: profile.email_verified,
      onboarding_completed: profile.onboarding_completed,
    });
  }

  return results;
}

/**
 * Strips ALL answer keys, correct flags, tolerances, and model solutions from a question
 * before returning it to any student during an active exam or before result release.
 */
export interface SanitizedStudentOption {
  id: string;
  question_id: string;
  label: string;
  text: string;
  image_url?: string;
  display_order: number;
}

export interface SanitizedStudentQuestion {
  id: string;
  assessment_id: string;
  section_id: string;
  question_type: AssessmentQuestionType;
  prompt: string;
  context_passage?: string;
  image_url?: string;
  code_language?: string;
  starter_code?: string;
  marks: number;
  negative_marks: number;
  difficulty: string;
  topic_tag?: string;
  time_limit_seconds?: number;
  is_required: boolean;
  word_limit?: number;
  options: SanitizedStudentOption[];
  display_order: number;
}

export function sanitizeQuestionForStudent(
  q: AssessmentQuestion,
  optionOrder?: string[]
): SanitizedStudentQuestion {
  let orderedOptions = [...(q.options || [])].sort((a, b) => a.display_order - b.display_order);
  if (optionOrder && optionOrder.length > 0) {
    const byId = new Map(orderedOptions.map((o) => [o.id, o]));
    const reordered = optionOrder.map((id) => byId.get(id)).filter(Boolean) as typeof orderedOptions;
    if (reordered.length === orderedOptions.length) {
      orderedOptions = reordered;
    }
  }

  return {
    id: q.id,
    assessment_id: q.assessment_id,
    section_id: q.section_id,
    question_type: q.question_type,
    prompt: q.prompt,
    context_passage: q.context_passage,
    image_url: q.image_url,
    code_language: q.code_language,
    starter_code: q.starter_code,
    marks: q.marks,
    negative_marks: q.negative_marks,
    difficulty: q.difficulty,
    topic_tag: q.topic_tag,
    time_limit_seconds: q.time_limit_seconds,
    is_required: q.is_required,
    word_limit: q.word_limit,
    options: orderedOptions.map((opt, idx) => ({
      id: opt.id,
      question_id: opt.question_id,
      label: opt.label || String.fromCharCode(65 + idx),
      text: opt.text,
      image_url: opt.image_url,
      display_order: idx,
    })),
    display_order: q.display_order,
  };
}

/**
 * Deterministic Fisher-Yates shuffle seeded by a string key (e.g. attemptId).
 */
export function seededShuffle<T>(items: T[], seedKey: string): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const hash = crypto
      .createHash("sha256")
      .update(`${seedKey}:${i}`)
      .digest();
    const num = hash.readUInt32BE(0);
    const j = num % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Computes authoritative server deadline = min(startedAt + duration, assessment.end_at).
 */
export function computeServerDeadline(
  startedAtIso: string,
  durationMinutes: number,
  assessmentEndAtIso: string
): string {
  const startMs = new Date(startedAtIso).getTime();
  const durationDeadlineMs = startMs + Math.max(1, durationMinutes) * 60 * 1000;
  const windowEndMs = new Date(assessmentEndAtIso).getTime();
  const effectiveDeadlineMs = Number.isNaN(windowEndMs)
    ? durationDeadlineMs
    : Math.min(durationDeadlineMs, windowEndMs);
  return new Date(effectiveDeadlineMs).toISOString();
}

export function isAttemptAnswerPresent(
  q: AssessmentQuestion,
  ans?: AssessmentAnswer
): boolean {
  if (!ans) return false;
  switch (q.question_type) {
    case "mcq_single":
    case "mcq_multi":
      return Array.isArray(ans.selected_option_ids) && ans.selected_option_ids.length > 0;
    case "true_false":
      return typeof ans.boolean_answer === "boolean";
    case "numerical":
      return typeof ans.numerical_response === "number" && !Number.isNaN(ans.numerical_response);
    case "code_editor":
      return Boolean(ans.code_response && ans.code_response.trim().length > 0);
    case "file_upload":
      return Boolean(ans.file_url && ans.file_url.trim().length > 0);
    case "video_response":
      return Boolean(ans.video_url && ans.video_url.trim().length > 0);
    default:
      return Boolean(ans.text_response && ans.text_response.trim().length > 0);
  }
}

/**
 * Auto-evaluates all objective questions and merges with any existing manual scores
 * to produce a consistent AssessmentResult.
 */
export function computeAttemptResult(
  assessment: Assessment,
  version: AssessmentVersion,
  attempt: AssessmentAttempt,
  answers: AssessmentAnswer[],
  existingResult?: AssessmentResult
): AssessmentResult {
  const now = new Date().toISOString();
  const answerByQuestionId = new Map(answers.map((a) => [a.question_id, a]));
  const sections = version.sections_snapshot || [];
  const questions = version.questions_snapshot || [];

  let totalMarks = 0;
  let autoGradedMarks = 0;
  let manualGradedMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let pendingManualCount = 0;

  const sectionTotals = new Map<string, { title: string; obtained: number; total: number }>();
  for (const sec of sections) {
    sectionTotals.set(sec.id, { title: sec.title, obtained: 0, total: 0 });
  }

  const topicTotals = new Map<string, { obtained: number; total: number }>();

  for (const q of questions) {
    const qMarks = Number(q.marks) || 0;
    const qNeg = version.negative_marking_enabled
      ? Number(q.negative_marks ?? version.default_negative_marks ?? 0)
      : 0;
    totalMarks += qMarks;

    if (!sectionTotals.has(q.section_id)) {
      sectionTotals.set(q.section_id, { title: "General Section", obtained: 0, total: 0 });
    }
    const secBucket = sectionTotals.get(q.section_id)!;
    secBucket.total += qMarks;

    const topicKey = (q.topic_tag || assessment.specialization_name || assessment.category || "General").trim();
    if (!topicTotals.has(topicKey)) {
      topicTotals.set(topicKey, { obtained: 0, total: 0 });
    }
    const topicBucket = topicTotals.get(topicKey)!;
    topicBucket.total += qMarks;

    const ans = answerByQuestionId.get(q.id);
    const hasResponse = isAttemptAnswerPresent(q, ans);

    if (AUTO_GRADABLE_TYPES.has(q.question_type)) {
      if (!hasResponse || !ans) {
        unattemptedCount += 1;
        if (ans) {
          ans.is_auto_graded = true;
          ans.auto_score = 0;
          ans.awarded_marks = 0;
        }
        continue;
      }

      let isCorrect = false;
      if (q.question_type === "mcq_single") {
        const correctIds = q.options.filter((o) => o.is_correct).map((o) => o.id);
        isCorrect =
          correctIds.length > 0 &&
          ans.selected_option_ids?.length === 1 &&
          correctIds.includes(ans.selected_option_ids[0]);
      } else if (q.question_type === "mcq_multi") {
        const correctIds = new Set(q.options.filter((o) => o.is_correct).map((o) => o.id));
        const selected = new Set(ans.selected_option_ids || []);
        isCorrect =
          correctIds.size > 0 &&
          correctIds.size === selected.size &&
          Array.from(correctIds).every((id) => selected.has(id));
      } else if (q.question_type === "true_false") {
        isCorrect =
          typeof q.correct_boolean === "boolean" &&
          ans.boolean_answer === q.correct_boolean;
      } else if (q.question_type === "numerical") {
        if (typeof q.numerical_answer === "number" && typeof ans.numerical_response === "number") {
          const tol = typeof q.numerical_tolerance === "number" ? Math.abs(q.numerical_tolerance) : 0.0001;
          isCorrect = Math.abs(ans.numerical_response - q.numerical_answer) <= tol;
        }
      }

      const score = isCorrect ? qMarks : -Math.abs(qNeg);
      if (isCorrect) {
        correctCount += 1;
      } else {
        incorrectCount += 1;
      }
      ans.is_auto_graded = true;
      ans.auto_score = Math.round(score * 100) / 100;
      ans.awarded_marks = ans.auto_score;

      autoGradedMarks += ans.awarded_marks;
      secBucket.obtained += ans.awarded_marks;
      topicBucket.obtained += Math.max(0, ans.awarded_marks);
    } else {
      // Manual evaluation type
      if (!hasResponse) {
        unattemptedCount += 1;
        if (ans && typeof ans.manual_score === "number") {
          ans.awarded_marks = ans.manual_score;
          manualGradedMarks += ans.manual_score;
          secBucket.obtained += ans.manual_score;
          topicBucket.obtained += Math.max(0, ans.manual_score);
        }
      } else if (ans && typeof ans.manual_score === "number") {
        const clamped = Math.max(0, Math.min(qMarks, Number(ans.manual_score)));
        ans.awarded_marks = Math.round(clamped * 100) / 100;
        manualGradedMarks += ans.awarded_marks;
        if (ans.awarded_marks >= qMarks * 0.5) {
          correctCount += 1;
        } else {
          incorrectCount += 1;
        }
        secBucket.obtained += ans.awarded_marks;
        topicBucket.obtained += ans.awarded_marks;
      } else {
        pendingManualCount += 1;
      }
    }
  }

  const obtainedMarks = Math.round((autoGradedMarks + manualGradedMarks) * 100) / 100;
  const effectiveTotal = Math.round(totalMarks * 100) / 100;
  const percentage =
    effectiveTotal > 0
      ? Math.max(0, Math.round((obtainedMarks / effectiveTotal) * 10000) / 100)
      : 0;
  const passed = obtainedMarks >= (version.passing_marks ?? assessment.passing_marks ?? 0);

  let evaluationStatus: AssessmentResult["evaluation_status"] = "auto_completed";
  if (pendingManualCount > 0) {
    evaluationStatus = existingResult?.evaluation_status === "draft_review" ? "draft_review" : "pending_manual";
  } else if (existingResult?.evaluation_status === "finalized") {
    evaluationStatus = "finalized";
  }

  const shouldRelease =
    Boolean(assessment.results_released) ||
    (assessment.result_release_mode === "immediate" && pendingManualCount === 0) ||
    (assessment.result_release_mode === "after_window_close" &&
      pendingManualCount === 0 &&
      Date.now() >= new Date(assessment.end_at).getTime());

  const section_scores = Array.from(sectionTotals.entries()).map(([section_id, b]) => ({
    section_id,
    section_title: b.title,
    obtained_marks: Math.round(b.obtained * 100) / 100,
    total_marks: Math.round(b.total * 100) / 100,
    percentage: b.total > 0 ? Math.max(0, Math.round((b.obtained / b.total) * 10000) / 100) : 0,
  }));

  const topic_breakdown = Array.from(topicTotals.entries()).map(([topic, b]) => ({
    topic,
    obtained_marks: Math.round(b.obtained * 100) / 100,
    total_marks: Math.round(b.total * 100) / 100,
    accuracy: b.total > 0 ? Math.max(0, Math.round((b.obtained / b.total) * 10000) / 100) : 0,
  }));

  return {
    id: existingResult?.id || `res-${crypto.randomUUID().slice(0, 10)}`,
    attempt_id: attempt.id,
    assessment_id: assessment.id,
    version_id: version.id,
    student_user_id: attempt.student_user_id,
    student_profile_id: attempt.student_profile_id,
    total_marks: effectiveTotal,
    auto_graded_marks: Math.round(autoGradedMarks * 100) / 100,
    manual_graded_marks: Math.round(manualGradedMarks * 100) / 100,
    obtained_marks: obtainedMarks,
    percentage,
    passed,
    correct_count: correctCount,
    incorrect_count: incorrectCount,
    unattempted_count: unattemptedCount,
    pending_manual_count: pendingManualCount,
    evaluation_status: evaluationStatus,
    section_scores,
    topic_breakdown,
    overall_feedback: existingResult?.overall_feedback,
    evaluated_by: existingResult?.evaluated_by,
    evaluated_at: existingResult?.evaluated_at,
    is_released: existingResult?.is_released || shouldRelease,
    released_at: existingResult?.released_at || (shouldRelease ? now : undefined),
    added_to_passport: existingResult?.added_to_passport || false,
    passport_added_at: existingResult?.passport_added_at,
    created_at: existingResult?.created_at || now,
    updated_at: now,
  };
}

export function recordAssessmentEvent(
  db: DatabaseStore,
  params: {
    assessment_id: string;
    attempt_id?: string;
    actor_profile_id: string;
    actor_name: string;
    actor_role: Profile["role"];
    event_type: AssessmentEvent["event_type"];
    details: string;
    metadata?: Record<string, unknown>;
    alsoLogGlobalActivity?: boolean;
  }
): AssessmentEvent {
  db.assessment_events = db.assessment_events || [];
  const evt: AssessmentEvent = {
    id: `aevt-${crypto.randomUUID().slice(0, 10)}`,
    assessment_id: params.assessment_id,
    attempt_id: params.attempt_id,
    actor_profile_id: params.actor_profile_id,
    actor_role: params.actor_role,
    event_type: params.event_type,
    details: params.details,
    metadata: params.metadata,
    created_at: new Date().toISOString(),
  };
  db.assessment_events.unshift(evt);

  if (params.alsoLogGlobalActivity) {
    logActivity(
      db,
      params.actor_profile_id,
      params.actor_name,
      params.actor_role,
      `Assessment: ${params.event_type}`,
      "assessments",
      params.assessment_id,
      params.details
    );
  }
  return evt;
}

export function notifyOnce(
  db: DatabaseStore,
  params: {
    recipient_profile_id: string;
    title: string;
    message: string;
    type?: "info" | "success" | "warning" | "error";
    link_url?: string;
  }
): boolean {
  db.notifications = db.notifications || [];
  const existing = db.notifications.find(
    (n) =>
      n.recipient_profile_id === params.recipient_profile_id &&
      n.title === params.title &&
      n.link_url === params.link_url
  );
  if (existing) return false;
  createNotification(db, params);
  return true;
}

/**
 * Resolves the authoritative snapshot version for an assessment (or returns draft sections/questions).
 */
export function getAssessmentSectionsAndQuestions(
  db: DatabaseStore,
  assessment: Assessment
): { sections: AssessmentSection[]; questions: AssessmentQuestion[] } {
  const sections = (db.assessment_sections || [])
    .filter((s) => s.assessment_id === assessment.id)
    .sort((a, b) => a.display_order - b.display_order);

  const questions = (db.assessment_questions || [])
    .filter((q) => q.assessment_id === assessment.id)
    .sort((a, b) => a.display_order - b.display_order);

  return { sections, questions };
}

export function getPublishedVersion(
  db: DatabaseStore,
  assessment: Assessment,
  versionId?: string
): AssessmentVersion | undefined {
  const targetId = versionId || assessment.published_version_id;
  if (!targetId) return undefined;
  return (db.assessment_versions || []).find((v) => v.id === targetId);
}
