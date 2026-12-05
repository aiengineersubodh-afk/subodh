import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import { getPublishedVersion, recordAssessmentEvent } from "@/lib/assessments";
import { AssessmentAnswer } from "@/types/database";

const SERVER_GRACE_MS = 5000;

interface IncomingAnswerPayload {
  question_id: string;
  selected_option_ids?: string[];
  boolean_answer?: boolean | null;
  numerical_response?: number | string | null;
  text_response?: string;
  code_response?: string;
  code_language?: string;
  file_url?: string;
  video_url?: string;
  marked_for_review?: boolean;
  time_spent_seconds?: number;
  client_updated_at?: string;
  base_version?: number;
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

      // Strict attempt ownership isolation
      if (attempt.student_user_id !== session.user.id) {
        return NextResponse.json(
          { error: "Forbidden: You cannot modify another student's attempt." },
          { status: 403 }
        );
      }

      if (attempt.status !== "in_progress") {
        return NextResponse.json(
          { error: "Attempt is already submitted and locked.", code: "ATTEMPT_LOCKED" },
          { status: 409 }
        );
      }

      const assessment = (db.assessments || []).find((a) => a.id === id);
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }
      if (assessment.status === "suspended") {
        return NextResponse.json(
          { error: "Assessment suspended by administrator.", code: "ASSESSMENT_SUSPENDED" },
          { status: 403 }
        );
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const deadlineMs = new Date(attempt.server_deadline_at).getTime();

      // Server-authoritative timer check (never trust client time or client deadline!)
      if (nowMs > deadlineMs + SERVER_GRACE_MS) {
        return NextResponse.json(
          {
            error: "Server examination timer has expired. Answers can no longer be modified.",
            code: "ATTEMPT_EXPIRED",
            server_time: nowIso,
            server_deadline_at: attempt.server_deadline_at,
          },
          { status: 409 }
        );
      }

      const version = getPublishedVersion(db, assessment, attempt.version_id);
      const validQuestionIds = new Set(
        (version?.questions_snapshot || []).map((q) => q.id)
      );

      const incomingList: IncomingAnswerPayload[] = Array.isArray(body.answers)
        ? body.answers
        : body.question_id
        ? [body as IncomingAnswerPayload]
        : [];

      db.assessment_answers = db.assessment_answers || [];
      const savedResults: Array<{
        question_id: string;
        answer_version: number;
        status: "saved" | "stale_ignored";
      }> = [];

      for (const item of incomingList) {
        const qId = String(item.question_id || "");
        if (!qId || !validQuestionIds.has(qId)) {
          continue;
        }

        const existing = db.assessment_answers.find(
          (a) => a.attempt_id === attempt.id && a.question_id === qId
        );

        // Version/timestamp reconciliation for offline reconnection & concurrent saves
        if (existing) {
          if (
            typeof item.client_updated_at === "string" &&
            existing.client_updated_at &&
            new Date(item.client_updated_at).getTime() <
              new Date(existing.client_updated_at).getTime()
          ) {
            savedResults.push({
              question_id: qId,
              answer_version: existing.answer_version,
              status: "stale_ignored",
            });
            continue;
          }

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
          if (item.text_response !== undefined) {
            existing.text_response = String(item.text_response);
          }
          if (item.code_response !== undefined) {
            existing.code_response = String(item.code_response);
          }
          if (item.code_language !== undefined) {
            existing.code_language = String(item.code_language);
          }
          if (item.file_url !== undefined) {
            existing.file_url = String(item.file_url);
          }
          if (item.video_url !== undefined) {
            existing.video_url = String(item.video_url);
          }
          if (typeof item.marked_for_review === "boolean") {
            existing.marked_for_review = item.marked_for_review;
          }
          if (typeof item.time_spent_seconds === "number" && item.time_spent_seconds >= 0) {
            existing.time_spent_seconds = Math.max(
              existing.time_spent_seconds,
              Math.floor(item.time_spent_seconds)
            );
          }
          existing.client_updated_at = item.client_updated_at || nowIso;
          existing.answer_version = (existing.answer_version || 1) + 1;
          existing.updated_at = nowIso;

          // Explicitly NEVER accept client-supplied scores or marks
          savedResults.push({
            question_id: qId,
            answer_version: existing.answer_version,
            status: "saved",
          });
        } else {
          const created: AssessmentAnswer = {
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
            code_language:
              item.code_language !== undefined ? String(item.code_language) : undefined,
            file_url: item.file_url !== undefined ? String(item.file_url) : undefined,
            video_url: item.video_url !== undefined ? String(item.video_url) : undefined,
            marked_for_review: Boolean(item.marked_for_review),
            time_spent_seconds:
              typeof item.time_spent_seconds === "number" && item.time_spent_seconds >= 0
                ? Math.floor(item.time_spent_seconds)
                : 0,
            client_updated_at: item.client_updated_at || nowIso,
            answer_version: 1,
            is_auto_graded: false,
            created_at: nowIso,
            updated_at: nowIso,
          };
          db.assessment_answers.push(created);
          savedResults.push({
            question_id: qId,
            answer_version: 1,
            status: "saved",
          });
        }
      }

      // Security telemetry deltas (only if proctored / verified / standard tracking)
      if (typeof body.tab_switch_delta === "number" && body.tab_switch_delta > 0) {
        attempt.tab_switch_count += Math.min(20, Math.floor(body.tab_switch_delta));
        recordAssessmentEvent(db, {
          assessment_id: assessment.id,
          attempt_id: attempt.id,
          actor_profile_id: session.user.id,
          actor_name: session.user.full_name,
          actor_role: session.user.role,
          event_type: "tab_switch",
          details: `Tab switch recorded (total: ${attempt.tab_switch_count}).`,
        });
      }
      if (typeof body.fullscreen_exit_delta === "number" && body.fullscreen_exit_delta > 0) {
        attempt.fullscreen_exit_count += Math.min(20, Math.floor(body.fullscreen_exit_delta));
        recordAssessmentEvent(db, {
          assessment_id: assessment.id,
          attempt_id: attempt.id,
          actor_profile_id: session.user.id,
          actor_name: session.user.full_name,
          actor_role: session.user.role,
          event_type: "fullscreen_exit",
          details: `Fullscreen exit recorded (total: ${attempt.fullscreen_exit_count}).`,
        });
      }
      if (body.offline_sync) {
        attempt.disconnection_count += 1;
        recordAssessmentEvent(db, {
          assessment_id: assessment.id,
          attempt_id: attempt.id,
          actor_profile_id: session.user.id,
          actor_name: session.user.full_name,
          actor_role: session.user.role,
          event_type: "offline_sync",
          details: `Reconnected and synced ${savedResults.length} queued answer(s).`,
        });
      }

      attempt.sync_version = (attempt.sync_version || 1) + 1;
      attempt.last_synced_at = nowIso;
      attempt.updated_at = nowIso;

      writeDb(db);

      return NextResponse.json({
        success: true,
        server_time: nowIso,
        remaining_seconds: Math.max(0, Math.floor((deadlineMs - nowMs) / 1000)),
        sync_version: attempt.sync_version,
        saved: savedResults,
      });
    });
  } catch (error) {
    console.error("Assessment answers POST error:", error);
    return NextResponse.json({ error: "Failed to save answers." }, { status: 500 });
  }
}
