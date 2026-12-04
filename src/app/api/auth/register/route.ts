import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { registerSchema } from "@/lib/validations";
import {
  createNotification,
  hashPassword,
  invalidateDbCache,
  logActivity,
  readDb,
  sanitizeProfile,
  writeDb,
} from "@/lib/db";
import { createSignedToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { Profile } from "@/types/database";
import { getSupabaseServiceClient, isSupabaseConfigured } from "@/lib/supabase";
import { isPostgresAuthoritative } from "@/lib/supabase-sync";

const SUPABASE_SYNC_TIMEOUT_MS = 2500;

async function syncRegistrationToSupabase(
  newProfile: Profile,
  rawPassword: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabaseAdmin = getSupabaseServiceClient();
  if (!supabaseAdmin) return;

  const task = (async () => {
    const { data: authUser, error: authErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: newProfile.email,
        password: rawPassword,
        email_confirm: true,
        user_metadata: {
          full_name: newProfile.full_name,
          role: newProfile.role,
          profile_id: newProfile.id,
        },
      });

    if (!authErr && authUser?.user) {
      // Parallelize independent profile and role upserts instead of sequential awaits
      const [profileRes, roleRes] = await Promise.all([
        supabaseAdmin.from("profiles").upsert(
          {
            id: newProfile.id,
            email: newProfile.email,
            full_name: newProfile.full_name,
            avatar_url: newProfile.avatar_url,
            phone: newProfile.phone,
            country: newProfile.country,
            state: newProfile.state,
            city: newProfile.city,
            role: newProfile.role,
            status: newProfile.status,
            email_verified: newProfile.email_verified,
            onboarding_completed: newProfile.onboarding_completed,
            created_at: newProfile.created_at,
            updated_at: newProfile.updated_at,
          },
          { onConflict: "id" }
        ),
        supabaseAdmin.from("user_roles").upsert(
          {
            id: `role-${newProfile.id}`,
            user_id: newProfile.id,
            role: newProfile.role,
            granted_at: newProfile.created_at,
          },
          { onConflict: "id" }
        ),
      ]);

      // Compensation: if authoritative Postgres upsert fails, clean up orphan Auth user
      if ((profileRes.error || roleRes.error) && isPostgresAuthoritative()) {
        await supabaseAdmin.auth.admin.deleteUser(authUser.user.id).catch(() => {});
        throw new Error(
          profileRes.error?.message || roleRes.error?.message || "Supabase profile persistence failed."
        );
      }
    }
  })();

  const timeout = new Promise<void>((_, reject) => {
    setTimeout(
      () => reject(new Error(`Supabase sync exceeded ${SUPABASE_SYNC_TIMEOUT_MS}ms`)),
      SUPABASE_SYNC_TIMEOUT_MS
    );
  });

  await Promise.race([task, timeout]);
}

export async function POST(req: NextRequest) {
  const tStart = performance.now();
  try {
    const body = await req.json();

    // Security Gate: Strict prevention of self-assigned administrative role
    if (body.role === "admin" || (body as Record<string, unknown>).is_admin) {
      return NextResponse.json(
        { error: "Self-assignment of administrative privileges is forbidden." },
        { status: 403 }
      );
    }

    const parsed = registerSchema.safeParse(body);
    const tValidate = performance.now();
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Additional defense against role tampering
    if (
      data.role !== "student" &&
      data.role !== "scholar" &&
      data.role !== "faculty" &&
      data.role !== "institution"
    ) {
      return NextResponse.json(
        { error: "Invalid role selected for registration." },
        { status: 400 }
      );
    }

    const db = readDb();
    const tDbRead = performance.now();

    // Check platform registration settings
    if (!db.website_settings.allow_registrations) {
      return NextResponse.json(
        { error: "New registrations are currently disabled by the administrator." },
        { status: 403 }
      );
    }
    if (data.role === "student" && !db.website_settings.allow_student_registrations) {
      return NextResponse.json(
        { error: "Student registrations are currently paused." },
        { status: 403 }
      );
    }
    if (data.role === "scholar" && !db.website_settings.allow_scholar_registrations) {
      return NextResponse.json(
        { error: "PhD Scholar registrations are currently paused." },
        { status: 403 }
      );
    }

    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = db.profiles.find(
      (p) => p.email.toLowerCase() === normalizedEmail && !p.deleted_at
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const profileId = `usr-${data.role}-${crypto.randomUUID().slice(0, 8)}`;

    const newProfile: Profile = {
      id: profileId,
      email: data.email.trim(),
      password_hash: hashPassword(data.password),
      full_name: data.full_name.trim(),
      avatar_url:
        data.role === "institution"
          ? "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=400&q=80"
          : data.role === "faculty"
          ? "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"
          : data.role === "scholar"
          ? "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"
          : "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80",
      phone: data.phone.trim(),
      country: data.country.trim(),
      state: data.state.trim(),
      city: data.city.trim(),
      role: data.role,
      status: "active",
      email_verified: true,
      onboarding_completed: false,
      created_at: now,
      updated_at: now,
    };

    // If PostgreSQL is explicitly authoritative, await parallelized sync before proceeding;
    // otherwise sync asynchronously in background so slow/unreachable remote Supabase never stalls registration.
    if (isPostgresAuthoritative()) {
      await syncRegistrationToSupabase(newProfile, data.password);
    } else if (isSupabaseConfigured()) {
      void syncRegistrationToSupabase(newProfile, data.password).catch(() => {
        // Non-fatal background sync warning (never log PII or credentials)
      });
    }

    // Atomic in-memory mutation with rollback on write failure
    try {
      db.profiles.push(newProfile);

      // Pre-create initial Institution record and owner membership when registering as Institution
      if (data.role === "institution") {
        db.institutions = db.institutions || [];
        db.institution_members = db.institution_members || [];
        const existingInst = db.institutions.find(
          (i) =>
            i.owner_profile_id === profileId ||
            i.contact_person_email.toLowerCase() === normalizedEmail
        );

        let instId = existingInst?.id;
        if (!existingInst) {
          const emailDomain = data.email.trim().split("@")[1] || "institution.edu";
          const baseSlug = data.full_name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
          const uniqueSuffix = crypto.randomUUID().slice(0, 6);
          instId = `inst-${uniqueSuffix}`;
          const code =
            (data.full_name
              .trim()
              .replace(/[^A-Za-z]/g, "")
              .slice(0, 4)
              .toUpperCase() || "INST") + uniqueSuffix.slice(0, 2).toUpperCase();

          db.institutions.push({
            id: instId,
            owner_profile_id: profileId,
            name: data.full_name.trim(),
            slug: `${baseSlug}-${uniqueSuffix}`,
            code,
            type:
              (data.institution_type as
                | "University"
                | "Research Institute"
                | "College"
                | "Corporate Lab"
                | "Research Organization") || "University",
            country: data.country.trim(),
            state: data.state.trim(),
            city: data.city.trim(),
            website_url: data.website_url?.trim() || "",
            description: "",
            domain_email_suffix: emailDomain,
            accreditation: "Pending Verification",
            verification_status: "pending",
            tier: "Standard",
            contact_person_name: data.contact_person_name?.trim() || data.full_name.trim(),
            contact_designation:
              data.contact_designation?.trim() || "Institutional Administrator",
            contact_person_email: data.email.trim(),
            contact_person_phone: data.phone.trim(),
            departments: [],
            research_domains: [],
            active_scholars_count: 0,
            active_internships_count: 0,
            created_at: now,
            updated_at: now,
          });
        }

        // Duplicate-safe owner membership creation
        const hasMembership = db.institution_members.some(
          (m) => m.institution_id === instId && m.profile_id === profileId
        );
        if (instId && !hasMembership) {
          db.institution_members.push({
            id: `imem-${crypto.randomUUID().slice(0, 8)}`,
            institution_id: instId,
            profile_id: profileId,
            role: "owner",
            department: "Administration",
            title: data.contact_designation?.trim() || "Primary Account Owner",
            is_active: true,
            joined_at: now,
            created_at: now,
          });
        }
      }

      const roleLabel =
        data.role === "institution"
          ? "Institution"
          : data.role === "faculty"
          ? "Faculty / Professor"
          : data.role === "scholar"
          ? "PhD Scholar"
          : "Student";

      createNotification(db, {
        recipient_profile_id: profileId,
        title: "Welcome to STARSKY!",
        message:
          data.role === "institution"
            ? "Complete your Institutional profile to publish research opportunities and manage team members."
            : data.role === "faculty"
            ? "Complete your Faculty research profile to publish opportunities for students and PhD scholars."
            : data.role === "scholar"
            ? "Complete your PhD Scholar research profile to publish internships and mentor students."
            : "Complete your Student academic profile to explore researchers and apply for internships.",
        type: "info",
        link_url:
          data.role === "institution"
            ? "/onboarding/institution"
            : data.role === "faculty"
            ? "/onboarding/faculty"
            : data.role === "scholar"
            ? "/onboarding/scholar"
            : "/onboarding/student",
      });

      if (data.role === "scholar" || data.role === "faculty" || data.role === "institution") {
        const admins = db.profiles.filter((p) => p.role === "admin" && p.status === "active");
        for (const admin of admins) {
          createNotification(db, {
            recipient_profile_id: admin.id,
            title: `New ${roleLabel} Registration`,
            message: `${newProfile.full_name} (${newProfile.email}) registered as ${roleLabel}.`,
            type: "warning",
            link_url: data.role === "institution" ? "/admin?section=institutions" : "/admin/scholars",
          });
        }
      }

      logActivity(db, {
        actor_profile_id: profileId,
        actor_name: newProfile.full_name,
        actor_role: newProfile.role,
        action: `Registered as ${roleLabel}`,
        entity_type: "profiles",
        entity_id: profileId,
        details: `New ${newProfile.role} account created (${newProfile.email}).`,
      });

      writeDb(db);
    } catch (writeErr) {
      // Rollback in-memory cache so partial mutations never leak
      invalidateDbCache();
      throw writeErr;
    }

    const tWrite = performance.now();
    const token = createSignedToken(profileId, newProfile.role);
    const redirectUrl =
      newProfile.role === "institution"
        ? "/onboarding/institution"
        : newProfile.role === "faculty"
        ? "/onboarding/faculty"
        : newProfile.role === "scholar"
        ? "/onboarding/scholar"
        : "/onboarding/student";

    const timingHeader = `validate=${(tValidate - tStart).toFixed(1)}ms, dbRead=${(
      tDbRead - tValidate
    ).toFixed(1)}ms, write=${(tWrite - tDbRead).toFixed(1)}ms, total=${(
      performance.now() - tStart
    ).toFixed(1)}ms`;

    const res = NextResponse.json(
      {
        user: sanitizeProfile(newProfile),
        redirectUrl,
      },
      {
        headers: {
          "X-Starsky-Timing": timingHeader,
        },
      }
    );

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error("[STARSKY Register Error]", err instanceof Error ? err.message : "Unexpected error");
    return NextResponse.json(
      { error: "An unexpected error occurred during registration." },
      { status: 500 }
    );
  }
}
