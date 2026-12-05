import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  computeAttemptResult,
  computeServerDeadline,
  getEffectiveAssessmentStatus,
  getPublishedVersion,
  recordAssessmentEvent,
  sanitizeQuestionForStudent,
  seededShuffle,
} from "@/lib/assessments";
import { AssessmentAttempt } from "@/types/database";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userAgent = req.headers.get("user-agent") || "";

    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (session.user.role !== "student") {
        return NextResponse.json(
          { error: "Only registered students can start assessment attempts." },
          { status: 403 }
        );
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment || assessment.status === "draft" || assessment.status === "archived") {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      if (assessment.status === "suspended") {
        return NextResponse.json(
          { error: "This assessment has been suspended by platform administration." },
          { status: 403 }
        );
      }

      // Verify candidate assignment
      const assignment = (db.assessment_assignments || []).find(
        (a) => a.assessment_id === id && a.student_user_id === session.user.id
      );
      if (!assignment) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to this assessment." },
          { status: 403 }
        );
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const effectiveStatus = getEffectiveAssessmentStatus(assessment, nowMs);

      if (effectiveStatus === "scheduled") {
        return NextResponse.json(
          {
            error: `This assessment has not started yet. Window opens at ${new Date(assessment.start_at).toLocaleString()}.`,
            code: "NOT_STARTED",
          },
          { status: 403 }
        );
      }

      const version = getPublishedVersion(db, assessment, assignment.version_id);
      if (!version) {
        return NextResponse.json(
          { error: "Assessment version snapshot not found." },
          { status: 500 }
        );
      }

      db.assessment_attempts = db.assessment_attempts || [];
      db.assessment_answers = db.assessment_answers || [];
      db.assessment_results = db.assessment_results || [];

      const myAttempts = db.assessment_attempts
        .filter((att) => att.assessment_id === id && att.student_user_id === session.user.id)
        .sort((a, b) => b.attempt_number - a.attempt_number);

      // Check for existing active in_progress attempt -> Resume seamlessly on browser refresh!
      const inProgress = myAttempts.find((att) => att.status === "in_progress");
      if (inProgress) {
        const deadlineMs = new Date(inProgress.server_deadline_at).getTime();
        if (nowMs >= deadlineMs) {
          // Auto-submit expired attempt on server
          inProgress.status = "auto_submitted";
          inProgress.submitted_at = inProgress.server_deadline_at;
          inProgress.updated_at = nowIso;

          const attAnswers = db.assessment_answers.filter((a) => a.attempt_id === inProgress.id);
          const attVersion = getPublishedVersion(db, assessment, inProgress.version_id) || version;
          const result = computeAttemptResult(assessment, attVersion, inProgress, attAnswers);
          if (result.pending_manual_count === 0) {
            inProgress.status = "evaluated";
          } else {
            inProgress.status = "under_evaluation";
          }
          const existingResIdx = db.assessment_results.findIndex(
            (r) => r.attempt_id === inProgress.id
          );
          if (existingResIdx >= 0) {
            db.assessment_results[existingResIdx] = result;
          } else {
            db.assessment_results.push(result);
          }

          recordAssessmentEvent(db, {
            assessment_id: assessment.id,
            attempt_id: inProgress.id,
            actor_profile_id: session.user.id,
            actor_name: session.user.full_name,
            actor_role: session.user.role,
            event_type: "auto_submitted",
            details: "Attempt automatically submitted because server timer expired.",
          });
          writeDb(db);

          return NextResponse.json(
            {
              error: "Your attempt time expired and has been automatically submitted.",
              code: "ATTEMPT_EXPIRED_AUTOSUBMITTED",
              attempt_id: inProgress.id,
            },
            { status: 410 }
          );
        }

        // Resume active attempt
        const attVersion = getPublishedVersion(db, assessment, inProgress.version_id) || version;
        const qById = new Map(attVersion.questions_snapshot.map((q) => [q.id, q]));
        const orderedQuestions = (
          inProgress.question_order.length > 0
            ? inProgress.question_order.map((qid) => qById.get(qid)).filter(Boolean)
            : attVersion.questions_snapshot
        ).map((q) => sanitizeQuestionForStudent(q!, inProgress.option_orders[q!.id]));

        const savedAnswers = db.assessment_answers
          .filter((a) => a.attempt_id === inProgress.id && a.student_user_id === session.user.id)
          .map((a) => ({
            question_id: a.question_id,
            selected_option_ids: a.selected_option_ids || [],
            boolean_answer: a.boolean_answer ?? null,
            numerical_response: a.numerical_response ?? null,
            text_response: a.text_response || "",
            code_response: a.code_response || "",
            code_language: a.code_language || "",
            file_url: a.file_url || "",
            video_url: a.video_url || "",
            marked_for_review: a.marked_for_review,
            time_spent_seconds: a.time_spent_seconds,
            answer_version: a.answer_version,
            updated_at: a.updated_at,
          }));

        inProgress.last_synced_at = nowIso;
        inProgress.updated_at = nowIso;

        recordAssessmentEvent(db, {
          assessment_id: assessment.id,
          attempt_id: inProgress.id,
          actor_profile_id: session.user.id,
          actor_name: session.user.full_name,
          actor_role: session.user.role,
          event_type: "attempt_resumed",
          details: `Resumed attempt #${inProgress.attempt_number}.`,
        });

        writeDb(db);

        return NextResponse.json({
          success: true,
          resumed: true,
          server_time: nowIso,
          remaining_seconds: Math.max(0, Math.floor((deadlineMs - nowMs) / 1000)),
          assessment: {
            id: assessment.id,
            title: attVersion.title,
            description: attVersion.description,
            instructions: attVersion.instructions,
            duration_minutes: attVersion.duration_minutes,
            total_marks: attVersion.total_marks,
            passing_marks: attVersion.passing_marks,
            negative_marking_enabled: attVersion.negative_marking_enabled,
            default_negative_marks: attVersion.default_negative_marks,
            allow_navigation: assessment.allow_navigation,
            auto_submit_on_timeout: assessment.auto_submit_on_timeout,
            security_mode: attVersion.security_mode,
            creator_name: assessment.creator_name,
          },
          attempt: {
            id: inProgress.id,
            attempt_number: inProgress.attempt_number,
            status: inProgress.status,
            started_at: inProgress.started_at,
            server_deadline_at: inProgress.server_deadline_at,
            sync_version: inProgress.sync_version,
          },
          sections: attVersion.sections_snapshot,
          questions: orderedQuestions,
          saved_answers: savedAnswers,
        });
      }

      // Check window expiration for starting a brand new attempt
      if (effectiveStatus === "completed") {
        return NextResponse.json(
          { error: "This assessment window has closed.", code: "WINDOW_CLOSED" },
          { status: 410 }
        );
      }

      // Enforce max attempts limit
      if (myAttempts.length >= assessment.max_attempts) {
        return NextResponse.json(
          {
            error: `Maximum attempts reached (${assessment.max_attempts}/${assessment.max_attempts}).`,
            code: "MAX_ATTEMPTS_REACHED",
          },
          { status: 403 }
        );
      }

      // Create new attempt with deterministic seeded shuffle
      const attemptId = `att-${crypto.randomUUID().slice(0, 10)}`;
      const attemptNumber = myAttempts.length + 1;
      const serverDeadlineAt = computeServerDeadline(
        nowIso,
        version.duration_minutes,
        assessment.end_at
      );

      const baseQuestions = [...version.questions_snapshot].sort(
        (a, b) => a.display_order - b.display_order
      );
      const orderedRawQuestions = version.shuffle_questions
        ? seededShuffle(baseQuestions, `${attemptId}:questions`)
        : baseQuestions;

      const questionOrder = orderedRawQuestions.map((q) => q.id);
      const optionOrders: Record<string, string[]> = {};
      for (const q of orderedRawQuestions) {
        if (q.options && q.options.length > 0) {
          const sortedOpts = [...q.options].sort((a, b) => a.display_order - b.display_order);
          const finalOpts = version.shuffle_options
            ? seededShuffle(sortedOpts, `${attemptId}:${q.id}:options`)
            : sortedOpts;
          optionOrders[q.id] = finalOpts.map((o) => o.id);
        }
      }

      const attempt: AssessmentAttempt = {
        id: attemptId,
        assessment_id: assessment.id,
        version_id: version.id,
        student_user_id: session.user.id,
        student_profile_id: session.studentProfile?.id || assignment.student_profile_id,
        attempt_number: attemptNumber,
        status: "in_progress",
        started_at: nowIso,
        server_deadline_at: serverDeadlineAt,
        last_synced_at: nowIso,
        question_order: questionOrder,
        option_orders: optionOrders,
        sync_version: 1,
        tab_switch_count: 0,
        fullscreen_exit_count: 0,
        disconnection_count: 0,
        security_mode: version.security_mode,
        client_user_agent: userAgent.slice(0, 200),
        created_at: nowIso,
        updated_at: nowIso,
      };

      db.assessment_attempts.push(attempt);

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        attempt_id: attempt.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "attempt_started",
        details: `Started attempt #${attemptNumber} (deadline: ${serverDeadlineAt}).`,
      });

      writeDb(db);

      const sanitizedQuestions = orderedRawQuestions.map((q) =>
        sanitizeQuestionForStudent(q, optionOrders[q.id])
      );

      const deadlineMs = new Date(serverDeadlineAt).getTime();

      return NextResponse.json(
        {
          success: true,
          resumed: false,
          server_time: nowIso,
          remaining_seconds: Math.max(0, Math.floor((deadlineMs - nowMs) / 1000)),
          assessment: {
            id: assessment.id,
            title: version.title,
            description: version.description,
            instructions: version.instructions,
            duration_minutes: version.duration_minutes,
            total_marks: version.total_marks,
            passing_marks: version.passing_marks,
            negative_marking_enabled: version.negative_marking_enabled,
            default_negative_marks: version.default_negative_marks,
            allow_navigation: assessment.allow_navigation,
            auto_submit_on_timeout: assessment.auto_submit_on_timeout,
            security_mode: version.security_mode,
            creator_name: assessment.creator_name,
          },
          attempt: {
            id: attempt.id,
            attempt_number: attempt.attempt_number,
            status: attempt.status,
            started_at: attempt.started_at,
            server_deadline_at: attempt.server_deadline_at,
            sync_version: attempt.sync_version,
          },
          sections: version.sections_snapshot,
          questions: sanitizedQuestions,
          saved_answers: [],
        },
        { status: 201 }
      );
    });
  } catch (error) {
    console.error("Assessment start POST error:", error);
    return NextResponse.json({ error: "Failed to start assessment." }, { status: 500 });
  }
}
