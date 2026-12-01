import { readFileSync } from "fs";
import { resolve } from "path";

// Uses Node.js 18+ native global fetch and getSetCookie()
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ENV_PATH = resolve(".env.local");

// Load admin credentials securely without logging values
let envAdminEmail = "admin@starsky.edu";
let envAdminPassword = "";
try {
  const envContent = readFileSync(ENV_PATH, "utf-8");
  envAdminEmail = envContent.match(/STARSKY_ADMIN_EMAIL=(.*)/)?.[1]?.trim() || "admin@starsky.edu";
  envAdminPassword = envContent.match(/STARSKY_ADMIN_PASSWORD=(.*)/)?.[1]?.trim() || "";
} catch {
  // Fallback
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${message}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] ${message}`);
  }
}

function extractCookieHeader(res) {
  if (typeof res.headers.getSetCookie === "function") {
    return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  }
  const raw = res.headers.get("set-cookie") || "";
  return raw.split(";")[0];
}

async function runSecurityAudit() {
  console.log("=================================================");
  console.log("   STARSKY COMPREHENSIVE SECURITY AUDIT SUITE    ");
  console.log("=================================================\n");

  // 1. Unauthenticated Route Protection
  console.log("--- 1. Unauthenticated Route Protection ---");
  {
    const resAdmin = await fetch(`${BASE_URL}/api/admin`);
    assert(
      resAdmin.status === 401 || resAdmin.status === 403,
      `GET /api/admin rejected unauthenticated request with status ${resAdmin.status}`
    );

    const resAdminVerif = await fetch(`${BASE_URL}/api/admin/verifications`);
    assert(
      resAdminVerif.status === 401 || resAdminVerif.status === 403,
      `GET /api/admin/verifications rejected unauthenticated request with status ${resAdminVerif.status}`
    );

    const resMilestones = await fetch(`${BASE_URL}/api/milestones`);
    assert(
      resMilestones.status === 401,
      `GET /api/milestones rejected unauthenticated request with status ${resMilestones.status}`
    );

    const resVerif = await fetch(`${BASE_URL}/api/verification`);
    assert(
      resVerif.status === 401,
      `GET /api/verification rejected unauthenticated request with status ${resVerif.status}`
    );

    const resUpload = await fetch(`${BASE_URL}/api/upload`, { method: "POST" });
    assert(
      resUpload.status === 401,
      `POST /api/upload rejected unauthenticated request with status ${resUpload.status}`
    );
  }

  // 2. Public Endpoints Availability
  console.log("\n--- 2. Public Endpoints Availability ---");
  {
    const resPassport = await fetch(`${BASE_URL}/api/passport?id=ananya-raghavan`);
    assert(resPassport.status === 200, "Public passport for ananya-raghavan returns 200 OK");
    const passData = await resPassport.json();
    assert(passData.success === true, "Public passport returned success: true");
    assert(Boolean(passData.passport), "Passport object is populated");

    const resInst = await fetch(`${BASE_URL}/api/institutions`);
    assert(resInst.status === 200, "Public /api/institutions returns 200 OK");

    const resKnowledge = await fetch(`${BASE_URL}/api/knowledge`);
    assert(resKnowledge.status === 200, "Public /api/knowledge returns 200 OK");
  }

  // 3. Admin Authentication and Authorization with Cookies
  console.log("\n--- 3. Admin Authentication & Privilege Verification ---");
  {
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: envAdminEmail,
        password: envAdminPassword,
      }),
    });

    assert(adminLoginRes.status === 200, "Admin login succeeded with 200 OK");
    const cookieHeader = extractCookieHeader(adminLoginRes);

    // Verify authorized access
    const resAdminAuthed = await fetch(`${BASE_URL}/api/admin`, {
      headers: { Cookie: cookieHeader },
    });
    assert(resAdminAuthed.status === 200, "Authenticated admin accessed /api/admin with 200 OK");
    const adminData = await resAdminAuthed.json();
    assert(Boolean(adminData.overview), "Admin dashboard overview data returned");
    assert(Array.isArray(adminData.students), "Admin can view students collection");
    assert(Array.isArray(adminData.scholars), "Admin can view scholars collection");
    assert(Array.isArray(adminData.researcherVerifications), "Admin can view researcher verifications");

    // Verify Admin Verifications endpoint
    const resAdminVerifAuthed = await fetch(`${BASE_URL}/api/admin/verifications`, {
      headers: { Cookie: cookieHeader },
    });
    assert(resAdminVerifAuthed.status === 200, "Authenticated admin accessed /api/admin/verifications with 200 OK");
  }

  // 4. Student Authentication & Boundary Isolation
  console.log("\n--- 4. Student Authentication & Boundary Isolation ---");
  {
    const studentLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "aarav.sharma@nitk.edu.in",
        password: "Student@2026",
      }),
    });

    assert(studentLoginRes.status === 200, "Student login succeeded with 200 OK");
    const studentCookieHeader = extractCookieHeader(studentLoginRes);

    // Student attempting to access /api/admin -> MUST BE 403
    const resStudentToAdmin = await fetch(`${BASE_URL}/api/admin`, {
      headers: { Cookie: studentCookieHeader },
    });
    assert(
      resStudentToAdmin.status === 403,
      `Student access to /api/admin blocked with 403 Forbidden (got ${resStudentToAdmin.status})`
    );

    // Student attempting to access /api/admin/verifications -> MUST BE 401
    const resStudentToAdminVerif = await fetch(`${BASE_URL}/api/admin/verifications`, {
      headers: { Cookie: studentCookieHeader },
    });
    assert(
      resStudentToAdminVerif.status === 401 || resStudentToAdminVerif.status === 403,
      `Student access to /api/admin/verifications blocked with 401/403 (got ${resStudentToAdminVerif.status})`
    );

    // Student attempting to submit researcher verification -> MUST BE 403
    const resStudentSubmitVerif = await fetch(`${BASE_URL}/api/verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: studentCookieHeader },
      body: JSON.stringify({
        category: "institution",
        document_type: "ID Card",
        document_name: "student_id.pdf",
        document_url: "https://example.com/fake.pdf",
      }),
    });
    assert(
      resStudentSubmitVerif.status === 403,
      `Student submitting researcher verification blocked with 403 Forbidden (got ${resStudentSubmitVerif.status})`
    );

    // Student attempting to approve a milestone -> MUST BE 403
    const resStudentApproveMilestone = await fetch(`${BASE_URL}/api/milestones`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: studentCookieHeader },
      body: JSON.stringify({
        milestone_id: "mile-1",
        action: "approve",
        feedback: "Hacked approval",
      }),
    });
    assert(
      resStudentApproveMilestone.status === 403,
      `Student attempting to approve a milestone blocked with 403 Forbidden (got ${resStudentApproveMilestone.status})`
    );
  }

  // 5. Scholar Authentication & Privilege Enforcement
  console.log("\n--- 5. Scholar Authentication & Privilege Enforcement ---");
  {
    const scholarLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ananya.raghavan@iisc.ac.in",
        password: "Scholar@2026",
      }),
    });

    assert(scholarLoginRes.status === 200, "Scholar login succeeded with 200 OK");
    const scholarCookieHeader = extractCookieHeader(scholarLoginRes);

    // Scholar attempting to access /api/admin -> MUST BE 403
    const resScholarToAdmin = await fetch(`${BASE_URL}/api/admin`, {
      headers: { Cookie: scholarCookieHeader },
    });
    assert(
      resScholarToAdmin.status === 403,
      `Scholar access to /api/admin blocked with 403 Forbidden (got ${resScholarToAdmin.status})`
    );

    // Scholar attempting to access /api/admin/verifications -> MUST BE 401
    const resScholarToAdminVerif = await fetch(`${BASE_URL}/api/admin/verifications`, {
      headers: { Cookie: scholarCookieHeader },
    });
    assert(
      resScholarToAdminVerif.status === 401 || resScholarToAdminVerif.status === 403,
      `Scholar access to /api/admin/verifications blocked with 401/403 (got ${resScholarToAdminVerif.status})`
    );

    // Scholar accessing their own verification records -> 200
    const resScholarVerif = await fetch(`${BASE_URL}/api/verification`, {
      headers: { Cookie: scholarCookieHeader },
    });
    assert(
      resScholarVerif.status === 200,
      `Scholar accessed their own verification status with 200 OK`
    );

    // Scholar attempting to approve their own verification through admin API -> 401
    const resScholarAdminApprove = await fetch(`${BASE_URL}/api/admin/verifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: scholarCookieHeader },
      body: JSON.stringify({
        verification_id: "verif-1",
        action: "approve",
      }),
    });
    assert(
      resScholarAdminApprove.status === 401 || resScholarAdminApprove.status === 403,
      `Scholar self-approving verification rejected with 401/403 (got ${resScholarAdminApprove.status})`
    );
  }

  // 6. Passport Privacy & Access Controls
  console.log("\n--- 6. Passport Privacy & Access Controls ---");
  {
    // Check registered-only passport access
    // Look up any passport with registered_only or test privacy handling
    const resPublic = await fetch(`${BASE_URL}/api/passport?id=ananya-raghavan`);
    const pubData = await resPublic.json();
    assert(pubData.passport.visibility === "public", "Sample passport visibility is correctly public");

    // Test invalid lookup key
    const resNotFound = await fetch(`${BASE_URL}/api/passport?id=nonexistent-user-slug-99999`);
    assert(resNotFound.status === 404, "Non-existent passport returns 404 Not Found");
  }

  console.log("\n=================================================");
  console.log(`SECURITY AUDIT SUMMARY:`);
  console.log(`  Total Invariant Tests: ${totalTests}`);
  console.log(`  Passed: ${passedTests}`);
  console.log(`  Failed: ${failedTests}`);
  console.log("=================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runSecurityAudit().catch((err) => {
  console.error("Security audit execution error:", err);
  process.exit(1);
});
