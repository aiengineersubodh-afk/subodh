import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  computeAttemptResult,
  getPublishedVersion,
  notifyOnce,
  recordAssessmentEvent,
} from "@/lib/assessments";
import { AssessmentAnswer } from "@/types/database";

const SUBMIT_GRACE_MS = 10000;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (session.user.role !== "student") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const attemptId = String(body.attempt_id || "");
      const attempt = (db.assessment_attempts || []).find(
        (a) => a.id === attemptId && a.assessment_id === id
      );
      if (!attempt) {
        return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
      }

      if (attempt.student_user_id !== session.user.id) {
        return NextResponse.json(
          { error: "Forbidden: You cannot submit another student's attempt." },
          { status: 403 }
        );
      }

      // Strict duplicate submission prevention
      if (attempt.status !== "in_progress") {
        return NextResponse.json(
          {
            error: "This assessment attempt has already been submitted.",
            code: "ALREADY_SUBMITTED",
            attempt_status: attempt.status,
          },
          { status: 409 }
        );
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      const version = getPublishedVersion(db, assessment, attempt.version_id);
      if (!version) {
        return NextResponse.json({ error: "Assessment version not found." }, { status: 500 });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const deadlineMs = new Date(attempt.server_deadline_at).getTime();
      const isTimeoutAutoSubmit = Boolean(body.auto_submit) || nowMs > deadlineMs;

      db.assessment_answers = db.assessment_answers || [];
      const validQIds = new Set(version.questions_snapshot.map((q) => q.id));

      // Apply any final flush answers ONLY if submitted within deadline + grace window
      if (Array.isArray(body.answers) && nowMs <= deadlineMs + SUBMIT_GRACE_MS) {
        for (const item of body.answers as Array<Record<string, unknown>>) {
          const qId = String(item.question_id || "");
          if (!qId || !validQIds.has(qId)) continue;

          const existing = db.assessment_answers.find(
            (a) => a.attempt_id === attempt.id && a.question_id === qId
          );
          if (existing) {
            if (item.selected_option_ids !== undefined) {
              existing.selected_option_ids = Array.isArray(item.selected_option_ids)
                ? item.selected_option_ids.map(String)
                : [];
            }
            if (item.boolean_answer !== undefined) {
              existing.boolean_answer =
                typeof item.boolean_answer === "boolean" ? item.boolean_answer : null;
            }
            if (item.numerical_response !== undefined) {
              existing.numerical_response =
                item.numerical_response === null || item.numerical_response === ""
                  ? null
                  : Number(item.numerical_response);
            }
            if (item.text_response !== undefined) existing.text_response = String(item.text_response);
            if (item.code_response !== undefined) existing.code_response = String(item.code_response);
            if (item.file_url !== undefined) existing.file_url = String(item.file_url);
            if (item.video_url !== undefined) existing.video_url = String(item.video_url);
            if (typeof item.marked_for_review === "boolean") {
              existing.marked_for_review = item.marked_for_review;
            }
            existing.answer_version = (existing.answer_version || 1) + 1;
            existing.updated_at = nowIso;
          } else {
            const ans: AssessmentAnswer = {
              id: `ans-${crypto.randomUUID().slice(0, 10)}`,
              attempt_id: attempt.id,
              assessment_id: assessment.id,
              question_id: qId,
              student_user_id: session.user.id,
              selected_option_ids: Array.isArray(item.selected_option_ids)
                ? item.selected_option_ids.map(String)
                : undefined,
              boolean_answer:
                typeof item.boolean_answer === "boolean" ? item.boolean_answer : null,
              numerical_response:
                item.numerical_response !== undefined &&
                item.numerical_response !== null &&
                item.numerical_response !== ""
                  ? Number(item.numerical_response)
                  : null,
              text_response:
                item.text_response !== undefined ? String(item.text_response) : undefined,
              code_response:
                item.code_response !== undefined ? String(item.code_response) : undefined,
              file_url: item.file_url !== undefined ? String(item.file_url) : undefined,
              video_url: item.video_url !== undefined ? String(item.video_url) : undefined,
              marked_for_review: Boolean(item.marked_for_review),
              time_spent_seconds: 0,
              answer_version: 1,
              is_auto_graded: false,
              created_at: nowIso,
              updated_at: nowIso,
            };
            db.assessment_answers.push(ans);
          }
        }
      }

      const attemptAnswers = db.assessment_answers.filter(
        (a) => a.attempt_id === attempt.id && a.student_user_id === session.user.id
      );

      // Compute server-authoritative result (ignores any tampered client scores!)
      const result = computeAttemptResult(assessment, version, attempt, attemptAnswers);

      attempt.submitted_at = nowIso;
      attempt.status =
        result.pending_manual_count > 0
          ? "under_evaluation"
          : isTimeoutAutoSubmit
          ? "auto_submitted"
          : "evaluated";
      attempt.updated_at = nowIso;

      db.assessment_results = db.assessment_results || [];
      const existingIdx = db.assessment_results.findIndex((r) => r.attempt_id === attempt.id);
      if (existingIdx >= 0) {
        db.assessment_results[existingIdx] = result;
      } else {
        db.assessment_results.push(result);
      }

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        attempt_id: attempt.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: isTimeoutAutoSubmit ? "auto_submitted" : "submitted",
        details: `Submitted attempt #${attempt.attempt_number}. Auto-graded: ${result.auto_graded_marks}/${result.total_marks}, pending manual: ${result.pending_manual_count}.`,
      });

      // Notify creator about submission
      notifyOnce(db, {
        recipient_profile_id: assessment.creator_profile_id,
        title: `Assessment Submitted: ${assessment.title}`,
        message: `${session.user.full_name} completed "${assessment.title}". ${
          result.pending_manual_count > 0
            ? `${result.pending_manual_count} response(s) awaiting manual evaluation.`
            : `Auto-graded score: ${result.obtained_marks}/${result.total_marks} (${result.percentage}%).`
        }`,
        type: "info",
        link_url:
          assessment.creator_type === "institution"
            ? "/dashboard/institution/assessments"
            : assessment.creator_type === "scholar"
            ? "/dashboard/scholar/assessments"
            : "/dashboard/faculty/assessments",
      });

      // Notify student if results are released immediately
      if (result.is_released) {
        notifyOnce(db, {
          recipient_profile_id: session.user.id,
          title: `Result Available: ${assessment.title}`,
          message: `You scored ${result.obtained_marks}/${result.total_marks} (${result.percentage}%) on "${assessment.title}".`,
          type: result.passed ? "success" : "info",
          link_url: "/dashboard/student/assessments",
        });
      }

      writeDb(db);

      return NextResponse.json({
        success: true,
        attempt: {
          id: attempt.id,
          status: attempt.status,
          submitted_at: attempt.submitted_at,
        },
        result: result.is_released
          ? result
          : {
              id: result.id,
              attempt_id: result.attempt_id,
              evaluation_status: result.evaluation_status,
              pending_manual_count: result.pending_manual_count,
              is_released: false,
              message:
                result.pending_manual_count > 0
                  ? "Your submission has been recorded and is pending manual evaluation."
                  : "Your submission has been recorded. Results will be visible once released by the examiner.",
            },
      });
    });
  } catch (error) {
    console.error("Assessment submit POST error:", error);
    return NextResponse.json({ error: "Failed to submit assessment." }, { status: 500 });
  }
}
