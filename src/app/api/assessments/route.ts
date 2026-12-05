import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  ALL_QUESTION_TYPES,
  getEffectiveAssessmentStatus,
  getPublishedVersion,
  recordAssessmentEvent,
  resolveCreatorAuthority,
} from "@/lib/assessments";
import {
  Assessment,
  AssessmentOption,
  AssessmentQuestion,
  AssessmentSection,
} from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const db = readDb();
    const session = await getSessionContext(db);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");
    const scope = (searchParams.get("scope") as "personal" | "institution" | null) || undefined;
    const statusFilter = searchParams.get("status") || "all";
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const assessments = db.assessments || [];
    const assignments = db.assessment_assignments || [];
    const attempts = db.assessment_attempts || [];
    const results = db.assessment_results || [];
    const questions = db.assessment_questions || [];

    // Student View: ONLY assigned assessments, ZERO answer keys
    if (session.user.role === "student" || mode === "student") {
      if (session.user.role !== "student") {
        return NextResponse.json({ error: "Student view requires a student account." }, { status: 403 });
      }

      const myAssignments = assignments.filter((a) => a.student_user_id === session.user.id);
      const assignedIds = new Set(myAssignments.map((a) => a.assessment_id));
      const nowMs = Date.now();

      const items = assessments
        .filter((a) => assignedIds.has(a.id) && a.status !== "draft" && a.status !== "archived")
        .map((a) => {
          const effectiveStatus = getEffectiveAssessmentStatus(a, nowMs);
          const myAttempts = attempts
            .filter((att) => att.assessment_id === a.id && att.student_user_id === session.user.id)
            .sort((x, y) => y.attempt_number - x.attempt_number);
          const latestAttempt = myAttempts[0] || null;
          const activeAttempt = myAttempts.find((att) => att.status === "in_progress") || null;

          const latestResultRaw = latestAttempt
            ? results.find((r) => r.attempt_id === latestAttempt.id)
            : undefined;

          // Only expose result scores if released!
          const latestResult =
            latestResultRaw &&
            (latestResultRaw.is_released ||
              a.results_released ||
              (a.result_release_mode === "after_window_close" &&
                nowMs >= new Date(a.end_at).getTime() &&
                latestResultRaw.pending_manual_count === 0))
              ? latestResultRaw
              : latestResultRaw
              ? {
                  id: latestResultRaw.id,
                  attempt_id: latestResultRaw.attempt_id,
                  evaluation_status: latestResultRaw.evaluation_status,
                  is_released: false,
                  pending_manual_count: latestResultRaw.pending_manual_count,
                }
              : null;

          const version = getPublishedVersion(db, a);
          const questionCount = version
            ? version.questions_snapshot.length
            : questions.filter((q) => q.assessment_id === a.id).length;

          const attemptsUsed = myAttempts.length;
          const remainingAttempts = Math.max(0, a.max_attempts - attemptsUsed);

          // Classify into student dashboard tabs: ongoing, available, upcoming, completed
          let studentCategory: "ongoing" | "available" | "upcoming" | "completed" = "available";
          if (activeAttempt && effectiveStatus === "active") {
            studentCategory = "ongoing";
          } else if (effectiveStatus === "suspended") {
            studentCategory = "completed";
          } else if (effectiveStatus === "scheduled") {
            studentCategory = "upcoming";
          } else if (
            effectiveStatus === "completed" ||
            (attemptsUsed >= a.max_attempts && !activeAttempt)
          ) {
            studentCategory = "completed";
          } else {
            studentCategory = "available";
          }

          return {
            id: a.id,
            title: a.title,
            description: a.description,
            instructions: a.instructions,
            creator_type: a.creator_type,
            creator_name: a.creator_name,
            creator_affiliation: a.creator_affiliation,
            category: a.category,
            assessment_type: a.assessment_type,
            domain_name: a.domain_name,
            specialization_name: a.specialization_name,
            difficulty: a.difficulty,
            duration_minutes: a.duration_minutes,
            total_marks: version?.total_marks ?? a.total_marks,
            passing_marks: version?.passing_marks ?? a.passing_marks,
            negative_marking_enabled: a.negative_marking_enabled,
            max_attempts: a.max_attempts,
            security_mode: a.security_mode,
            allow_passport_badge: a.allow_passport_badge,
            result_release_mode: a.result_release_mode,
            results_released: a.results_released,
            start_at: a.start_at,
            end_at: a.end_at,
            status: effectiveStatus,
            question_count: questionCount,
            attempts_used: attemptsUsed,
            remaining_attempts: remainingAttempts,
            active_attempt_id: activeAttempt?.id || null,
            active_attempt_deadline: activeAttempt?.server_deadline_at || null,
            latest_attempt: latestAttempt
              ? {
                  id: latestAttempt.id,
                  attempt_number: latestAttempt.attempt_number,
                  status: latestAttempt.status,
                  started_at: latestAttempt.started_at,
                  submitted_at: latestAttempt.submitted_at,
                }
              : null,
            latest_result: latestResult,
            student_category: studentCategory,
          };
        })
        .filter((item) => {
          if (search) {
            const hay = `${item.title} ${item.creator_name} ${item.category} ${item.domain_name || ""}`.toLowerCase();
            if (!hay.includes(search)) return false;
          }
          return true;
        })
        .sort((a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime());

      return NextResponse.json({
        success: true,
        assessments: items,
        counts: {
          available: items.filter((i) => i.student_category === "available").length,
          upcoming: items.filter((i) => i.student_category === "upcoming").length,
          ongoing: items.filter((i) => i.student_category === "ongoing").length,
          completed: items.filter((i) => i.student_category === "completed").length,
        },
      });
    }

    // Creator / Institution Studio View
    const authority = resolveCreatorAuthority(session, db, scope);
    if (!authority.canViewStudio) {
      return NextResponse.json(
        { error: authority.denialReason || "Forbidden" },
        { status: 403 }
      );
    }

    const nowMs = Date.now();
    let visible = assessments;

    if (session.user.role === "admin" && mode === "admin") {
      visible = assessments;
    } else if (authority.creatorType === "institution" && authority.institutionId) {
      // Strict institutional isolation: ONLY this institution's assessments
      visible = assessments.filter(
        (a) => a.creator_type === "institution" && a.institution_id === authority.institutionId
      );
    } else {
      // Personal creator view (faculty or scholar) + assessments where user is explicitly an evaluator
      visible = assessments.filter(
        (a) =>
          (a.creator_profile_id === session.user.id && a.creator_type !== "institution") ||
          a.evaluator_profile_ids?.includes(session.user.id)
      );
    }

    const enriched = visible
      .map((a) => {
        const effectiveStatus = getEffectiveAssessmentStatus(a, nowMs);
        const assignedCount = assignments.filter((asgn) => asgn.assessment_id === a.id).length;
        const aAttempts = attempts.filter((att) => att.assessment_id === a.id);
        const submittedCount = aAttempts.filter(
          (att) => att.status !== "in_progress"
        ).length;
        const aResults = results.filter((r) => r.assessment_id === a.id);
        const pendingManualCount = aResults.filter((r) => r.pending_manual_count > 0).length;
        const avgPercentage =
          aResults.length > 0
            ? Math.round(
                (aResults.reduce((sum, r) => sum + r.percentage, 0) / aResults.length) * 100
              ) / 100
            : 0;
        const version = getPublishedVersion(db, a);
        const questionCount = version
          ? version.questions_snapshot.length
          : questions.filter((q) => q.assessment_id === a.id).length;

        return {
          ...a,
          effective_status: effectiveStatus,
          stats: {
            question_count: questionCount,
            assigned_count: assignedCount,
            attempt_count: aAttempts.length,
            submitted_count: submittedCount,
            pending_manual_count: pendingManualCount,
            avg_percentage: avgPercentage,
          },
        };
      })
      .filter((a) => {
        if (statusFilter && statusFilter !== "all" && a.effective_status !== statusFilter) {
          return false;
        }
        if (search) {
          const hay = `${a.title} ${a.category} ${a.domain_name || ""} ${a.assessment_type}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

    // Fetch institution members if institution studio (for evaluator assignment)
    const institutionMembers =
      authority.creatorType === "institution" && authority.institutionId
        ? (db.institution_members || [])
            .filter((m) => m.institution_id === authority.institutionId && m.is_active)
            .map((m) => {
              const prof = db.profiles.find((p) => p.id === m.profile_id);
              return {
                profile_id: m.profile_id,
                full_name: prof?.full_name || "Member",
                email: prof?.email || "",
                role: m.role,
                department: m.department,
                title: m.title,
              };
            })
        : [];

    return NextResponse.json({
      success: true,
      authority,
      assessments: enriched,
      institution_members: institutionMembers,
    });
  } catch (error) {
    console.error("Assessments GET error:", error);
    return NextResponse.json({ error: "Failed to load assessments." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const scope = body.scope === "institution" ? "institution" : "personal";
      const authority = resolveCreatorAuthority(session, db, scope);

      if (!authority.canCreate || !authority.creatorType) {
        return NextResponse.json(
          { error: authority.denialReason || "Forbidden: You are not authorized to create assessments." },
          { status: 403 }
        );
      }

      const title = String(body.title || "").trim();
      if (title.length < 3) {
        return NextResponse.json(
          { error: "Assessment title must be at least 3 characters." },
          { status: 400 }
        );
      }

      const durationMinutes = Number(body.duration_minutes || 30);
      if (Number.isNaN(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
        return NextResponse.json(
          { error: "Duration must be between 1 and 600 minutes." },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      const startAt = body.start_at || now;
      const endAt =
        body.end_at || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
        return NextResponse.json(
          { error: "Assessment end date/time must be after start date/time." },
          { status: 400 }
        );
      }

      const domainObj = body.domain_id
        ? db.academic_domains.find((d) => d.id === body.domain_id)
        : undefined;
      const specObj = body.specialization_id
        ? db.specializations.find((s) => s.id === body.specialization_id)
        : undefined;

      const assessmentId = `asmt-${crypto.randomUUID().slice(0, 10)}`;

      // Build sections
      const rawSections: Array<Partial<AssessmentSection>> =
        Array.isArray(body.sections) && body.sections.length > 0
          ? body.sections
          : [{ title: "Section 1: Core Assessment", instructions: "" }];

      const sectionIdMap = new Map<string, string>();
      const newSections: AssessmentSection[] = rawSections.map((s, idx) => {
        const realId = s.id && String(s.id).startsWith("sec-") ? String(s.id) : `sec-${crypto.randomUUID().slice(0, 8)}`;
        if (s.id) sectionIdMap.set(String(s.id), realId);
        return {
          id: realId,
          assessment_id: assessmentId,
          title: String(s.title || `Section ${idx + 1}`).trim(),
          instructions: String(s.instructions || "").trim(),
          time_limit_minutes: s.time_limit_minutes ? Number(s.time_limit_minutes) : undefined,
          display_order: idx,
          created_at: now,
        };
      });

      const defaultSectionId = newSections[0].id;

      // Build questions + options
      const rawQuestions: Array<Record<string, unknown>> = Array.isArray(body.questions)
        ? body.questions
        : [];
      const newQuestions: AssessmentQuestion[] = [];
      const newOptions: AssessmentOption[] = [];

      let computedTotalMarks = 0;

      for (let i = 0; i < rawQuestions.length; i++) {
        const rq = rawQuestions[i];
        const qType = String(rq.question_type || "mcq_single") as AssessmentQuestion["question_type"];
        if (!ALL_QUESTION_TYPES.includes(qType)) {
          return NextResponse.json(
            { error: `Invalid question type at index ${i}: ${qType}` },
            { status: 400 }
          );
        }
        const qId = `q-${crypto.randomUUID().slice(0, 10)}`;
        const mappedSecId: string =
          (typeof rq.section_id === "string" && sectionIdMap.get(rq.section_id)) ||
          (typeof rq.section_id === "string" && newSections.some((s) => s.id === rq.section_id)
            ? rq.section_id
            : defaultSectionId);

        const qMarks = Math.max(0.5, Number(rq.marks ?? 1));
        const qNeg = Math.max(0, Number(rq.negative_marks ?? 0));
        computedTotalMarks += qMarks;

        const rawOpts = Array.isArray(rq.options) ? (rq.options as Array<Record<string, unknown>>) : [];
        const qOpts: AssessmentOption[] = rawOpts.map((opt, oIdx) => {
          const optObj: AssessmentOption = {
            id: `opt-${crypto.randomUUID().slice(0, 8)}`,
            question_id: qId,
            label: String(opt.label || String.fromCharCode(65 + oIdx)),
            text: String(opt.text || "").trim(),
            image_url: opt.image_url ? String(opt.image_url) : undefined,
            is_correct: Boolean(opt.is_correct),
            display_order: oIdx,
          };
          newOptions.push(optObj);
          return optObj;
        });

        newQuestions.push({
          id: qId,
          assessment_id: assessmentId,
          section_id: mappedSecId,
          question_type: qType,
          prompt: String(rq.prompt || "").trim(),
          context_passage: rq.context_passage ? String(rq.context_passage) : undefined,
          image_url: rq.image_url ? String(rq.image_url) : undefined,
          code_language: rq.code_language ? String(rq.code_language) : undefined,
          starter_code: rq.starter_code ? String(rq.starter_code) : undefined,
          marks: qMarks,
          negative_marks: qNeg,
          difficulty: (rq.difficulty as AssessmentQuestion["difficulty"]) || "Intermediate",
          topic_tag: rq.topic_tag ? String(rq.topic_tag).trim() : undefined,
          time_limit_seconds: rq.time_limit_seconds ? Number(rq.time_limit_seconds) : undefined,
          is_required: Boolean(rq.is_required),
          word_limit: rq.word_limit ? Number(rq.word_limit) : undefined,
          numerical_answer:
            rq.numerical_answer !== undefined && rq.numerical_answer !== "" && rq.numerical_answer !== null
              ? Number(rq.numerical_answer)
              : undefined,
          numerical_tolerance:
            rq.numerical_tolerance !== undefined && rq.numerical_tolerance !== "" && rq.numerical_tolerance !== null
              ? Number(rq.numerical_tolerance)
              : undefined,
          correct_boolean:
            typeof rq.correct_boolean === "boolean" ? rq.correct_boolean : undefined,
          model_answer_guideline: rq.model_answer_guideline
            ? String(rq.model_answer_guideline)
            : undefined,
          explanation: rq.explanation ? String(rq.explanation) : undefined,
          options: qOpts,
          display_order: i,
          created_at: now,
          updated_at: now,
        });
      }

      const totalMarks =
        newQuestions.length > 0
          ? Math.round(computedTotalMarks * 100) / 100
          : Number(body.total_marks || 0);
      const passingMarks = Math.min(
        totalMarks || Number(body.passing_marks || 0),
        Math.max(0, Number(body.passing_marks ?? Math.round(totalMarks * 0.4 * 100) / 100))
      );

      const assessment: Assessment = {
        id: assessmentId,
        title,
        description: String(body.description || "").trim(),
        instructions: String(body.instructions || "").trim(),
        creator_type: authority.creatorType,
        creator_profile_id: session.user.id,
        creator_name:
          authority.creatorType === "institution" && authority.institutionName
            ? authority.institutionName
            : session.user.full_name,
        creator_affiliation: authority.affiliation,
        institution_id:
          authority.creatorType === "institution" ? authority.institutionId : undefined,
        department: body.department ? String(body.department).trim() : undefined,
        category: String(body.category || "Academic Assessment").trim(),
        assessment_type: body.assessment_type || "Subject Test",
        domain_id: domainObj?.id || body.domain_id || undefined,
        domain_name: domainObj?.name || body.domain_name || undefined,
        specialization_id: specObj?.id || body.specialization_id || undefined,
        specialization_name: specObj?.name || body.specialization_name || undefined,
        difficulty: body.difficulty || "Intermediate",
        duration_minutes: durationMinutes,
        total_marks: totalMarks,
        passing_marks: passingMarks,
        negative_marking_enabled: Boolean(body.negative_marking_enabled),
        default_negative_marks: Math.max(0, Number(body.default_negative_marks || 0)),
        max_attempts: Math.max(1, Math.min(20, Number(body.max_attempts || 1))),
        shuffle_questions: Boolean(body.shuffle_questions),
        shuffle_options: Boolean(body.shuffle_options),
        allow_navigation: body.allow_navigation !== false,
        auto_submit_on_timeout: body.auto_submit_on_timeout !== false,
        result_release_mode: body.result_release_mode || "manual_release",
        results_released: false,
        security_mode: body.security_mode || "standard",
        allow_passport_badge: body.allow_passport_badge !== false,
        linked_internship_id: body.linked_internship_id || undefined,
        audience_mode: body.audience_mode || "specific_candidates",
        selected_student_profile_ids: Array.isArray(body.selected_student_profile_ids)
          ? Array.from(new Set(body.selected_student_profile_ids.map(String)))
          : [],
        eligibility_criteria: body.eligibility_criteria || undefined,
        evaluator_profile_ids: Array.isArray(body.evaluator_profile_ids)
          ? Array.from(new Set(body.evaluator_profile_ids.map(String)))
          : [],
        start_at: startAt,
        end_at: endAt,
        status: "draft",
        version_count: 0,
        created_at: now,
        updated_at: now,
      };

      db.assessments = db.assessments || [];
      db.assessment_sections = db.assessment_sections || [];
      db.assessment_questions = db.assessment_questions || [];
      db.assessment_options = db.assessment_options || [];

      db.assessments.unshift(assessment);
      db.assessment_sections.push(...newSections);
      db.assessment_questions.push(...newQuestions);
      db.assessment_options.push(...newOptions);

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "created",
        details: `Created draft assessment "${assessment.title}" (${newQuestions.length} questions, ${totalMarks} marks).`,
        alsoLogGlobalActivity: true,
      });

      writeDb(db);

      return NextResponse.json(
        {
          success: true,
          assessment,
          sections: newSections,
          questions: newQuestions,
        },
        { status: 201 }
      );
    });
  } catch (error) {
    console.error("Assessments POST error:", error);
    return NextResponse.json({ error: "Failed to create assessment." }, { status: 500 });
  }
}
