import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, logActivity, createNotification } from "@/lib/db";
import {
  CategoryVerificationStatus,
  VerificationCategory,
} from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user || session.user.role !== "admin") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const db = readDb();
    let requests = db.researcher_verifications || [];

    if (status && status !== "all") {
      requests = requests.filter((r) => r.status.toLowerCase() === status.toLowerCase());
    }

    // Enrich with scholar & user info
    const enriched = requests.map((req) => {
      const scholar = db.phd_scholar_profiles.find((s) => s.id === req.scholar_profile_id);
      const user = scholar ? db.profiles.find((p) => p.id === scholar.profile_id) : null;
      return {
        ...req,
        scholarName: user?.full_name || "Unknown Scholar",
        scholarEmail: user?.email || "",
        institution: scholar?.university_institution || "Unknown Institution",
        department: scholar?.department || "",
        field: scholar?.research_field || "",
      };
    });

    return NextResponse.json({
      success: true,
      verifications: enriched.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    });
  } catch (error) {
    console.error("Admin Verifications GET error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user || session.user.role !== "admin") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { verification_id, action, admin_feedback } = body as {
      verification_id: string;
      action: "approve" | "reject" | "request_info";
      admin_feedback?: string;
    };

    if (!verification_id || !action) {
      return NextResponse.json(
        { success: false, error: "verification_id and action are required" },
        { status: 400 }
      );
    }

    const db = readDb();
    db.researcher_verifications = db.researcher_verifications || [];

    const requestIndex = db.researcher_verifications.findIndex((v) => v.id === verification_id);
    if (requestIndex === -1) {
      return NextResponse.json(
        { success: false, error: "Verification request not found" },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const targetReq = db.researcher_verifications[requestIndex];

    let newStatus: CategoryVerificationStatus = "Under Review";
    if (action === "approve") newStatus = "Verified";
    else if (action === "reject") newStatus = "Rejected";
    else if (action === "request_info") newStatus = "Additional Information Required";

    targetReq.status = newStatus;
    targetReq.admin_feedback = admin_feedback || "";
    targetReq.reviewed_by = session.user.id;
    targetReq.reviewed_at = now;
    targetReq.updated_at = now;

    // Update Scholar Profile
    const scholar = db.phd_scholar_profiles.find((s) => s.id === targetReq.scholar_profile_id);
    if (scholar) {
      if (!scholar.verification_categories) {
        scholar.verification_categories = {};
      }
      scholar.verification_categories[targetReq.category] = {
        status: newStatus,
        document_url: targetReq.document_url,
        notes: targetReq.notes,
        reviewed_at: now,
        reviewed_by: session.user.id,
      };

      // Check badges
      const currentBadges = new Set(scholar.verified_badges || []);
      const categoryBadgeMap: Record<VerificationCategory, string> = {
        identity: "Identity Verified",
        institution: "Institutional Affiliation",
        phd_status: "Doctoral Candidacy",
        qualification: "Academic Qualifications",
        research_profile: "Research Record",
      };

      if (action === "approve") {
        currentBadges.add(categoryBadgeMap[targetReq.category]);
        if (currentBadges.size >= 3) {
          scholar.verification_status = "approved";
        }
      } else if (action === "reject") {
        currentBadges.delete(categoryBadgeMap[targetReq.category]);
      }

      scholar.verified_badges = Array.from(currentBadges);
      scholar.updated_at = now;
    }

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      "admin",
      `Moderated Verification: ${action.toUpperCase()}`,
      "researcher_verifications",
      targetReq.id,
      `Set status to ${newStatus} for category ${targetReq.category}. Feedback: ${admin_feedback || "None"}`
    );

    createNotification(
      db,
      targetReq.profile_id,
      `Verification Update: ${targetReq.category.replace("_", " ").toUpperCase()}`,
      `Your verification submission for ${targetReq.category} was updated to '${newStatus}'. ${
        admin_feedback ? `Admin note: ${admin_feedback}` : ""
      }`,
      action === "approve" ? "success" : action === "reject" ? "error" : "warning",
      "/dashboard/scholar"
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: `Verification request ${action}d successfully.`,
      verification: targetReq,
    });
  } catch (error) {
    console.error("Admin Verifications POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
