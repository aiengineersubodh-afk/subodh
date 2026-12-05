import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import {
  getAssessmentSectionsAndQuestions,
  notifyOnce,
  queryRegisteredCandidates,
  recordAssessmentEvent,
  resolveAssessmentAccess,
} from "@/lib/assessments";
import { AssessmentAssignment, AssessmentVersion } from "@/types/database";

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

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      if (assessment.status === "suspended") {
        return NextResponse.json(
          { error: "Cannot publish a suspended assessment. Contact platform administration." },
          { status: 403 }
        );
      }

      const access = resolveAssessmentAccess(session, db, assessment);
      if (!access.canPublish) {
        return NextResponse.json(
          { error: access.reason || "Forbidden: You are not authorized to publish this assessment." },
          { status: 403 }
        );
      }

      const { sections, questions } = getAssessmentSectionsAndQuestions(db, assessment);
      if (questions.length === 0) {
        return NextResponse.json(
          { error: "Add at least one question before publishing this assessment." },
          { status: 400 }
        );
      }

      // Validate every objective question has valid answer key
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.prompt || q.prompt.trim().length < 2) {
          return NextResponse.json(
            { error: `Question ${i + 1} is missing a question statement.` },
            { status: 400 }
          );
        }
        if (q.question_type === "mcq_single" || q.question_type === "mcq_multi") {
          if (!q.options || q.options.length < 2) {
            return NextResponse.json(
              { error: `Question ${i + 1} requires at least 2 options.` },
              { status: 400 }
            );
          }
          if (!q.options.some((o) => o.is_correct)) {
            return NextResponse.json(
              { error: `Question ${i + 1} must have at least one correct option marked.` },
              { status: 400 }
            );
          }
        }
        if (q.question_type === "true_false" && typeof q.correct_boolean !== "boolean") {
          return NextResponse.json(
            { error: `Question ${i + 1} (True/False) must specify the correct answer.` },
            { status: 400 }
          );
        }
        if (
          q.question_type === "numerical" &&
          (typeof q.numerical_answer !== "number" || Number.isNaN(q.numerical_answer))
        ) {
          return NextResponse.json(
            { error: `Question ${i + 1} (Numerical) must specify a valid numerical answer.` },
            { status: 400 }
          );
        }
      }

      // Resolve target candidates snapshot at publish time
      let targetStudents = [];
      if (assessment.audience_mode === "specific_candidates") {
        const selectedIds = new Set(
          (Array.isArray(body.selected_student_profile_ids)
            ? body.selected_student_profile_ids
            : assessment.selected_student_profile_ids) || []
        );
        const allReal = queryRegisteredCandidates(db, {});
        targetStudents = allReal.filter(
          (c) => selectedIds.has(c.profile_id) || selectedIds.has(c.student_profile_id)
        );
      } else {
        targetStudents = queryRegisteredCandidates(db, {
          criteria: assessment.eligibility_criteria,
        });
      }

      if (targetStudents.length === 0) {
        return NextResponse.json(
          {
            error:
              "No eligible registered students matched your candidate selection. Select at least one student or broaden eligibility filters before publishing.",
          },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      const totalMarks =
        Math.round(questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;

      // Create immutable AssessmentVersion snapshot (deep clone)
      const nextVersionNum = (assessment.version_count || 0) + 1;
      const versionId = `aver-${crypto.randomUUID().slice(0, 10)}`;
      const versionSnapshot: AssessmentVersion = {
        id: versionId,
        assessment_id: assessment.id,
        version_number: nextVersionNum,
        title: assessment.title,
        description: assessment.description,
        instructions: assessment.instructions,
        duration_minutes: assessment.duration_minutes,
        total_marks: totalMarks,
        passing_marks: Math.min(totalMarks, assessment.passing_marks),
        negative_marking_enabled: assessment.negative_marking_enabled,
        default_negative_marks: assessment.default_negative_marks,
        shuffle_questions: assessment.shuffle_questions,
        shuffle_options: assessment.shuffle_options,
        security_mode: assessment.security_mode,
        sections_snapshot: JSON.parse(JSON.stringify(sections)),
        questions_snapshot: JSON.parse(JSON.stringify(questions)),
        published_by: session.user.id,
        published_at: now,
      };

      db.assessment_versions = db.assessment_versions || [];
      db.assessment_versions.push(versionSnapshot);

      // Snapshot assignments cleanly (deduplicated per student_user_id)
      db.assessment_assignments = db.assessment_assignments || [];
      const existingAssignedUserIds = new Set(
        db.assessment_assignments
          .filter((a) => a.assessment_id === assessment.id)
          .map((a) => a.student_user_id)
      );

      let newlyAssignedCount = 0;
      let notificationsSent = 0;

      for (const stu of targetStudents) {
        if (!existingAssignedUserIds.has(stu.profile_id)) {
          const assignment: AssessmentAssignment = {
            id: `asgn-${crypto.randomUUID().slice(0, 10)}`,
            assessment_id: assessment.id,
            version_id: versionId,
            student_profile_id: stu.student_profile_id,
            student_user_id: stu.profile_id,
            assigned_via: assessment.audience_mode,
            assigned_by: session.user.id,
            assigned_at: now,
            notified_at: now,
          };
          db.assessment_assignments.push(assignment);
          existingAssignedUserIds.add(stu.profile_id);
          newlyAssignedCount += 1;

          const sent = notifyOnce(db, {
            recipient_profile_id: stu.profile_id,
            title: `New Assessment Assigned: ${assessment.title}`,
            message: `${assessment.creator_name} has assigned "${assessment.title}" (${assessment.duration_minutes} mins, ${totalMarks} marks). Window opens ${new Date(assessment.start_at).toLocaleString()}.`,
            type: "info",
            link_url: "/dashboard/student/assessments",
          });
          if (sent) notificationsSent += 1;
        }
      }

      const startMs = new Date(assessment.start_at).getTime();
      const nowMs = Date.now();
      assessment.total_marks = totalMarks;
      assessment.published_version_id = versionId;
      assessment.version_count = nextVersionNum;
      assessment.published_at = assessment.published_at || now;
      assessment.status = !Number.isNaN(startMs) && startMs > nowMs ? "scheduled" : "active";
      assessment.updated_at = now;

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: assessment.status === "scheduled" ? "scheduled" : "published",
        details: `Published v${nextVersionNum} of "${assessment.title}" to ${existingAssignedUserIds.size} candidates (${newlyAssignedCount} newly assigned).`,
        metadata: {
          version_id: versionId,
          assigned_total: existingAssignedUserIds.size,
          notifications_sent: notificationsSent,
        },
        alsoLogGlobalActivity: true,
      });

      writeDb(db);

      return NextResponse.json({
        success: true,
        assessment,
        version: {
          id: versionId,
          version_number: nextVersionNum,
          total_marks: totalMarks,
          question_count: questions.length,
          published_at: now,
        },
        assigned_count: existingAssignedUserIds.size,
        newly_assigned_count: newlyAssignedCount,
        notifications_sent: notificationsSent,
      });
    });
  } catch (error) {
    console.error("Assessment publish POST error:", error);
    return NextResponse.json({ error: "Failed to publish assessment." }, { status: 500 });
  }
}
