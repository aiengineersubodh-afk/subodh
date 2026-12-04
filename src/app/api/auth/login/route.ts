import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validations";
import { hashPassword, logActivity, readDb, sanitizeProfile, writeDb } from "@/lib/db";
import { createSignedToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { ensureAdminBootstrapped, syncAdminToSupabaseAuth } from "@/lib/admin-bootstrap";

const SUPABASE_AUTH_TIMEOUT_MS = 2000;

export async function POST(req: NextRequest) {
  const tStart = performance.now();
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    const tValidate = performance.now();
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login credentials." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const isAdminPortal = Boolean(body.adminPortal);
    const normalizedEmail = email.trim().toLowerCase();

    const db = readDb();
    let profile = db.profiles.find(
      (p) => p.email.toLowerCase() === normalizedEmail && !p.deleted_at
    );

    let authPassed = false;

    // 1. Check environment-configured Admin credentials bootstrap & authentication
    const envAdminEmail = process.env.STARSKY_ADMIN_EMAIL?.trim();
    const envAdminPassword = process.env.STARSKY_ADMIN_PASSWORD?.trim();

    if (
      envAdminEmail &&
      envAdminPassword &&
      normalizedEmail === envAdminEmail.toLowerCase() &&
      (password === envAdminPassword || password.trim() === envAdminPassword)
    ) {
      if (ensureAdminBootstrapped(db)) {
        writeDb(db);
      }

      profile =
        db.profiles.find(
          (p) => p.email.toLowerCase() === envAdminEmail.toLowerCase() && !p.deleted_at
        ) || db.profiles.find((p) => p.role === "admin" && !p.deleted_at);

      if (profile) {
        authPassed = true;

        if (isSupabaseConfigured()) {
          void syncAdminToSupabaseAuth(
            envAdminEmail,
            envAdminPassword,
            profile.id,
            profile.full_name
          ).catch(() => {});
        }
      }
    }

    // Fail fast if no account exists — avoid wasting a remote Supabase call for unknown emails
    if (!profile) {
      return NextResponse.json(
        {
          error:
            "We couldn't find an account matching those details. Please check your email or create a new STARSKY account.",
          code: "ACCOUNT_NOT_FOUND",
          accountNotFound: true,
        },
        { status: 404 }
      );
    }

    // 2. Local HMAC-SHA256 Password Verification FIRST (<0.1ms)
    if (!authPassed && profile.password_hash === hashPassword(password)) {
      authPassed = true;
    }

    // 3. Fallback to Supabase Auth ONLY if local hash did not match (with strict 2s timeout)
    if (!authPassed && isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          const authPromise = supabase.auth.signInWithPassword({ email, password });
          const timeoutPromise = new Promise<{ error: Error }>((resolve) => {
            setTimeout(() => resolve({ error: new Error("timeout") }), SUPABASE_AUTH_TIMEOUT_MS);
          });
          const result = (await Promise.race([authPromise, timeoutPromise])) as {
            error?: unknown;
          };
          if (!result?.error) {
            authPassed = true;
          }
        } catch {
          // Local verification already rejected
        }
      }
    }

    const tAuth = performance.now();

    if (!authPassed) {
      return NextResponse.json(
        { error: "Invalid email or password. Please check your credentials." },
        { status: 401 }
      );
    }

    if (profile.status === "suspended") {
      return NextResponse.json(
        { error: "Your account has been suspended by the platform administrator." },
        { status: 403 }
      );
    }

    if (profile.status === "inactive") {
      return NextResponse.json(
        { error: "Your account is currently deactivated. Please contact support." },
        { status: 403 }
      );
    }

    if (isAdminPortal && profile.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized administrators can sign in through the Admin Portal." },
        { status: 403 }
      );
    }

    logActivity(db, {
      actor_profile_id: profile.id,
      actor_name: profile.full_name,
      actor_role: profile.role,
      action: "User Login",
      entity_type: "profiles",
      entity_id: profile.id,
      details: `${profile.full_name} (${profile.role}) signed in.`,
    });
    writeDb(db);
    const tWrite = performance.now();

    const token = createSignedToken(profile.id, profile.role);
    const requestedRedirect =
      body.redirect &&
      typeof body.redirect === "string" &&
      body.redirect.startsWith("/") &&
      !body.redirect.startsWith("//")
        ? body.redirect
        : null;

    let defaultDashboardUrl = "/dashboard/student";
    if (profile.role === "admin") {
      defaultDashboardUrl = "/admin";
    } else if (profile.role === "institution") {
      defaultDashboardUrl = profile.onboarding_completed
        ? "/dashboard/institution"
        : "/onboarding/institution";
    } else if (profile.role === "faculty") {
      defaultDashboardUrl = profile.onboarding_completed
        ? "/dashboard/faculty"
        : "/onboarding/faculty";
    } else if (profile.role === "scholar") {
      defaultDashboardUrl = profile.onboarding_completed
        ? "/dashboard/scholar"
        : "/onboarding/scholar";
    } else {
      defaultDashboardUrl = profile.onboarding_completed
        ? "/dashboard/student"
        : "/onboarding/student";
    }

    let redirectUrl = defaultDashboardUrl;
    if (requestedRedirect) {
      const isTargetingAdmin =
        requestedRedirect.startsWith("/admin") && requestedRedirect !== "/admin/login";
      const isTargetingInstitution = requestedRedirect.startsWith("/dashboard/institution");
      const isTargetingFaculty = requestedRedirect.startsWith("/dashboard/faculty");
      const isTargetingScholar = requestedRedirect.startsWith("/dashboard/scholar");
      const isTargetingStudent = requestedRedirect.startsWith("/dashboard/student");

      if (isTargetingAdmin) {
        redirectUrl = profile.role === "admin" ? requestedRedirect : defaultDashboardUrl;
      } else if (isTargetingInstitution) {
        redirectUrl =
          profile.role === "institution" || profile.role === "admin"
            ? requestedRedirect
            : defaultDashboardUrl;
      } else if (isTargetingFaculty) {
        redirectUrl = profile.role === "faculty" ? requestedRedirect : defaultDashboardUrl;
      } else if (isTargetingScholar) {
        redirectUrl = profile.role === "scholar" ? requestedRedirect : defaultDashboardUrl;
      } else if (isTargetingStudent) {
        redirectUrl = profile.role === "student" ? requestedRedirect : defaultDashboardUrl;
      } else {
        redirectUrl = requestedRedirect;
      }
    }

    const rememberMe = Boolean(parsed.data.remember_me);
    const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;

    const timingHeader = `validate=${(tValidate - tStart).toFixed(1)}ms, auth=${(
      tAuth - tValidate
    ).toFixed(1)}ms, write=${(tWrite - tAuth).toFixed(1)}ms, total=${(
      performance.now() - tStart
    ).toFixed(1)}ms`;

    const res = NextResponse.json(
      {
        user: sanitizeProfile(profile),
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
      maxAge,
    });

    return res;
  } catch (err) {
    console.error("[STARSKY Login Error]", err instanceof Error ? err.message : "Unexpected error");
    return NextResponse.json(
      { error: "An unexpected server error occurred during login." },
      { status: 500 }
    );
  }
}
