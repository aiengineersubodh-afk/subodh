import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { getPublishedVersion, resolveAssessmentAccess } from "@/lib/assessments";

function csvEscape(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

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
    if (!access.canViewAnalytics) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: You cannot view analytics for this assessment." },
        { status: 403 }
      );
    }

    const assignments = (db.assessment_assignments || []).filter((a) => a.assessment_id === id);
    const attempts = (db.assessment_attempts || []).filter((a) => a.assessment_id === id);
    const results = (db.assessment_results || []).filter((r) => r.assessment_id === id);
    const answers = (db.assessment_answers || []).filter((a) => a.assessment_id === id);
    const version = getPublishedVersion(db, assessment);

    const profileMap = new Map(db.profiles.map((p) => [p.id, p]));
    const studentProfMap = new Map(db.student_profiles.map((s) => [s.profile_id, s]));

    const totalAssigned = assignments.length;
    const uniqueStartedUsers = new Set(attempts.map((a) => a.student_user_id));
    const submittedAttempts = attempts.filter((a) => a.status !== "in_progress");
    const uniqueCompletedUsers = new Set(submittedAttempts.map((a) => a.student_user_id));
    const totalStarted = uniqueStartedUsers.size;
    const totalCompleted = uniqueCompletedUsers.size;
    const notAttempted = Math.max(0, totalAssigned - totalStarted);
    const completionRate =
      totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 10000) / 100 : 0;

    const scores = results.map((r) => r.obtained_marks);
    const percentages = results.map((r) => r.percentage);
    const avgScore =
      scores.length > 0
        ? Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 100) / 100
        : 0;
    const avgPercentage =
      percentages.length > 0
        ? Math.round((percentages.reduce((s, x) => s + x, 0) / percentages.length) * 100) / 100
        : 0;
    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;
    const passCount = results.filter((r) => r.passed).length;
    const passRate =
      results.length > 0 ? Math.round((passCount / results.length) * 10000) / 100 : 0;
    const pendingManualCount = results.filter((r) => r.pending_manual_count > 0).length;

    // Question-wise accuracy
    const questions = version?.questions_snapshot || [];
    const questionStats = questions.map((q) => {
      const qAnswers = answers.filter((a) => a.question_id === q.id);
      const attemptedCount = qAnswers.length;
      const fullCorrectCount = qAnswers.filter(
        (a) => typeof a.awarded_marks === "number" && a.awarded_marks >= q.marks
      ).length;
      const avgMarks =
        attemptedCount > 0
          ? Math.round(
              (qAnswers.reduce((s, a) => s + (a.awarded_marks ?? 0), 0) / attemptedCount) * 100
            ) / 100
          : 0;
      const accuracy =
        attemptedCount > 0
          ? Math.round((fullCorrectCount / attemptedCount) * 10000) / 100
          : 0;
      return {
        question_id: q.id,
        prompt: q.prompt,
        question_type: q.question_type,
        topic_tag: q.topic_tag || "General",
        marks: q.marks,
        attempted_count: attemptedCount,
        correct_count: fullCorrectCount,
        avg_marks: avgMarks,
        accuracy,
      };
    });

    // Section-wise performance
    const sectionMap = new Map<string, { title: string; sumPct: number; count: number }>();
    for (const r of results) {
      for (const ss of r.section_scores || []) {
        const cur = sectionMap.get(ss.section_id) || {
          title: ss.section_title,
          sumPct: 0,
          count: 0,
        };
        cur.sumPct += ss.percentage;
        cur.count += 1;
        sectionMap.set(ss.section_id, cur);
      }
    }
    const sectionPerformance = Array.from(sectionMap.entries()).map(([section_id, b]) => ({
      section_id,
      section_title: b.title,
      avg_percentage: b.count > 0 ? Math.round((b.sumPct / b.count) * 100) / 100 : 0,
      responses: b.count,
    }));

    // Individual candidate reports
    const candidateReports = assignments.map((asgn) => {
      const user = profileMap.get(asgn.student_user_id);
      const stu = studentProfMap.get(asgn.student_user_id);
      const stuAttempts = attempts
        .filter((a) => a.student_user_id === asgn.student_user_id)
        .sort((a, b) => b.attempt_number - a.attempt_number);
      const latestAtt = stuAttempts[0] || null;
      const latestRes = latestAtt
        ? results.find((r) => r.attempt_id === latestAtt.id) || null
        : null;

      return {
        student_user_id: asgn.student_user_id,
        full_name: user?.full_name || "Student",
        email: user?.email || "",
        college_university: stu?.college_university || "",
        degree: stu?.degree || "",
        department: stu?.department || "",
        assigned_at: asgn.assigned_at,
        attempts_count: stuAttempts.length,
        latest_attempt_id: latestAtt?.id || null,
        status: latestAtt ? latestAtt.status : "not_attempted",
        started_at: latestAtt?.started_at || null,
        submitted_at: latestAtt?.submitted_at || null,
        obtained_marks: latestRes?.obtained_marks ?? null,
        total_marks: latestRes?.total_marks ?? assessment.total_marks,
        percentage: latestRes?.percentage ?? null,
        passed: latestRes?.passed ?? null,
        evaluation_status: latestRes?.evaluation_status || null,
        is_released: latestRes?.is_released || false,
        tab_switch_count: latestAtt?.tab_switch_count ?? 0,
      };
    });

    const { searchParams } = new URL(req.url);
    if (searchParams.get("format") === "csv") {
      const headers = [
        "Student Name",
        "Email",
        "University",
        "Degree",
        "Department",
        "Status",
        "Attempts",
        "Obtained Marks",
        "Total Marks",
        "Percentage",
        "Passed",
        "Evaluation Status",
        "Submitted At",
      ];
      const rows = candidateReports.map((c) => [
        c.full_name,
        c.email,
        c.college_university,
        c.degree,
        c.department,
        c.status,
        c.attempts_count,
        c.obtained_marks ?? "",
        c.total_marks,
        c.percentage !== null ? `${c.percentage}%` : "",
        c.passed === null ? "" : c.passed ? "Pass" : "Fail",
        c.evaluation_status ?? "",
        c.submitted_at ?? "",
      ]);

      const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
      const safeName = assessment.title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="starsky-assessment-${safeName}-results.csv"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      assessment: {
        id: assessment.id,
        title: assessment.title,
        total_marks: assessment.total_marks,
        passing_marks: assessment.passing_marks,
        results_released: assessment.results_released,
        result_release_mode: assessment.result_release_mode,
      },
      summary: {
        total_assigned: totalAssigned,
        total_started: totalStarted,
        total_completed: totalCompleted,
        not_attempted: notAttempted,
        completion_rate: completionRate,
        avg_score: avgScore,
        avg_percentage: avgPercentage,
        highest_score: highestScore,
        lowest_score: lowestScore,
        pass_count: passCount,
        pass_rate: passRate,
        pending_manual_count: pendingManualCount,
      },
      question_stats: questionStats,
      section_performance: sectionPerformance,
      candidates: candidateReports,
    });
  } catch (error) {
    console.error("Analytics GET error:", error);
    return NextResponse.json({ error: "Failed to load assessment analytics." }, { status: 500 });
  }
}
