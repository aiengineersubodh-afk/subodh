import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  computeAttemptResult,
  getPublishedVersion,
  notifyOnce,
  recordAssessmentEvent,
  resolveAssessmentAccess,
} from "@/lib/assessments";
import { AssessmentReview } from "@/types/database";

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

    const access = resolveAssessmentAccess(session, db, assessment);
    if (!access.canEvaluate && !access.canViewAnalytics) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: Evaluator access required." },
        { status: 403 }
      );
    }

    const attempts = (db.assessment_attempts || [])
      .filter((a) => a.assessment_id === id && a.status !== "in_progress")
      .sort((a, b) => new Date(b.submitted_at || b.updated_at).getTime() - new Date(a.submitted_at || a.updated_at).getTime());

    const profileMap = new Map(db.profiles.map((p) => [p.id, p]));
    const studentProfileMap = new Map(db.student_profiles.map((s) => [s.profile_id, s]));

    const submissions = attempts.map((att) => {
      const stuUser = profileMap.get(att.student_user_id);
      const stuProf = studentProfileMap.get(att.student_user_id);
      const version = getPublishedVersion(db, assessment, att.version_id);
      const answers = (db.assessment_answers || []).filter((a) => a.attempt_id === att.id);
      const ansMap = new Map(answers.map((a) => [a.question_id, a]));
      const result = (db.assessment_results || []).find((r) => r.attempt_id === att.id) || null;
      const review = (db.assessment_reviews || []).find((r) => r.attempt_id === att.id) || null;

      const responses = (version?.questions_snapshot || []).map((q) => {
        const ans = ansMap.get(q.id);
        return {
          question_id: q.id,
          question_type: q.question_type,
          prompt: q.prompt,
          marks: q.marks,
          model_answer_guideline: q.model_answer_guideline || "",
          options: q.options,
          correct_boolean: q.correct_boolean,
          numerical_answer: q.numerical_answer,
          answer: ans || null,
        };
      });

      return {
        attempt_id: att.id,
        attempt_number: att.attempt_number,
        status: att.status,
        started_at: att.started_at,
        submitted_at: att.submitted_at,
        tab_switch_count: att.tab_switch_count,
        fullscreen_exit_count: att.fullscreen_exit_count,
        student: {
          profile_id: att.student_user_id,
          full_name: stuUser?.full_name || "Student",
          email: stuUser?.email || "",
          college_university: stuProf?.college_university || "",
          degree: stuProf?.degree || "",
          department: stuProf?.department || "",
        },
        result,
        review,
        responses,
      };
    });

    return NextResponse.json({
      success: true,
      can_evaluate: access.canEvaluate,
      assessment: {
        id: assessment.id,
        title: assessment.title,
        total_marks: assessment.total_marks,
        passing_marks: assessment.passing_marks,
        results_released: assessment.results_released,
      },
      submissions,
    });
  } catch (error) {
    console.error("Evaluate GET error:", error);
    return NextResponse.json({ error: "Failed to load evaluation queue." }, { status: 500 });
  }
}

export async function POST(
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
      if (!access.canEvaluate) {
        return NextResponse.json(
          { error: access.reason || "Forbidden: You are not authorized to evaluate this assessment." },
          { status: 403 }
        );
      }

      const attemptId = String(body.attempt_id || "");
      const attempt = (db.assessment_attempts || []).find(
        (a) => a.id === attemptId && a.assessment_id === id
      );
      if (!attempt) {
        return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
      }
      if (attempt.status === "in_progress") {
        return NextResponse.json(
          { error: "Cannot evaluate an attempt that is still in progress." },
          { status: 400 }
        );
      }

      const version = getPublishedVersion(db, assessment, attempt.version_id);
      if (!version) {
        return NextResponse.json({ error: "Version snapshot not found." }, { status: 500 });
      }

      const action: "save_draft" | "finalize" =
        body.action === "finalize" ? "finalize" : "save_draft";
      const questionScores: Record<string, { marks: number; feedback?: string }> =
        body.question_scores || {};
      const overallFeedback = String(body.overall_feedback || "").trim();
      const nowIso = new Date().toISOString();

      db.assessment_answers = db.assessment_answers || [];
      const qMap = new Map(version.questions_snapshot.map((q) => [q.id, q]));

      // Apply evaluator manual scores (strictly clamped between 0 and question.marks)
      const normalizedScores: Record<string, { marks: number; feedback: string }> = {};
      for (const [qId, scoreObj] of Object.entries(questionScores)) {
        const q = qMap.get(qId);
        if (!q) continue;

        const clampedMarks = Math.max(
          0,
          Math.min(q.marks, Math.round(Number(scoreObj.marks || 0) * 100) / 100)
        );
        const fb = String(scoreObj.feedback || "").trim();
        normalizedScores[qId] = { marks: clampedMarks, feedback: fb };

        let ans = db.assessment_answers.find(
          (a) => a.attempt_id === attempt.id && a.question_id === qId
        );
        if (!ans) {
          ans = {
            id: `ans-${crypto.randomUUID().slice(0, 10)}`,
            attempt_id: attempt.id,
            assessment_id: assessment.id,
            question_id: qId,
            student_user_id: attempt.student_user_id,
            marked_for_review: false,
            time_spent_seconds: 0,
            answer_version: 1,
            is_auto_graded: false,
            created_at: nowIso,
            updated_at: nowIso,
          };
          db.assessment_answers.push(ans);
        }

        ans.manual_score = clampedMarks;
        ans.awarded_marks = clampedMarks;
        ans.evaluator_feedback = fb;
        ans.evaluated_by = session.user.id;
        ans.evaluated_at = nowIso;
        ans.updated_at = nowIso;
      }

      // Upsert AssessmentReview
      db.assessment_reviews = db.assessment_reviews || [];
      let review = db.assessment_reviews.find((r) => r.attempt_id === attempt.id);
      if (review) {
        review.evaluator_profile_id = session.user.id;
        review.evaluator_name = session.user.full_name;
        review.status = action === "finalize" ? "finalized" : "draft";
        review.overall_feedback = overallFeedback;
        review.question_scores = { ...review.question_scores, ...normalizedScores };
        review.updated_at = nowIso;
        if (action === "finalize") {
          review.finalized_at = nowIso;
        }
      } else {
        review = {
          id: `rev-${crypto.randomUUID().slice(0, 10)}`,
          attempt_id: attempt.id,
          assessment_id: assessment.id,
          evaluator_profile_id: session.user.id,
          evaluator_name: session.user.full_name,
          status: action === "finalize" ? "finalized" : "draft",
          overall_feedback: overallFeedback,
          question_scores: normalizedScores,
          created_at: nowIso,
          updated_at: nowIso,
          finalized_at: action === "finalize" ? nowIso : undefined,
        } as AssessmentReview;
        db.assessment_reviews.push(review);
      }

      // Recompute AssessmentResult
      db.assessment_results = db.assessment_results || [];
      const existingResIdx = db.assessment_results.findIndex(
        (r) => r.attempt_id === attempt.id
      );
      const existingResult = existingResIdx >= 0 ? db.assessment_results[existingResIdx] : undefined;
      const attemptAnswers = db.assessment_answers.filter((a) => a.attempt_id === attempt.id);

      const recomputed = computeAttemptResult(
        assessment,
        version,
        attempt,
        attemptAnswers,
        existingResult
      );
      recomputed.overall_feedback = overallFeedback;
      recomputed.evaluated_by = session.user.id;
      recomputed.evaluated_at = nowIso;
      recomputed.evaluation_status = action === "finalize" ? "finalized" : "draft_review";

      if (action === "finalize") {
        attempt.status = "evaluated";
        if (assessment.results_released || assessment.result_release_mode === "immediate") {
          recomputed.is_released = true;
          recomputed.released_at = recomputed.released_at || nowIso;
        }
      } else {
        attempt.status = "under_evaluation";
      }
      attempt.updated_at = nowIso;

      if (existingResIdx >= 0) {
        db.assessment_results[existingResIdx] = recomputed;
      } else {
        db.assessment_results.push(recomputed);
      }

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        attempt_id: attempt.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: action === "finalize" ? "evaluation_finalized" : "evaluation_draft_saved",
        details: `${
          action === "finalize" ? "Finalized" : "Saved draft"
        } evaluation for attempt ${attempt.id} (score: ${recomputed.obtained_marks}/${recomputed.total_marks}).`,
        alsoLogGlobalActivity: action === "finalize",
      });

      if (action === "finalize" && recomputed.is_released) {
        notifyOnce(db, {
          recipient_profile_id: attempt.student_user_id,
          title: `Evaluation Completed: ${assessment.title}`,
          message: `Your submission for "${assessment.title}" has been evaluated. Final Score: ${recomputed.obtained_marks}/${recomputed.total_marks} (${recomputed.percentage}%).`,
          type: recomputed.passed ? "success" : "info",
          link_url: "/dashboard/student/assessments",
        });
      }

      writeDb(db);

      return NextResponse.json({
        success: true,
        review,
        result: recomputed,
      });
    });
  } catch (error) {
    console.error("Evaluate POST error:", error);
    return NextResponse.json({ error: "Failed to save evaluation." }, { status: 500 });
  }
}
