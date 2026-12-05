import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import { recordAssessmentEvent } from "@/lib/assessments";
import { PassportAssessmentAchievement, ResearchPassport } from "@/types/database";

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
        return NextResponse.json(
          { error: "Only students can add their own assessment achievements to their Research Passport." },
          { status: 403 }
        );
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }
      if (!assessment.allow_passport_badge) {
        return NextResponse.json(
          { error: "The assessment creator has disabled Research Passport credentialing for this test." },
          { status: 403 }
        );
      }

      const myResults = (db.assessment_results || [])
        .filter((r) => r.assessment_id === id && r.student_user_id === session.user.id)
        .sort((a, b) => b.percentage - a.percentage);

      const targetResult = body.result_id
        ? myResults.find((r) => r.id === body.result_id)
        : myResults[0];

      if (!targetResult) {
        return NextResponse.json({ error: "No assessment result found." }, { status: 404 });
      }
      if (!targetResult.is_released && !assessment.results_released) {
        return NextResponse.json(
          { error: "Result has not been released yet." },
          { status: 403 }
        );
      }
      if (targetResult.pending_manual_count > 0) {
        return NextResponse.json(
          { error: "Assessment evaluation is still pending manual grading." },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      db.research_passports = db.research_passports || [];
      let passport = db.research_passports.find((p) => p.profile_id === session.user.id);

      if (!passport) {
        const student = db.student_profiles.find((s) => s.profile_id === session.user.id);
        const slug =
          session.user.full_name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") +
          "-" +
          Math.random().toString(36).slice(2, 6);

        passport = {
          id: `pass-${session.user.id}`,
          profile_id: session.user.id,
          slug,
          headline: `Student Researcher in ${student?.preferred_domains?.[0] || assessment.domain_name || "Academic Research"}`,
          bio: student?.bio || "",
          research_domains: student?.academic_interests || (assessment.domain_name ? [assessment.domain_name] : []),
          skills: student?.skills || [],
          primary_affiliation: student?.college_university || "STARSKY Student Researcher",
          visibility: "public",
          verified_status: session.user.email_verified ? "partially_verified" : "unverified",
          experiences: [],
          publications: [],
          achievements: [],
          assessment_achievements: [],
          metrics: {
            collaborations_count: 0,
            projects_completed: 0,
            mentorship_hours: 0,
            endorsements_count: 0,
          },
          custom_links: [],
          created_at: nowIso,
          updated_at: nowIso,
        } as ResearchPassport;
        db.research_passports.push(passport);
      }

      passport.assessment_achievements = passport.assessment_achievements || [];

      const achievement: PassportAssessmentAchievement = {
        id: `pach-${crypto.randomUUID().slice(0, 8)}`,
        assessment_id: assessment.id,
        attempt_id: targetResult.attempt_id,
        result_id: targetResult.id,
        assessment_title: assessment.title,
        issuer_name: assessment.creator_name,
        issuer_type: assessment.creator_type,
        issuer_affiliation: assessment.creator_affiliation,
        domain_name: assessment.domain_name,
        specialization_name: assessment.specialization_name,
        difficulty: assessment.difficulty,
        obtained_marks: targetResult.obtained_marks,
        total_marks: targetResult.total_marks,
        percentage: targetResult.percentage,
        passed: targetResult.passed,
        skill_breakdown: (targetResult.topic_breakdown || []).map((t) => ({
          topic: t.topic,
          accuracy: t.accuracy,
        })),
        verified: true,
        completed_at: targetResult.updated_at,
        added_at: nowIso,
      };

      const existingIdx = passport.assessment_achievements.findIndex(
        (a) => a.assessment_id === assessment.id
      );
      if (existingIdx >= 0) {
        passport.assessment_achievements[existingIdx] = achievement;
      } else {
        passport.assessment_achievements.unshift(achievement);
      }
      passport.updated_at = nowIso;

      targetResult.added_to_passport = true;
      targetResult.passport_added_at = nowIso;
      targetResult.updated_at = nowIso;

      recordAssessmentEvent(db, {
        assessment_id: assessment.id,
        attempt_id: targetResult.attempt_id,
        actor_profile_id: session.user.id,
        actor_name: session.user.full_name,
        actor_role: session.user.role,
        event_type: "passport_added",
        details: `Added verified assessment achievement "${assessment.title}" (${targetResult.percentage}%) to Research Passport.`,
        alsoLogGlobalActivity: true,
      });

      writeDb(db);

      return NextResponse.json({
        success: true,
        passport_slug: passport.slug,
        passport_visibility: passport.visibility,
        achievement,
      });
    });
  } catch (error) {
    console.error("Passport assessment add error:", error);
    return NextResponse.json(
      { error: "Failed to add assessment achievement to Research Passport." },
      { status: 500 }
    );
  }
}
