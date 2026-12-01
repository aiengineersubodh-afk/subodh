import { NextRequest, NextResponse } from "next/server";
import { getInstitutions, getInstitutionBySlug, readDb, writeDb, logActivity } from "@/lib/db";
import { getSessionContext } from "@/lib/auth";
import { Institution } from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");

    if (slug) {
      const institution = getInstitutionBySlug(slug);
      if (!institution) {
        return NextResponse.json({ success: false, error: "Institution not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, institution });
    }

    const institutions = getInstitutions();
    return NextResponse.json({ success: true, institutions });
  } catch (error) {
    console.error("Institutions GET error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user || session.user.role !== "admin") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      code,
      type,
      country,
      state,
      city,
      website_url,
      domain_email_suffix,
      accreditation,
      tier,
      contact_person_name,
      contact_person_email,
      contact_person_phone,
      departments,
    } = body;

    if (!name || !code || !domain_email_suffix) {
      return NextResponse.json(
        { success: false, error: "Name, Code, and Domain Email Suffix are required" },
        { status: 400 }
      );
    }

    const db = readDb();
    db.institutions = db.institutions || [];

    const now = new Date().toISOString();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

    const newInstitution: Institution = {
      id: `inst-${code.toLowerCase()}-${Date.now().toString(36)}`,
      name,
      slug,
      code: code.toUpperCase(),
      type: type || "University",
      country: country || "India",
      state: state || "",
      city: city || "",
      website_url: website_url || "",
      domain_email_suffix,
      accreditation: accreditation || "Accredited",
      verification_status: "verified",
      tier: tier || "Standard",
      contact_person_name: contact_person_name || "",
      contact_person_email: contact_person_email || "",
      contact_person_phone: contact_person_phone || "",
      departments: Array.isArray(departments) ? departments : [],
      active_scholars_count: 0,
      active_internships_count: 0,
      created_at: now,
      updated_at: now,
    };

    db.institutions.push(newInstitution);

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      "admin",
      "Created Institution",
      "institutions",
      newInstitution.id,
      `Added verified institutional partner: ${name} (${code}).`
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Institution created successfully.",
      institution: newInstitution,
    });
  } catch (error) {
    console.error("Institutions POST error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
