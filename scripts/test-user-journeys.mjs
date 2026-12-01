import { readFileSync } from "fs";
import { resolve } from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ENV_PATH = resolve(".env.local");

// Load admin credentials securely
let envAdminEmail = "admin@starsky.edu";
let envAdminPassword = "";
try {
  const envContent = readFileSync(ENV_PATH, "utf-8");
  envAdminEmail = envContent.match(/STARSKY_ADMIN_EMAIL=(.*)/)?.[1]?.trim() || "admin@starsky.edu";
  envAdminPassword = envContent.match(/STARSKY_ADMIN_PASSWORD=(.*)/)?.[1]?.trim() || "";
} catch {
  // Fallback
}

let totalSteps = 0;
let passedSteps = 0;
let failedSteps = 0;

function assert(condition, message) {
  totalSteps++;
  if (condition) {
    passedSteps++;
    console.log(`  [PASS] ${message}`);
  } else {
    failedSteps++;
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

async function runUserJourneys() {
  console.log("=================================================");
  console.log("      STARSKY END-TO-END USER JOURNEY AUDIT      ");
  console.log("=================================================\n");

  // =========================================================
  // JOURNEY 1: Student End-to-End Flow
  // =========================================================
  console.log("--- 1. STUDENT JOURNEY ---");
  {
    // 1.1 Login as student
    const studentRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "aarav.sharma@nitk.edu.in", password: "Student@2026" }),
    });
    assert(studentRes.status === 200, "1.1 Student logged in successfully");
    const studentCookie = extractCookieHeader(studentRes);

    // 1.2 Browse taxonomy and discover opportunities via public discovery API
    const publicRes = await fetch(`${BASE_URL}/api/public`, {
      headers: { Cookie: studentCookie },
    });
    assert(publicRes.status === 200, "1.2 Student browsed academic domains and specializations");
    const publicData = await publicRes.json();
    assert(Array.isArray(publicData.domains) && publicData.domains.length === 9, "1.2 Academic domains returned (9 domains)");
    assert(Array.isArray(publicData.internships) && publicData.internships.length > 0, "1.3 Student discovered research internship opportunities");

    // 1.4 View application status
    const appsRes = await fetch(`${BASE_URL}/api/applications`, {
      headers: { Cookie: studentCookie },
    });
    assert(appsRes.status === 200, "1.4 Student viewed their application portfolio");

    // 1.5 Access Research Passport
    const passportRes = await fetch(`${BASE_URL}/api/passport?slug=aarav-sharma`);
    assert(passportRes.status === 200, "1.5 Student accessed their public Research Passport");

    // 1.6 View assigned milestones
    const mileRes = await fetch(`${BASE_URL}/api/milestones`, {
      headers: { Cookie: studentCookie },
    });
    assert(mileRes.status === 200, "1.6 Student retrieved active project milestones");
    const mileData = await mileRes.json();
    assert(Array.isArray(mileData.milestones), "1.6 Milestones array returned for student");
  }

  // =========================================================
  // JOURNEY 2: Scholar End-to-End Flow
  // =========================================================
  console.log("\n--- 2. SCHOLAR JOURNEY ---");
  {
    // 2.1 Login as scholar
    const scholarRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ananya.raghavan@iisc.ac.in", password: "Scholar@2026" }),
    });
    assert(scholarRes.status === 200, "2.1 Scholar logged in successfully");
    const scholarCookie = extractCookieHeader(scholarRes);

    // 2.2 Profile verification status
    const verifRes = await fetch(`${BASE_URL}/api/verification`, {
      headers: { Cookie: scholarCookie },
    });
    assert(verifRes.status === 200, "2.2 Scholar viewed verification profile and credentials");

    // 2.3 Review incoming applications
    const scholarAppsRes = await fetch(`${BASE_URL}/api/applications`, {
      headers: { Cookie: scholarCookie },
    });
    assert(scholarAppsRes.status === 200, "2.3 Scholar reviewed candidate applications");

    // 2.4 View own research passport
    const passRes = await fetch(`${BASE_URL}/api/passport?slug=ananya-raghavan`);
    assert(passRes.status === 200, "2.4 Scholar viewed Research Passport with audited badges");

    // 2.5 Access milestones oversight
    const scholarMileRes = await fetch(`${BASE_URL}/api/milestones`, {
      headers: { Cookie: scholarCookie },
    });
    assert(scholarMileRes.status === 200, "2.5 Scholar viewed supervised project milestones");
  }

  // =========================================================
  // JOURNEY 3: Institution End-to-End Flow
  // =========================================================
  console.log("\n--- 3. INSTITUTION JOURNEY ---");
  {
    // 3.1 View Institutional landing page
    const pageRes = await fetch(`${BASE_URL}/institutions`);
    assert(pageRes.status === 200, "3.1 Institution accessed landing portal");

    // 3.2 Submit partnership consultation inquiry
    const enquiryRes = await fetch(`${BASE_URL}/api/institutions/enquiry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        institution_name: "Indian Institute of Science Education and Research",
        institution_type: "Institute of National Importance",
        country: "India",
        representative_name: "Dr. Arvind Kumar",
        representative_email: "dean.research@iiser.ac.in",
        representative_phone: "+91 9876543210",
        representative_designation: "Dean of Research & Development",
        estimated_students_scholars: "500+",
        areas_of_interest: ["Physical Sciences & Quantum", "Life Sciences & Clinical Medicine"],
        message: "Automated test inquiry exploring institutional onboarding for doctoral fellows.",
      }),
    });
    assert(enquiryRes.status === 200, "3.2 Institution submitted partnership consultation inquiry");
    const enquiryData = await enquiryRes.json();
    assert(enquiryData.success === true, "3.2 Partnership inquiry logged successfully");

    // 3.3 Access institutional portal dashboard
    const instDashRes = await fetch(`${BASE_URL}/dashboard/institution`);
    assert(instDashRes.status === 200, "3.3 Institution accessed Institutional Analytics Portal");
  }

  // =========================================================
  // JOURNEY 4: Administrator End-to-End Flow
  // =========================================================
  console.log("\n--- 4. ADMINISTRATOR JOURNEY ---");
  {
    // 4.1 Admin login
    const adminRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: envAdminEmail, password: envAdminPassword }),
    });
    assert(adminRes.status === 200, "4.1 Administrator logged in successfully");
    const adminCookie = extractCookieHeader(adminRes);

    // 4.2 Review and approve scholar verification
    const adminVerifsRes = await fetch(`${BASE_URL}/api/admin/verifications`, {
      headers: { Cookie: adminCookie },
    });
    assert(adminVerifsRes.status === 200, "4.2 Admin reviewed verification queue");

    // 4.3 Review institutional inquiries
    const adminInquiriesRes = await fetch(`${BASE_URL}/api/institutions/enquiry`, {
      headers: { Cookie: adminCookie },
    });
    assert(adminInquiriesRes.status === 200, "4.3 Admin reviewed institutional partnership inquiries");

    // 4.4 Manage taxonomy and view audit logs
    const adminMainRes = await fetch(`${BASE_URL}/api/admin`, {
      headers: { Cookie: adminCookie },
    });
    assert(adminMainRes.status === 200, "4.4 Admin fetched taxonomy and system audit logs");
    const adminData = await adminMainRes.json();
    assert(Array.isArray(adminData.activityLogs), "4.4 Activity audit logs verified");
  }

  console.log("\n=================================================");
  console.log(`USER JOURNEYS AUDIT: ${passedSteps}/${totalSteps} Steps Passed (${failedSteps} Failed)`);
  console.log("=================================================");

  if (failedSteps > 0) process.exit(1);
}

runUserJourneys().catch((e) => {
  console.error("User journey audit error:", e);
  process.exit(1);
});
