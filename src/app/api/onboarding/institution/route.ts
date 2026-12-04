import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionContext } from "@/lib/auth";
import { institutionOnboardingSchema } from "@/lib/validations";
import { createNotification, logActivity, readDb, writeDb } from "@/lib/db";
import { Institution } from "@/types/database";

export async function GET() {
  const session = await getSessionContext();
  if (!session || (session.user.role !== "institution" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const db = readDb();
  const membership = (db.institution_members || []).find(
    (m) => m.profile_id === session.user.id && m.is_active
  );
  const institution =
    (db.institutions || []).find(
      (i) =>
        i.owner_profile_id === session.user.id ||
        (membership && i.id === membership.institution_id) ||
        i.contact_person_email.toLowerCase() === session.user.email.toLowerCase()
    ) || null;

  return NextResponse.json({
    user: session.user,
    institution,
    membership: membership || null,
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || (session.user.role !== "institution" && session.user.role !== "admin")) {
      return NextResponse.json(
        { error: "Unauthorized: Only registered Institution accounts can update institutional onboarding." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = institutionOnboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please complete required institutional details." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = readDb();
    const now = new Date().toISOString();
    db.institutions = db.institutions || [];
    db.institution_members = db.institution_members || [];

    const userRecord = db.profiles.find((p) => p.id === session.user.id);
    if (!userRecord) {
      return NextResponse.json({ error: "Account profile not found." }, { status: 404 });
    }

    // Check if user is an authorized owner if updating an existing institution
    const existingIdx = db.institutions.findIndex(
      (i) =>
        i.owner_profile_id === session.user.id ||
        i.contact_person_email.toLowerCase() === session.user.email.toLowerCase()
    );

    const emailDomain = session.user.email.split("@")[1] || "institution.edu";

    let savedInstitution: Institution;
    if (existingIdx >= 0) {
      const existing = db.institutions[existingIdx];
      savedInstitution = {
        ...existing,
        owner_profile_id: existing.owner_profile_id || session.user.id,
        name: data.institution_name.trim(),
        type: data.institution_type,
        country: data.country.trim(),
        state: data.state.trim(),
        city: data.city.trim(),
        website_url: data.website_url?.trim() || existing.website_url || "",
        description: data.description.trim(),
        accreditation: data.accreditation?.trim() || existing.accreditation || "Pending Verification",
        contact_person_name: data.contact_person_name.trim(),
        contact_designation: data.contact_designation.trim(),
        contact_person_phone: data.contact_person_phone.trim(),
        departments: data.departments || existing.departments || [],
        research_domains: data.research_domains || existing.research_domains || [],
        verification_notes: data.verification_notes?.trim() || existing.verification_notes || "",
        updated_at: now,
      };
      db.institutions[existingIdx] = savedInstitution;
    } else {
      const baseSlug = data.institution_name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const uniqueSuffix = crypto.randomUUID().slice(0, 6);
      const instId = `inst-${uniqueSuffix}`;
      const code = (
        data.institution_name
          .trim()
          .replace(/[^A-Za-z]/g, "")
          .slice(0, 4)
          .toUpperCase() || "INST"
      ) + uniqueSuffix.slice(0, 2).toUpperCase();

      savedInstitution = {
        id: instId,
        owner_profile_id: session.user.id,
        name: data.institution_name.trim(),
        slug: `${baseSlug}-${uniqueSuffix}`,
        code,
        type: data.institution_type,
        country: data.country.trim(),
        state: data.state.trim(),
        city: data.city.trim(),
        website_url: data.website_url?.trim() || "",
        description: data.description.trim(),
        domain_email_suffix: emailDomain,
        accreditation: data.accreditation?.trim() || "Pending Verification",
        verification_status: "pending",
        verification_notes: data.verification_notes?.trim() || "",
        tier: "Standard",
        contact_person_name: data.contact_person_name.trim(),
        contact_designation: data.contact_designation.trim(),
        contact_person_email: session.user.email,
        contact_person_phone: data.contact_person_phone.trim(),
        departments: data.departments || [],
        research_domains: data.research_domains || [],
        active_scholars_count: 0,
        active_internships_count: 0,
        created_at: now,
        updated_at: now,
      };
      db.institutions.push(savedInstitution);
    }

    // Ensure owner membership exists
    const existingMember = db.institution_members.find(
      (m) => m.institution_id === savedInstitution.id && m.profile_id === session.user.id
    );
    if (!existingMember) {
      db.institution_members.push({
        id: `imem-${crypto.randomUUID().slice(0, 8)}`,
        institution_id: savedInstitution.id,
        profile_id: session.user.id,
        role: "owner",
        department: "Administration",
        title: data.contact_designation.trim() || "Primary Account Owner",
        is_active: true,
        joined_at: now,
        created_at: now,
      });
    }

    // Update profile
    userRecord.full_name = data.institution_name.trim();
    userRecord.phone = data.contact_person_phone.trim();
    userRecord.country = data.country.trim();
    userRecord.state = data.state.trim();
    userRecord.city = data.city.trim();
    userRecord.onboarding_completed = true;
    userRecord.updated_at = now;

    // Notify Admins for institutional verification review
    if (savedInstitution.verification_status === "pending") {
      const admins = db.profiles.filter((p) => p.role === "admin" && p.status === "active");
      for (const admin of admins) {
        createNotification(db, {
          recipient_profile_id: admin.id,
          title: "Institution Verification Request",
          message: `${savedInstitution.name} (${savedInstitution.type}) submitted institutional verification details.`,
          type: "warning",
          link_url: "/admin?section=institutions",
        });
      }
    }

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: savedInstitution.name,
      actor_role: "institution",
      action: "Completed Institutional Onboarding",
      entity_type: "institutions",
      entity_id: savedInstitution.id,
      details: `Updated institutional profile for ${savedInstitution.name} (${savedInstitution.type}).`,
    });

    writeDb(db);

    return NextResponse.json({
      success: true,
      institution: savedInstitution,
      redirectUrl: "/dashboard/institution",
    });
  } catch (err) {
    console.error("Institution onboarding error:", err);
    return NextResponse.json(
      { error: "Failed to save institutional profile." },
      { status: 500 }
    );
  }
}
