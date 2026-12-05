import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, withDbLock } from "@/lib/db";
import { ALL_QUESTION_TYPES, resolveCreatorAuthority } from "@/lib/assessments";
import { AssessmentQuestionBankItem } from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const db = readDb();
    const session = await getSessionContext(db);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const scope = (searchParams.get("scope") as "personal" | "institution" | null) || undefined;
    const authority = resolveCreatorAuthority(session, db, scope);
    if (!authority.canViewStudio) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const qType = searchParams.get("question_type") || "";
    const difficulty = searchParams.get("difficulty") || "";

    let items = db.assessment_question_bank || [];
    if (authority.creatorType === "institution" && authority.institutionId) {
      items = items.filter((item) => item.institution_id === authority.institutionId);
    } else if (session.user.role !== "admin") {
      items = items.filter(
        (item) => item.owner_profile_id === session.user.id && !item.institution_id
      );
    }

    items = items.filter((item) => {
      if (qType && item.question_type !== qType) return false;
      if (difficulty && item.difficulty !== difficulty) return false;
      if (search) {
        const hay = `${item.title} ${item.prompt} ${item.topic_tag || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return NextResponse.json({ success: true, items });
  } catch (error) {
    console.error("Question bank GET error:", error);
    return NextResponse.json({ error: "Failed to load question bank." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const scope = body.scope === "institution" ? "institution" : "personal";
      const authority = resolveCreatorAuthority(session, db, scope);
      if (!authority.canCreate || !authority.creatorType) {
        return NextResponse.json(
          { error: authority.denialReason || "Forbidden" },
          { status: 403 }
        );
      }

      const qType = String(body.question_type || "mcq_single") as AssessmentQuestionBankItem["question_type"];
      if (!ALL_QUESTION_TYPES.includes(qType)) {
        return NextResponse.json({ error: "Invalid question type." }, { status: 400 });
      }

      const prompt = String(body.prompt || "").trim();
      if (prompt.length < 3) {
        return NextResponse.json({ error: "Question prompt is required." }, { status: 400 });
      }

      const now = new Date().toISOString();
      const item: AssessmentQuestionBankItem = {
        id: `qb-${crypto.randomUUID().slice(0, 10)}`,
        owner_profile_id: session.user.id,
        owner_type: authority.creatorType,
        institution_id:
          authority.creatorType === "institution" ? authority.institutionId : undefined,
        title: String(body.title || prompt.slice(0, 60)).trim(),
        domain_id: body.domain_id || undefined,
        specialization_id: body.specialization_id || undefined,
        topic_tag: body.topic_tag ? String(body.topic_tag).trim() : undefined,
        question_type: qType,
        prompt,
        context_passage: body.context_passage ? String(body.context_passage) : undefined,
        image_url: body.image_url ? String(body.image_url) : undefined,
        code_language: body.code_language ? String(body.code_language) : undefined,
        starter_code: body.starter_code ? String(body.starter_code) : undefined,
        marks: Math.max(0.5, Number(body.marks ?? 1)),
        negative_marks: Math.max(0, Number(body.negative_marks ?? 0)),
        difficulty: body.difficulty || "Intermediate",
        word_limit: body.word_limit ? Number(body.word_limit) : undefined,
        numerical_answer:
          body.numerical_answer !== undefined && body.numerical_answer !== ""
            ? Number(body.numerical_answer)
            : undefined,
        numerical_tolerance:
          body.numerical_tolerance !== undefined && body.numerical_tolerance !== ""
            ? Number(body.numerical_tolerance)
            : undefined,
        correct_boolean:
          typeof body.correct_boolean === "boolean" ? body.correct_boolean : undefined,
        model_answer_guideline: body.model_answer_guideline
          ? String(body.model_answer_guideline)
          : undefined,
        explanation: body.explanation ? String(body.explanation) : undefined,
        options: Array.isArray(body.options)
          ? body.options.map((o: Record<string, unknown>, idx: number) => ({
              id: `qbopt-${crypto.randomUUID().slice(0, 8)}`,
              label: String(o.label || String.fromCharCode(65 + idx)),
              text: String(o.text || "").trim(),
              is_correct: Boolean(o.is_correct),
              display_order: idx,
            }))
          : [],
        usage_count: 0,
        created_at: now,
        updated_at: now,
      };

      db.assessment_question_bank = db.assessment_question_bank || [];
      db.assessment_question_bank.unshift(item);
      writeDb(db);

      return NextResponse.json({ success: true, item }, { status: 201 });
    });
  } catch (error) {
    console.error("Question bank POST error:", error);
    return NextResponse.json({ error: "Failed to save to question bank." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Question bank item id is required." }, { status: 400 });
    }

    return await withDbLock(async () => {
      const db = readDb();
      const session = await getSessionContext(db);
      if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const item = (db.assessment_question_bank || []).find((i) => i.id === id);
      if (!item) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }

      const scope = item.institution_id ? "institution" : "personal";
      const authority = resolveCreatorAuthority(session, db, scope);
      const isAuthorized =
        session.user.role === "admin" ||
        (item.institution_id
          ? authority.canCreate && authority.institutionId === item.institution_id
          : item.owner_profile_id === session.user.id);

      if (!isAuthorized) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      db.assessment_question_bank = (db.assessment_question_bank || []).filter((i) => i.id !== id);
      writeDb(db);
      return NextResponse.json({ success: true });
    });
  } catch (error) {
    console.error("Question bank DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete item." }, { status: 500 });
  }
}
