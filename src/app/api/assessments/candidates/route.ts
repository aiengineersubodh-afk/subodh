import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { queryRegisteredCandidates, resolveCreatorAuthority } from "@/lib/assessments";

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
      return NextResponse.json(
        { error: authority.denialReason || "Forbidden: Only authorized creators can browse candidates." },
        { status: 403 }
      );
    }

    const search = searchParams.get("search") || undefined;
    const domain_id = searchParams.get("domain_id") || undefined;
    const specialization_id = searchParams.get("specialization_id") || undefined;
    const university = searchParams.get("university") || undefined;
    const degree = searchParams.get("degree") || undefined;
    const department = searchParams.get("department") || undefined;
    const academic_year = searchParams.get("academic_year") || undefined;
    const gradYearParam = searchParams.get("graduation_year");
    const graduation_year = gradYearParam ? Number(gradYearParam) : undefined;
    const skill = searchParams.get("skill") || undefined;
    const interest = searchParams.get("interest") || undefined;
    const verified_only = searchParams.get("verified_only") === "true";

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 25)));

    const matched = queryRegisteredCandidates(db, {
      search,
      domain_id,
      specialization_id,
      university,
      degree,
      department,
      academic_year,
      graduation_year: graduation_year && !Number.isNaN(graduation_year) ? graduation_year : undefined,
      skill,
      interest,
      verified_only,
    });

    const total = matched.length;
    const startIdx = (page - 1) * limit;
    const paginated = matched.slice(startIdx, startIdx + limit);

    // Compute real filter facets from all active registered students
    const allStudents = queryRegisteredCandidates(db, {});
    const universities = Array.from(
      new Set(allStudents.map((s) => s.college_university).filter(Boolean))
    ).sort();
    const degrees = Array.from(
      new Set(allStudents.map((s) => s.degree).filter(Boolean))
    ).sort();
    const departments = Array.from(
      new Set(allStudents.map((s) => s.department).filter(Boolean))
    ).sort();
    const academic_years = Array.from(
      new Set(allStudents.map((s) => s.current_year_semester).filter(Boolean))
    ).sort();

    return NextResponse.json({
      success: true,
      candidates: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      facets: {
        universities,
        degrees,
        departments,
        academic_years,
      },
    });
  } catch (error) {
    console.error("Candidates GET error:", error);
    return NextResponse.json({ error: "Failed to query candidates." }, { status: 500 });
  }
}
