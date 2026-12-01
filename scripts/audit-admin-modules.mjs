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

async function runAdminAudit() {
  console.log("=================================================");
  console.log("   STARSKY 18-MODULE ADMIN FUNCTIONALITY AUDIT   ");
  console.log("=================================================\n");

  // 1. Authenticate Admin
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: envAdminEmail, password: envAdminPassword }),
  });
  assert(adminLoginRes.status === 200, "Admin authentication succeeded");
  const adminCookie = extractCookieHeader(adminLoginRes);

  // 2. Fetch Complete Admin Dashboard Payload (Modules 1 - 18)
  const adminGetRes = await fetch(`${BASE_URL}/api/admin`, {
    headers: { Cookie: adminCookie },
  });
  assert(adminGetRes.status === 200, "GET /api/admin returned 200 OK");
  const data = await adminGetRes.json();

  console.log("\n--- Testing All 18 Modules Data Integrity ---");
  // Module 1: Overview & Statistics
  assert(Boolean(data.overview?.totalUsers), `Module 1: Overview (totalUsers: ${data.overview?.totalUsers})`);

  // Module 2: Student Directory
  assert(Array.isArray(data.students) && data.students.length > 0, `Module 2: Student Directory (${data.students?.length} students)`);

  // Module 3: PhD Scholar Directory
  assert(Array.isArray(data.scholars) && data.scholars.length > 0, `Module 3: Scholar Directory (${data.scholars?.length} scholars)`);

  // Module 4: Research Opportunities / Internships
  assert(Array.isArray(data.internships) && data.internships.length > 0, `Module 4: Opportunities (${data.internships?.length} listings)`);

  // Module 5: Student Applications
  assert(Array.isArray(data.applications) && data.applications.length > 0, `Module 5: Student Applications (${data.applications?.length} applications)`);

  // Module 6: Academic Taxonomy (Domains & Specializations)
  assert(Array.isArray(data.domains) && data.domains.length === 9, `Module 6: Academic Taxonomy (${data.domains?.length} domains, ${data.specializations?.length} specializations)`);

  // Module 7: Verification & Trust Approvals
  assert(Array.isArray(data.researcherVerifications) && data.researcherVerifications.length > 0, `Module 7: Researcher Verifications (${data.researcherVerifications?.length} verification requests)`);

  // Module 8: Research Passports Audit
  assert(Array.isArray(data.researchPassports) && data.researchPassports.length > 0, `Module 8: Research Passports (${data.researchPassports?.length} passports)`);

  // Module 9: Project Milestones Oversight
  assert(Array.isArray(data.projectMilestones) && data.projectMilestones.length > 0, `Module 9: Project Milestones (${data.projectMilestones?.length} milestones)`);

  // Module 10: Institutional Partner Directory
  assert(Array.isArray(data.institutions) && data.institutions.length > 0, `Module 10: Institutional Directory (${data.institutions?.length} institutions)`);

  // Module 11: Institutional Inquiries / Consultations
  assert(Array.isArray(data.partnershipEnquiries) && data.partnershipEnquiries.length > 0, `Module 11: Institutional Inquiries (${data.partnershipEnquiries?.length} inquiries)`);

  // Module 12: Knowledge Hub Articles & Categories
  assert(Array.isArray(data.knowledgeArticles) && data.knowledgeArticles.length > 0, `Module 12: Knowledge Articles (${data.knowledgeArticles?.length} articles)`);

  // Module 13: Student Subscriptions & Plans
  assert(Array.isArray(data.subscriptionPlans) && data.subscriptionPlans.length > 0, `Module 13: Subscription Plans (${data.subscriptionPlans?.length} plans)`);

  // Module 14: Contact Inquiries & Feedback
  assert(Array.isArray(data.contactMessages), `Module 14: Contact Messages (${data.contactMessages?.length} messages)`);

  // Module 15: Platform Announcements
  assert(Array.isArray(data.announcements), `Module 15: Announcements (${data.announcements?.length} announcements)`);

  // Module 16: Career Listings
  assert(Array.isArray(data.careers), `Module 16: Career Listings (${data.careers?.length} careers)`);

  // Module 17: Platform Settings & Compliance Configuration
  assert(Boolean(data.settings), `Module 17: Platform Settings & CMS (${data.settings ? "Configured" : "None"})`);

  // Module 18: Administrator Role Management & Audit Logs
  assert(Array.isArray(data.admins) && Array.isArray(data.activityLogs), `Module 18: Admins & Audit Logs (${data.admins?.length} admins, ${data.activityLogs?.length} audit logs)`);

  console.log("\n--- Testing Admin Mutation & CRUD Operations ---");
  // Test Announcement Creation and Removal
  const announceTitle = `Audit Test Announcement ${Date.now()}`;
  const createAnnounceRes = await fetch(`${BASE_URL}/api/admin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      action: "save_announcement",
      payload: {
        title: announceTitle,
        content: "Automated audit test message for platform integrity.",
        audience: "all",
        priority: "normal",
        is_active: true,
      },
    }),
  });
  assert(createAnnounceRes.status === 200, "Admin created announcement (CRUD Create)");

  // Clean up created announcement
  const refreshGet = await fetch(`${BASE_URL}/api/admin`, { headers: { Cookie: adminCookie } });
  const refreshData = await refreshGet.json();
  const createdAnn = refreshData.announcements?.find((a) => a.title === announceTitle);
  if (createdAnn) {
    const deleteAnnRes = await fetch(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        action: "delete_announcement",
        payload: { id: createdAnn.id },
      }),
    });
    assert(deleteAnnRes.status === 200, "Admin deleted test announcement (CRUD Delete & Cleanup)");
  }

  // Test Verification Review via Admin API
  const verifReq = data.researcherVerifications[0];
  if (verifReq) {
    const reviewVerifRes = await fetch(`${BASE_URL}/api/admin/verifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        verification_id: verifReq.id,
        action: "approve",
        admin_feedback: "Verified under STARSKY Research Integrity Standard.",
      }),
    });
    assert(reviewVerifRes.status === 200, `Admin reviewed and approved verification ${verifReq.id}`);
  }

  console.log("\n=================================================");
  console.log(`ADMIN MODULES AUDIT: ${passedTests}/${totalTests} Passed (${failedTests} Failed)`);
  console.log("=================================================");

  if (failedTests > 0) process.exit(1);
}

runAdminAudit().catch((e) => {
  console.error("Admin audit error:", e);
  process.exit(1);
});
