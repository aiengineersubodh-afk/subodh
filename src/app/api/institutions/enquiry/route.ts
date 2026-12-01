import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb, logActivity, createNotification } from "@/lib/db";
import { getSessionContext } from "@/lib/auth";
import { PartnershipEnquiry } from "@/types/database";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session || !session.user || session.user.role !== "admin") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const db = readDb();
    const enquiries = (db.partnership_enquiries || []).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    return NextResponse.json({ success: true, enquiries });
  } catch (error) {
    console.error("Enquiry GET error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      institution_name,
      institution_type,
      country,
      representative_name,
      representative_email,
      representative_phone,
      representative_designation,
      estimated_students_scholars,
      areas_of_interest,
      message,
    } = body;

    if (
      !institution_name ||
      !representative_name ||
      !representative_email ||
      !message
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Institution name, representative name, email, and message are required.",
        },
        { status: 400 }
      );
    }

    const db = readDb();
    db.partnership_enquiries = db.partnership_enquiries || [];

    const now = new Date().toISOString();
    const enquiryId = `enq-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    const newEnquiry: PartnershipEnquiry = {
      id: enquiryId,
      institution_name: institution_name.trim(),
      institution_type: institution_type || "University",
      country: country || "India",
      representative_name: representative_name.trim(),
      representative_email: representative_email.trim(),
      representative_phone: representative_phone || "",
      representative_designation: representative_designation || "",
      estimated_students_scholars: estimated_students_scholars || "100-500",
      areas_of_interest: Array.isArray(areas_of_interest) ? areas_of_interest : [],
      message: message.trim(),
      status: "new",
      created_at: now,
      updated_at: now,
    };

    db.partnership_enquiries.unshift(newEnquiry);

    // Notify admins
    const admins = db.profiles.filter((p) => p.role === "admin");
    for (const admin of admins) {
      createNotification(
        db,
        admin.id,
        "New Institutional Partnership Enquiry",
        `${representative_name} from ${institution_name} requested an Institutional Partnership consultation.`,
        "info",
        "/admin"
      );
    }

    logActivity(
      db,
      "system",
      representative_name,
      "visitor",
      "Submitted Institutional Enquiry",
      "partnership_enquiries",
      enquiryId,
      `Inquiry received from ${institution_name} (${representative_email}).`
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message:
        "Thank you! Your institutional partnership inquiry has been received. Our university outreach lead will contact you within 24 hours.",
      enquiry: newEnquiry,
    });
  } catch (error) {
    console.error("Enquiry POST error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
