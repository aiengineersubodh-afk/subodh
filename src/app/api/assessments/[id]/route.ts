import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  ALL_QUESTION_TYPES,
  getAssessmentSectionsAndQuestions,
  getEffectiveAssessmentStatus,
  getPublishedVersion,
  recordAssessmentEvent,
  resolveAssessmentAccess,
} from "@/lib/assessments";
import { AssessmentOption, AssessmentQuestion, AssessmentSection } from "@/types/database";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = readDb();
    const session = await getSessionContext(db);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const assessment = (db.assessments || []).find((a) => a.id === id);
    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
    }

    const effectiveStatus = getEffectiveAssessmentStatus(assessment);

    // Student View: strictly assigned students ONLY, ZERO answer keys unless released after submission
    if (session.user.role === "student") {
      const assigned = (db.assessment_assignments || []).find(
        (asgn) => asgn.assessment_id === id && asgn.student_user_id === session.user.id
      );
      if (!assigned) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to this assessment." },
          { status: 403 }
        );
      }

      const myAttempts = (db.assessment_attempts || [])
        .filter((att) => att.assessment_id === id && att.student_user_id === session.user.id)
        .sort((a, b) => b.attempt_number - a.attempt_number);

      const version = getPublishedVersion(db, assessment);
      const nowMs = Date.now();

      const attemptSummaries = myAttempts.map((att) => {
        const res = (db.assessment_results || []).find((r) => r.attempt_id === att.id);
        const isReleased =
          res &&
          (res.is_released ||
            assessment.results_released ||
            (assessment.result_release_mode === "after_window_close" &&
              nowMs >= new Date(assessment.end_at).getTime() &&
              res.pending_manual_count === 0));

        // Build question review ONLY if attempt is submitted AND result is released
        let questionReview = undefined;
        if (isReleased && res && att.status !== "in_progress") {
          const attVersion = getPublishedVersion(db, assessment, att.version_id) || version;
          const attAnswers = (db.assessment_answers || []).filter(
            (a) => a.attempt_id === att.id && a.student_user_id === session.user.id
          );
          const ansMap = new Map(attAnswers.map((a) => [a.question_id, a]));
          questionReview = (attVersion?.questions_snapshot || []).map((q) => {
            const ans = ansMap.get(q.id);
            return {
              question_id: q.id,
              prompt: q.prompt,
              question_type: q.question_type,
              marks: q.marks,
              awarded_marks: ans?.awarded_marks ?? 0,
              evaluator_feedback: ans?.evaluator_feedback || "",
              explanation: q.explanation || "",
              selected_option_ids: ans?.selected_option_ids || [],
              text_response: ans?.text_response || "",
              numerical_response: ans?.numerical_response,
              boolean_answer: ans?.boolean_answer,
              code_response: ans?.code_response || "",
              options: q.options.map((o) => ({
                id: o.id,
                label: o.label,
                text: o.text,
                is_correct: o.is_correct,
              })),
              correct_boolean: q.correct_boolean,
              numerical_answer: q.numerical_answer,
            };
          });
        }

        return {
          id: att.id,
          attempt_number: att.attempt_number,
          status: att.status,
          started_at: att.started_at,
          server_deadline_at: att.server_deadline_at,
          submitted_at: att.submitted_at,
          result: isReleased
            ? res
            : res
            ? {
                id: res.id,
                evaluation_status: res.evaluation_status,
                is_released: false,
                pending_manual_count: res.pending_manual_count,
              }
            : null,
          question_review: questionReview,
        };
      });

      return NextResponse.json({
        success: true,
        assessment: {
          id: assessment.id,
          title: assessment.title,
          description: assessment.description,
          instructions: assessment.instructions,
          creator_type: assessment.creator_type,
          creator_name: assessment.creator_name,
          creator_affiliation: assessment.creator_affiliation,
          category: assessment.category,
          assessment_type: assessment.assessment_type,
          domain_name: assessment.domain_name,
          specialization_name: assessment.specialization_name,
          difficulty: assessment.difficulty,
          duration_minutes: assessment.duration_minutes,
          total_marks: version?.total_marks ?? assessment.total_marks,
          passing_marks: version?.passing_marks ?? assessment.passing_marks,
          negative_marking_enabled: assessment.negative_marking_enabled,
          default_negative_marks: assessment.default_negative_marks,
          max_attempts: assessment.max_attempts,
          security_mode: assessment.security_mode,
          allow_navigation: assessment.allow_navigation,
          allow_passport_badge: assessment.allow_passport_badge,
          result_release_mode: assessment.result_release_mode,
          results_released: assessment.results_released,
          start_at: assessment.start_at,
          end_at: assessment.end_at,
          status: effectiveStatus,
          question_count: version?.questions_snapshot.length || 0,
          section_count: version?.sections_snapshot.length || 0,
        },
        attempts: attemptSummaries,
      });
    }

    // Creator / Institution / Evaluator / Admin View
    const access = resolveAssessmentAccess(session, db, assessment);
    if (!access.canView) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: You cannot view this assessment." },
        { status: 403 }
      );
    }

    const { sections, questions } = getAssessmentSectionsAndQuestions(db, assessment);
    const assignments = (db.assessment_assignments || []).filter((a) => a.assessment_id === id);
    const versions = (db.assessment_versions || [])
      .filter((v) => v.assessment_id === id)
      .sort((a, b) => b.version_number - a.version_number);

    return NextResponse.json({
      success: true,
      access,
      assessment: {
        ...assessment,
        effective_status: effectiveStatus,
      },
      sections,
      questions,
      assignments,
      versions: versions.map((v) => ({
        id: v.id,
        version_number: v.version_number,
        total_marks: v.total_marks,
        question_count: v.questions_snapshot.length,
        published_at: v.published_at,
      })),
    });
  } catch (error) {
    console.error("Assessment [id] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch assessment." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      const access = resolveAssessmentAccess(session, db, assessment);
      if (!access.canEdit) {
        return NextResponse.json(
          { error: access.reason || "Forbidden: You cannot edit this assessment." },
          { status: 403 }
        );
      }

      const isPublished = Boolean(assessment.published_version_id) || assessment.status !== "draft";
      const hasStructuralEdits =
        body.questions !== undefined ||
        body.sections !== undefined ||
        body.duration_minutes !== undefined ||
        body.passing_marks !== undefined ||
        body.negative_marking_enabled !== undefined;

      // Immutability guarantee: published versions can NEVER be silently mutated!
      if (isPublished && hasStructuralEdits) {
        return NextResponse.json(
          {
            error:
              "Published assessments are immutable to protect active and historical student attempts. Create a new draft assessment or clone this test to modify questions or marking rules.",
            code: "PUBLISHED_IMMUTABLE",
          },
          { status: 409 }
        );
      }

      const now = new Date().toISOString();

      // Safe metadata fields editable even after publish (non-breaking)
      if (body.end_at !== undefined) {
        if (new Date(body.end_at).getTime() <= new Date(body.start_at || assessment.start_at).getTime()) {
          return NextResponse.json({ error: "End time must be after start time." }, { status: 400 });
        }
        assessment.end_at = String(body.end_at);
      }
      if (Array.isArray(body.evaluator_profile_ids)) {
        assessment.evaluator_profile_ids = Array.from(new Set(body.evaluator_profile_ids.map(String)));
      }
      if (body.allow_passport_badge !== undefined) {
        assessment.allow_passport_badge = Boolean(body.allow_passport_badge);
      }

      // Full editing allowed ONLY while in draft
      if (!isPublished) {
        if (body.title !== undefined) assessment.title = String(body.title).trim();
        if (body.description !== undefined) assessment.description = String(body.description).trim();
        if (body.instructions !== undefined) assessment.instructions = String(body.instructions).trim();
        if (body.category !== undefined) assessment.category = String(body.category).trim();
        if (body.assessment_type !== undefined) assessment.assessment_type = body.assessment_type;
        if (body.difficulty !== undefined) assessment.difficulty = body.difficulty;
        if (body.department !== undefined) assessment.department = String(body.department).trim();
        if (body.domain_id !== undefined) {
          assessment.domain_id = body.domain_id || undefined;
          const d = db.academic_domains.find((x) => x.id === body.domain_id);
          assessment.domain_name = d?.name;
        }
        if (body.specialization_id !== undefined) {
          assessment.specialization_id = body.specialization_id || undefined;
          const sp = db.specializations.find((x) => x.id === body.specialization_id);
          assessment.specialization_name = sp?.name;
        }
        if (body.duration_minutes !== undefined) {
          assessment.duration_minutes = Math.max(1, Number(body.duration_minutes));
        }
        if (body.passing_marks !== undefined) {
          assessment.passing_marks = Math.max(0, Number(body.passing_marks));
        }
        if (body.negative_marking_enabled !== undefined) {
          assessment.negative_marking_enabled = Boolean(body.negative_marking_enabled);
        }
        if (body.default_negative_marks !== undefined) {
          assessment.default_negative_marks = Math.max(0, Number(body.default_negative_marks));
        }
        if (body.max_attempts !== undefined) {
          assessment.max_attempts = Math.max(1, Math.min(20, Number(body.max_attempts)));
        }
        if (body.shuffle_questions !== undefined) {
          assessment.shuffle_questions = Boolean(body.shuffle_questions);
        }
        if (body.shuffle_options !== undefined) {
          assessment.shuffle_options = Boolean(body.shuffle_options);
        }
        if (body.allow_navigation !== undefined) {
          assessment.allow_navigation = Boolean(body.allow_navigation);
        }
        if (body.auto_submit_on_timeout !== undefined) {
          assessment.auto_submit_on_timeout = Boolean(body.auto_submit_on_timeout);
        }
        if (body.result_release_mode !== undefined) {
          assessment.result_release_mode = body.result_release_mode;
        }
        if (body.security_mode !== undefined) {
          assessment.security_mode = body.security_mode;
        }
        if (body.audience_mode !== undefined) {
          assessment.audience_mode = body.audience_mode;
        }
        if (Array.isArray(body.selected_student_profile_ids)) {
          assessment.selected_student_profile_ids = Array.from(
            new Set(body.selected_student_profile_ids.map(String))
          );
        }
        if (body.eligibility_criteria !== undefined) {
          assessment.eligibility_criteria = body.eligibility_criteria;
        }
        if (body.start_at !== undefined) {
          assessment.start_at = String(body.start_at);
        }

        // Replace draft sections if provided
        const sectionIdMap = new Map<string, string>();
        if (Array.isArray(body.sections) && body.sections.length > 0) {
          db.assessment_sections = (db.assessment_sections || []).filter(
            (s) => s.assessment_id !== id
          );
          const rebuiltSections: AssessmentSection[] = body.sections.map(
            (s: Partial<AssessmentSection>, idx: number) => {
              const realId =
                s.id && String(s.id).startsWith("sec-")
                  ? String(s.id)
                  : `sec-${crypto.randomUUID().slice(0, 8)}`;
              if (s.id) sectionIdMap.set(String(s.id), realId);
              return {
                id: realId,
                assessment_id: id,
                title: String(s.title || `Section ${idx + 1}`).trim(),
                instructions: String(s.instructions || "").trim(),
                time_limit_minutes: s.time_limit_minutes ? Number(s.time_limit_minutes) : undefined,
                display_order: idx,
                created_at: s.created_at || now,
              };
            }
          );
          db.assessment_sections.push(...rebuiltSections);
        }

        // Replace draft questions if provided
        if (Array.isArray(body.questions)) {
          const existingSections = (db.assessment_sections || []).filter(
            (s) => s.assessment_id === id
          );
          const fallbackSectionId =
            existingSections[0]?.id || `sec-${crypto.randomUUID().slice(0, 8)}`;
          if (existingSections.length === 0) {
            db.assessment_sections = db.assessment_sections || [];
            db.assessment_sections.push({
              id: fallbackSectionId,
              assessment_id: id,
              title: "Section 1",
              instructions: "",
              display_order: 0,
              created_at: now,
            });
          }

          const oldQIds = new Set(
            (db.assessment_questions || [])
              .filter((q) => q.assessment_id === id)
              .map((q) => q.id)
          );
          db.assessment_questions = (db.assessment_questions || []).filter(
            (q) => q.assessment_id !== id
          );
          db.assessment_options = (db.assessment_options || []).filter(
            (o) => !oldQIds.has(o.question_id)
          );

          let totalMarks = 0;
          const rebuiltQuestions: AssessmentQuestion[] = [];
          const rebuiltOptions: AssessmentOption[] = [];

          for (let i = 0; i < body.questions.length; i++) {
            const rq = body.questions[i] as Record<string, unknown>;
            const qType = String(rq.question_type || "mcq_single") as AssessmentQuestion["question_type"];
            if (!ALL_QUESTION_TYPES.includes(qType)) {
              return NextResponse.json(
                { error: `Invalid question type: ${qType}` },
                { status: 400 }
              );
            }
            const qId =
              rq.id && String(rq.id).startsWith("q-")
                ? String(rq.id)
                : `q-${crypto.randomUUID().slice(0, 10)}`;
            const secId: string =
              (typeof rq.section_id === "string" && sectionIdMap.get(rq.section_id)) ||
              (typeof rq.section_id === "string" && existingSections.some((s) => s.id === rq.section_id)
                ? rq.section_id
                : fallbackSectionId);
            const marks = Math.max(0.5, Number(rq.marks ?? 1));
            const neg = Math.max(0, Number(rq.negative_marks ?? 0));
            totalMarks += marks;

            const rawOpts = Array.isArray(rq.options)
              ? (rq.options as Array<Record<string, unknown>>)
              : [];
            const qOpts: AssessmentOption[] = rawOpts.map((o, oIdx) => {
              const opt: AssessmentOption = {
                id:
                  o.id && String(o.id).startsWith("opt-")
                    ? String(o.id)
                    : `opt-${crypto.randomUUID().slice(0, 8)}`,
                question_id: qId,
                label: String(o.label || String.fromCharCode(65 + oIdx)),
                text: String(o.text || "").trim(),
                image_url: o.image_url ? String(o.image_url) : undefined,
                is_correct: Boolean(o.is_correct),
                display_order: oIdx,
              };
              rebuiltOptions.push(opt);
              return opt;
            });

            rebuiltQuestions.push({
              id: qId,
              assessment_id: id,
              section_id: secId,
              question_type: qType,
              prompt: String(rq.prompt || "").trim(),
              context_passage: rq.context_passage ? String(rq.context_passage) : undefined,
              image_url: rq.image_url ? String(rq.image_url) : undefined,
              code_language: rq.code_language ? String(rq.code_language) : undefined,
              starter_code: rq.starter_code ? String(rq.starter_code) : undefined,
              marks,
              negative_marks: neg,
              difficulty: (rq.difficulty as AssessmentQuestion["difficulty"]) || "Intermediate",
              topic_tag: rq.topic_tag ? String(rq.topic_tag).trim() : undefined,
              time_limit_seconds: rq.time_limit_seconds ? Number(rq.time_limit_seconds) : undefined,
              is_required: Boolean(rq.is_required),
              word_limit: rq.word_limit ? Number(rq.word_limit) : undefined,
              numerical_answer:
                rq.numerical_answer !== undefined &&
                rq.numerical_answer !== "" &&
                rq.numerical_answer !== null
                  ? Number(rq.numerical_answer)
                  : undefined,
              numerical_tolerance:
                rq.numerical_tolerance !== undefined &&
                rq.numerical_tolerance !== "" &&
                rq.numerical_tolerance !== null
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

          db.assessment_questions.push(...rebuiltQuestions);
          db.assessment_options.push(...rebuiltOptions);
          assessment.total_marks = Math.round(totalMarks * 100) / 100;
        }
      }

      assessment.updated_at = now;

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "updated",
        details: `Updated assessment "${assessment.title}".`,
      });

      writeDb(db);

      const { sections, questions } = getAssessmentSectionsAndQuestions(db, assessment);
      return NextResponse.json({
        success: true,
        assessment,
        sections,
        questions,
      });
    });
  } catch (error) {
    console.error("Assessment [id] PATCH error:", error);
    return NextResponse.json({ error: "Failed to update assessment." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      const access = resolveAssessmentAccess(session, db, assessment);
      if (!access.canEdit && session.user.role !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const hasAttempts = (db.assessment_attempts || []).some((att) => att.assessment_id === id);
      if (hasAttempts || assessment.published_version_id) {
        // Never destroy historical attempts — archive safely instead
        assessment.status = "archived";
        assessment.updated_at = new Date().toISOString();
        writeDb(db);
        return NextResponse.json({
          success: true,
          archived: true,
          message: "Published assessment archived to preserve candidate history.",
        });
      }

      db.assessments = (db.assessments || []).filter((a) => a.id !== id);
      db.assessment_sections = (db.assessment_sections || []).filter((s) => s.assessment_id !== id);
      const qIds = new Set(
        (db.assessment_questions || []).filter((q) => q.assessment_id === id).map((q) => q.id)
      );
      db.assessment_questions = (db.assessment_questions || []).filter((q) => q.assessment_id !== id);
      db.assessment_options = (db.assessment_options || []).filter((o) => !qIds.has(o.question_id));
      writeDb(db);

      return NextResponse.json({ success: true, deleted: true });
    });
  } catch (error) {
    console.error("Assessment [id] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete assessment." }, { status: 500 });
  }
}
