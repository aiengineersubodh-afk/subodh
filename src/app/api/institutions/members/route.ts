import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionContext } from "@/lib/auth";
import { createNotification, logActivity, readDb, sanitizeProfile, writeDb } from "@/lib/db";
import { InstitutionRole } from "@/types/database";

function resolveUserInstitution(db: ReturnType<typeof readDb>, userId: string, email: string) {
  const membership = (db.institution_members || []).find(
    (m) => m.profile_id === userId && m.is_active
  );
  const institution = (db.institutions || []).find(
    (i) =>
      i.owner_profile_id === userId ||
      (membership && i.id === membership.institution_id) ||
      i.contact_person_email.toLowerCase() === email.toLowerCase()
  );
  const isOwner = Boolean(
    institution &&
      (institution.owner_profile_id === userId ||
        (membership && membership.institution_id === institution.id && membership.role === "owner"))
  );
  return { institution, membership, isOwner };
}

export async function GET() {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = readDb();
  const { institution, membership, isOwner } = resolveUserInstitution(
    db,
    session.user.id,
    session.user.email
  );

  if (!institution && session.user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: No associated institution found." },
      { status: 403 }
    );
  }

  if (!institution) {
    return NextResponse.json({ members: [], isOwner: true });
  }

  const members = (db.institution_members || [])
    .filter((m) => m.institution_id === institution.id)
    .map((m) => {
      const profile = db.profiles.find((p) => p.id === m.profile_id);
      return {
        ...m,
        profile: profile ? sanitizeProfile(profile) : null,
      };
    });

  return NextResponse.json({
    success: true,
    institutionId: institution.id,
    isOwner: isOwner || session.user.role === "admin",
    currentMemberRole: membership?.role || (isOwner ? "owner" : null),
    members,
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = readDb();
    const { institution, isOwner } = resolveUserInstitution(
      db,
      session.user.id,
      session.user.email
    );

    if (!institution || (!isOwner && session.user.role !== "admin")) {
      return NextResponse.json(
        { error: "Forbidden: Only the institutional account owner can manage team members." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const role = (body.role || "department_coordinator") as InstitutionRole;
    const department = String(body.department || "General").trim();
    const title = String(body.title || "Authorized Coordinator").trim();

    if (!email) {
      return NextResponse.json({ error: "Member email address is required." }, { status: 400 });
    }

    const allowedRoles: InstitutionRole[] = [
      "admin",
      "department_coordinator",
      "research_supervisor",
      "read_only",
    ];
    if (!allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: "Invalid member permission role. Owner role cannot be delegated here." },
        { status: 400 }
      );
    }

    const targetProfile = db.profiles.find(
      (p) => p.email.toLowerCase() === email && !p.deleted_at
    );
    if (!targetProfile) {
      return NextResponse.json(
        {
          error:
            "No registered STARSKY account found with that email. Ask the team member to register first.",
        },
        { status: 404 }
      );
    }
    if (targetProfile.role === "admin") {
      return NextResponse.json(
        { error: "Platform administrators cannot be added as institution team members." },
        { status: 400 }
      );
    }

    db.institution_members = db.institution_members || [];
    const duplicate = db.institution_members.find(
      (m) => m.institution_id === institution.id && m.profile_id === targetProfile.id
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "This user is already a member of your institution." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const newMember = {
      id: `imem-${crypto.randomUUID().slice(0, 8)}`,
      institution_id: institution.id,
      profile_id: targetProfile.id,
      role,
      department,
      title,
      is_active: true,
      joined_at: now,
      created_at: now,
    };

    db.institution_members.push(newMember);

    createNotification(db, {
      recipient_profile_id: targetProfile.id,
      title: `Added to ${institution.name}`,
      message: `You have been authorized as '${role.replace(/_/g, " ")}' (${department}) for ${institution.name}.`,
      type: "info",
      link_url: "/dashboard/institution",
    });

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Added Institution Member",
      entity_type: "institution_members",
      entity_id: newMember.id,
      details: `Authorized ${targetProfile.full_name} (${targetProfile.email}) as ${role} at ${institution.name}.`,
    });

    writeDb(db);

    return NextResponse.json({
      success: true,
      member: { ...newMember, profile: sanitizeProfile(targetProfile) },
    });
  } catch (err) {
    console.error("Add institution member error:", err);
    return NextResponse.json({ error: "Failed to add member." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = readDb();
    const { institution, isOwner } = resolveUserInstitution(
      db,
      session.user.id,
      session.user.email
    );

    if (!institution || (!isOwner && session.user.role !== "admin")) {
      return NextResponse.json(
        { error: "Forbidden: Only the institutional account owner can modify member permissions." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { memberId, role, department, title, is_active } = body;
    if (!memberId) {
      return NextResponse.json({ error: "Member ID is required." }, { status: 400 });
    }

    const member = (db.institution_members || []).find(
      (m) => m.id === memberId && m.institution_id === institution.id
    );
    if (!member) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (member.role === "owner") {
      return NextResponse.json(
        { error: "The primary owner role cannot be downgraded or deactivated." },
        { status: 400 }
      );
    }

    if (role && ["admin", "department_coordinator", "research_supervisor", "read_only"].includes(role)) {
      member.role = role;
    }
    if (department !== undefined) member.department = String(department);
    if (title !== undefined) member.title = String(title);
    if (is_active !== undefined) member.is_active = Boolean(is_active);

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Updated Institution Member",
      entity_type: "institution_members",
      entity_id: member.id,
      details: `Updated member role to ${member.role} (Active: ${member.is_active}).`,
    });

    writeDb(db);
    return NextResponse.json({ success: true, member });
  } catch (err) {
    console.error("Update institution member error:", err);
    return NextResponse.json({ error: "Failed to update member." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = readDb();
    const { institution, isOwner } = resolveUserInstitution(
      db,
      session.user.id,
      session.user.email
    );

    if (!institution || (!isOwner && session.user.role !== "admin")) {
      return NextResponse.json(
        { error: "Forbidden: Only the institutional account owner can remove team members." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get("memberId");
    if (!memberId) {
      return NextResponse.json({ error: "Member ID is required." }, { status: 400 });
    }

    const member = (db.institution_members || []).find(
      (m) => m.id === memberId && m.institution_id === institution.id
    );
    if (!member) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (member.role === "owner") {
      return NextResponse.json(
        { error: "The primary institutional owner cannot be removed." },
        { status: 400 }
      );
    }

    db.institution_members = db.institution_members.filter((m) => m.id !== memberId);

    logActivity(db, {
      actor_profile_id: session.user.id,
      actor_name: session.user.full_name,
      actor_role: session.user.role,
      action: "Removed Institution Member",
      entity_type: "institution_members",
      entity_id: memberId,
      details: `Removed member ${memberId} from ${institution.name}.`,
    });

    writeDb(db);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Remove institution member error:", err);
    return NextResponse.json({ error: "Failed to remove member." }, { status: 500 });
  }
}
