import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import { recordAssessmentEvent } from "@/lib/assessments";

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

      const reason = String(body.reason || "").trim();
      const details = String(body.details || "").trim();
      if (reason.length < 3) {
        return NextResponse.json({ error: "Report reason is required." }, { status: 400 });
      }

      const now = new Date().toISOString();
      db.platform_reports = db.platform_reports || [];
      const report = {
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        reporter_profile_id: session.user.id,
        entity_type: "assessment" as const,
        entity_id: assessment.id,
        reason,
        details: details || reason,
        status: "pending" as const,
        created_at: now,
      };
      db.platform_reports.unshift(report);

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "reported",
        details: `Reported assessment: ${reason}`,
        alsoLogGlobalActivity: true,
      });

      writeDb(db);
      return NextResponse.json({ success: true, report }, { status: 201 });
    });
  } catch (error) {
    console.error("Report assessment error:", error);
    return NextResponse.json({ error: "Failed to report assessment." }, { status: 500 });
  }
}
