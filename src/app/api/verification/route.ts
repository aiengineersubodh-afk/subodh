import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, logActivity, createNotification } from "@/lib/db";
import {
  ResearcherVerificationRequest,
  VerificationCategory,
  CategoryVerificationStatus,
} from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const scholarId = searchParams.get("scholar_id");

    const db = readDb();
    const targetScholarId =
      scholarId && (session.user.role === "admin" || session.scholarProfile?.id === scholarId)
        ? scholarId
        : session.scholarProfile?.id || session.facultyProfile?.id;

    if (!targetScholarId) {
      return NextResponse.json(
        { success: false, error: "No researcher profile found" },
        { status: 404 }
      );
    }

    const scholar = db.phd_scholar_profiles.find((s) => s.id === targetScholarId);
    if (!scholar) {
      return NextResponse.json(
        { success: false, error: "Researcher profile not found" },
        { status: 404 }
      );
    }

    const verifications = (db.researcher_verifications || []).filter(
      (v) => v.scholar_profile_id === scholar.id || v.profile_id === scholar.profile_id
    );

    return NextResponse.json({
      success: true,
      scholar: {
        id: scholar.id,
        verification_status: scholar.verification_status,
        verified_badges: scholar.verified_badges || [],
        verification_categories: scholar.verification_categories || {},
      },
      verifications,
    });
  } catch (error) {
    console.error("Verification GET error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "scholar" && session.user.role !== "faculty") {
      return NextResponse.json(
        { success: false, error: "Only researchers and faculty may submit verification documents" },
        { status: 403 }
      );
    }

    const scholar = session.scholarProfile || session.facultyProfile;
    if (!scholar) {
      return NextResponse.json(
        { success: false, error: "Researcher profile not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const {
      category,
      document_type,
      document_name,
      document_url,
      document_number,
      notes,
    } = body as {
      category: VerificationCategory;
      document_type: string;
      document_name: string;
      document_url: string;
      document_number?: string;
      notes?: string;
    };

    const validCategories: VerificationCategory[] = [
      "identity",
      "qualification",
      "institution",
      "phd_status",
      "research_profile",
    ];

    if (!validCategories.includes(category)) {
      return NextResponse.json(
        { success: false, error: "Invalid verification category" },
        { status: 400 }
      );
    }

    if (!document_type || !document_name || !document_url) {
      return NextResponse.json(
        { success: false, error: "Document type, name, and URL are required" },
        { status: 400 }
      );
    }

    const db = readDb();
    const now = new Date().toISOString();
    const newReqId = `vreq-${scholar.id}-${category}-${Date.now().toString(36)}`;

    const newRequest: ResearcherVerificationRequest = {
      id: newReqId,
      scholar_profile_id: scholar.id,
      profile_id: session.user.id,
      category,
      document_type,
      document_name,
      document_url,
      document_number: document_number || "",
      notes: notes || "",
      status: "Pending Review",
      created_at: now,
      updated_at: now,
    };

    db.researcher_verifications = db.researcher_verifications || [];
    db.researcher_verifications.push(newRequest);

    // Update scholar profile category state
    const scholarRecord = db.phd_scholar_profiles.find((s) => s.id === scholar.id);
    if (scholarRecord) {
      if (!scholarRecord.verification_categories) {
        scholarRecord.verification_categories = {};
      }
      scholarRecord.verification_categories[category] = {
        status: "Pending Review",
        document_url,
        notes,
        reviewed_at: undefined,
        reviewed_by: undefined,
      };
      scholarRecord.updated_at = now;
    }

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      session.user.role,
      "Submitted Verification Document",
      "researcher_verifications",
      newReqId,
      `Submitted ${document_type} for category ${category}.`
    );

    // Notify admins
    const admins = db.profiles.filter((p) => p.role === "admin");
    for (const admin of admins) {
      createNotification(
        db,
        admin.id,
        "New Researcher Verification Submitted",
        `${session.user.full_name} submitted verification credentials for category: ${category}.`,
        "info",
        "/admin"
      );
    }

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Verification document submitted for academic review.",
      verification: newRequest,
    });
  } catch (error) {
    console.error("Verification POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
