import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import { notifyOnce, recordAssessmentEvent, resolveAssessmentAccess } from "@/lib/assessments";

export async function POST(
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
      if (!access.canPublish && !access.canEvaluate) {
        return NextResponse.json(
          { error: access.reason || "Forbidden: Only authorized creators/evaluators can release results." },
          { status: 403 }
        );
      }

      const nowIso = new Date().toISOString();
      assessment.results_released = true;
      assessment.results_released_at = nowIso;
      assessment.updated_at = nowIso;

      let releasedCount = 0;
      let notifiedCount = 0;

      for (const res of db.assessment_results || []) {
        if (res.assessment_id !== id) continue;
        if (!res.is_released) {
          res.is_released = true;
          res.released_at = nowIso;
          res.updated_at = nowIso;
          releasedCount += 1;

          const sent = notifyOnce(db, {
            recipient_profile_id: res.student_user_id,
            title: `Results Published: ${assessment.title}`,
            message: `Results for "${assessment.title}" are now live. You scored ${res.obtained_marks}/${res.total_marks} (${res.percentage}%).`,
            type: res.passed ? "success" : "info",
            link_url: "/dashboard/student/assessments",
          });
          if (sent) notifiedCount += 1;
        }
      }

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "results_released",
        details: `Released results for "${assessment.title}" (${releasedCount} results released, ${notifiedCount} notifications sent).`,
        alsoLogGlobalActivity: true,
      });

      writeDb(db);

      return NextResponse.json({
        success: true,
        results_released: true,
        released_count: releasedCount,
        notified_count: notifiedCount,
      });
    });
  } catch (error) {
    console.error("Publish results POST error:", error);
    return NextResponse.json({ error: "Failed to publish results." }, { status: 500 });
  }
}
