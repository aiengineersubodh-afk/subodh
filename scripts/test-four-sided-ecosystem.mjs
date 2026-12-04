import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const DB_PATH = path.resolve("data/starsky-db.json");

let passed = 0;
let failed = 0;

function pass(msg) {
  passed += 1;
  console.log(`  [PASS] ${msg}`);
}

function fail(msg, err) {
  failed += 1;
  console.error(`  [FAIL] ${msg}:`, err?.message || err);
}

async function check(msg, fn) {
  try {
    await fn();
    pass(msg);
  } catch (err) {
    fail(msg, err);
  }
}

function extractCookie(res) {
  const raw = res.headers.get("set-cookie");
  if (!raw) return "";
  return raw.split(";")[0];
}

async function api(pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.cookie) headers["Cookie"] = options.cookie;
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE_URL}${pathname}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    redirect: options.redirect || "follow",
  });
  let json = null;
  const text = await res.text();
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, res, json, text, cookie: extractCookie(res) };
}

async function runSuite() {
  console.log("==============================================================");
  console.log("   STARSKY FOUR-SIDED ECOSYSTEM & NAVIGATION E2E TEST SUITE   ");
  console.log("==============================================================");

  // Snapshot DB before creating synthetic E2E test records so we restore clean state after
  const preTestDbRaw = fs.readFileSync(DB_PATH, "utf-8");
  const stamp = Date.now().toString(36);

  const studentEmail = `e2e.student.${stamp}@test.edu`;
  const scholarEmail = `e2e.scholar.${stamp}@test.edu`;
  const facultyEmail = `e2e.faculty.${stamp}@test.edu`;
  const instEmail = `e2e.inst.${stamp}@testinst.edu`;
  const memberEmail = `e2e.member.${stamp}@testinst.edu`;
  const password = "TestUser@2026";

  let studentCookie = "";
  let scholarCookie = "";
  let facultyCookie = "";
  let instCookie = "";
  let memberCookie = "";
  let adminCookie = "";

  let instId = "";
  let memberRecordId = "";
  let facultyStudentOppId = "";
  let facultyBothOppId = "";
  let instStudentOppId = "";
  let instPhdFacultyOppId = "";
  let instAllOppId = "";

  try {
    // ------------------------------------------------------------------
    // 1. NAVIGATION & ROUTES AUDIT
    // ------------------------------------------------------------------
    console.log("\n--- 1. Navigation Structure, Four Dropdowns & Public Routes ---");
    const homePage = await api("/");
    await check("Homepage returns 200 OK", () => {
      assert.strictEqual(homePage.status, 200);
    });
    await check("Navbar contains Row 1 (brand-account) and Row 2 (main-navigation)", () => {
      assert.ok(homePage.text.includes('data-nav-row="brand-account"'));
      assert.ok(homePage.text.includes('data-nav-row="main-navigation"'));
    });
    await check("Exact 8 primary nav items appear in exact order in Row 2", () => {
      const row2Start = homePage.text.indexOf('data-nav-row="main-navigation"');
      const row2Html = homePage.text.slice(row2Start, row2Start + 12000);
      const order = [
        ">Home<",
        ">For Students<",
        ">For PhD Scholars<",
        ">For Faculty<",
        ">For Institutions<",
        ">Open Internships<",
        ">About Us<",
        ">Contact Us<",
      ];
      let prevIdx = -1;
      for (const marker of order) {
        const idx = row2Html.indexOf(marker);
        assert.ok(idx > prevIdx, `Expected '${marker}' in order after previous item (idx=${idx}, prev=${prevIdx})`);
        prevIdx = idx;
      }
    });
    await check("All four audience dropdown triggers exist", () => {
      assert.ok(homePage.text.includes('data-dropdown-trigger="students"'));
      assert.ok(homePage.text.includes('data-dropdown-trigger="scholars"'));
      assert.ok(homePage.text.includes('data-dropdown-trigger="faculty"'));
      assert.ok(homePage.text.includes('data-dropdown-trigger="institutions"'));
    });

    const publicRoutes = [
      "/for/students",
      "/for/scholars",
      "/for/faculty",
      "/institutions",
      "/explore?tab=domains",
      "/explore?tab=internships",
      "/explore?tab=scholars",
      "/knowledge-hub",
      "/trust-and-verification",
      "/success-stories",
      "/about",
      "/contact",
      "/careers",
      "/privacy",
      "/terms",
    ];
    for (const r of publicRoutes) {
      await check(`Route '${r}' responds 200 OK`, async () => {
        const res = await api(r);
        assert.strictEqual(res.status, 200);
      });
    }

    // ------------------------------------------------------------------
    // 2. FOUR-ROLE REGISTRATION, AUTHENTICATION & SECURITY GATES
    // ------------------------------------------------------------------
    console.log("\n--- 2. Four-Role Registration, Onboarding & Security Gates ---");

    await check("Admin role self-registration is strictly blocked (403)", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "Hacker Admin",
          email: `hacker.${stamp}@test.edu`,
          password,
          role: "admin",
          phone: "+91 9876543210",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
        },
      });
      assert.strictEqual(r.status, 403);
    });

    await check("Student registration succeeds & redirects to /onboarding/student", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "E2E Test Student",
          email: studentEmail,
          password,
          role: "student",
          phone: "+91 9876543211",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.redirectUrl, "/onboarding/student");
      studentCookie = r.cookie;
      assert.ok(studentCookie.includes("starsky_session_token"));
    });

    await check("PhD Scholar registration & onboarding succeeds", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "E2E Test PhD Scholar",
          email: scholarEmail,
          password,
          role: "scholar",
          phone: "+91 9876543212",
          country: "India",
          state: "Maharashtra",
          city: "Mumbai",
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.redirectUrl, "/onboarding/scholar");
      scholarCookie = r.cookie;

      // Complete scholar onboarding
      const ob = await api("/api/onboarding/scholar", {
        method: "POST",
        cookie: scholarCookie,
        body: {
          full_name: "E2E Test PhD Scholar",
          phone: "+91 9876543212",
          country: "India",
          state: "Maharashtra",
          city: "Mumbai",
          university_institution: "IIT Bombay",
          department: "Computer Science",
          domain_id: "dom-engineering",
          specialization_id: "spec-engineering-artificial-intelligence-and-machine-learning",
          research_field: "Engineering",
          specialization: "Artificial Intelligence and Machine Learning",
          enrollment_year: 2023,
          expected_completion_year: 2028,
          current_research_topic: "Trustworthy Graph Neural Networks for Scientific Discovery",
          biography: "Doctoral candidate researching trustworthy multimodal and graph foundation models.",
          research_interests: ["Graph Neural Networks"],
          technical_skills: ["PyTorch", "Python"],
        },
      });
      assert.strictEqual(ob.status, 200);
    });

    await check("Faculty / Professor registration & onboarding succeeds", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "Prof. E2E Faculty Lead",
          email: facultyEmail,
          password,
          role: "faculty",
          phone: "+91 9876543213",
          country: "India",
          state: "Delhi",
          city: "New Delhi",
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.redirectUrl, "/onboarding/faculty");
      facultyCookie = r.cookie;

      const ob = await api("/api/onboarding/faculty", {
        method: "POST",
        cookie: facultyCookie,
        body: {
          full_name: "Prof. E2E Faculty Lead",
          phone: "+91 9876543213",
          country: "India",
          state: "Delhi",
          city: "New Delhi",
          university_institution: "IIT Delhi",
          department: "Computer Science and Engineering",
          designation: "Associate Professor",
          highest_qualification: "Ph.D.",
          years_of_experience: 11,
          domain_id: "dom-engineering",
          specialization_id: "spec-engineering-artificial-intelligence-and-machine-learning",
          research_field: "Engineering",
          specialization: "Artificial Intelligence and Machine Learning",
          current_research_topic: "Explainable Foundation Models for Healthcare",
          biography: "Associate Professor leading the Explainable AI Lab at IIT Delhi with 11 years experience.",
          research_interests: ["Explainable AI"],
          technical_skills: ["PyTorch"],
        },
      });
      assert.strictEqual(ob.status, 200);
    });

    await check("Institution registration & onboarding succeeds", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "E2E National Research Institute",
          email: instEmail,
          password,
          role: "institution",
          phone: "+91 9876543214",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
          institution_type: "Research Institute",
          contact_person_name: "Dr. E2E Dean",
          contact_designation: "Dean of Research",
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.redirectUrl, "/onboarding/institution");
      instCookie = r.cookie;

      const ob = await api("/api/onboarding/institution", {
        method: "POST",
        cookie: instCookie,
        body: {
          institution_name: "E2E National Research Institute",
          institution_type: "Research Institute",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
          website_url: "https://e2e-institute.edu",
          description: "Leading multidisciplinary national research institute advancing science and engineering.",
          contact_person_name: "Dr. E2E Dean",
          contact_designation: "Dean of Research",
          contact_person_phone: "+91 9876543214",
          accreditation: "NAAC A++",
          departments: ["AI Center", "Quantum Lab"],
          research_domains: ["Engineering", "Science"],
          verification_notes: "AISHE U-9999",
        },
      });
      assert.strictEqual(ob.status, 200);
      assert.strictEqual(ob.json.redirectUrl, "/dashboard/institution");
      instId = ob.json.institution.id;
      assert.ok(instId);
    });

    await check("Institution login redirects directly to /dashboard/institution", async () => {
      const loginRes = await api("/api/auth/login", {
        method: "POST",
        body: { email: instEmail, password },
      });
      assert.strictEqual(loginRes.status, 200);
      assert.strictEqual(loginRes.json.redirectUrl, "/dashboard/institution");
    });

    // Register a second user to test institution member RBAC
    await check("Secondary user registered for institution member RBAC testing", async () => {
      const r = await api("/api/auth/register", {
        method: "POST",
        body: {
          full_name: "E2E ReadOnly Member",
          email: memberEmail,
          password,
          role: "faculty",
          phone: "+91 9876543215",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
        },
      });
      assert.strictEqual(r.status, 200);
      memberCookie = r.cookie;
    });

    // ------------------------------------------------------------------
    // 3. OPPORTUNITY PUBLISHING & AUDIENCE ELIGIBILITY MATRIX
    // ------------------------------------------------------------------
    console.log("\n--- 3. Opportunity Publishing & Audience Eligibility Enforcement ---");

    await check("Student attempting to publish an opportunity is rejected (403)", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: studentCookie,
        body: {
          title: "Unauthorized Student Posting",
          description: "This should never be accepted by backend RBAC checks.",
          required_skills: ["Python"],
          eligibility_criteria: "Anyone",
          duration: "4 Weeks",
          available_positions: 1,
          mode: "Remote",
          application_deadline: "2027-01-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 403);
    });

    await check("Faculty publishes Student Internship", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: facultyCookie,
        body: {
          title: "E2E Faculty Student ML Internship",
          opportunity_type: "Research Internship",
          target_audiences: ["student"],
          description: "Hands-on machine learning research internship for undergraduate students.",
          required_skills: ["Python", "PyTorch"],
          eligibility_criteria: "Undergraduate students in CSE",
          duration: "8 Weeks",
          available_positions: 2,
          mode: "Hybrid",
          application_deadline: "2027-06-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 200);
      facultyStudentOppId = r.json.internship.id;
      assert.deepStrictEqual(r.json.internship.target_audiences, ["student"]);
    });

    await check("Faculty publishes Research Project for Students + PhD Scholars", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: facultyCookie,
        body: {
          title: "E2E Faculty Joint Research Project",
          opportunity_type: "Research Project",
          target_audiences: ["student", "scholar"],
          description: "Joint research project exploring interpretable multimodal architectures.",
          required_skills: ["Deep Learning", "Python"],
          eligibility_criteria: "Students and PhD Scholars",
          duration: "12 Weeks",
          available_positions: 3,
          mode: "Remote",
          application_deadline: "2027-06-15",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 200);
      facultyBothOppId = r.json.internship.id;
      assert.deepStrictEqual(r.json.internship.target_audiences, ["student", "scholar"]);
    });

    await check("Institution publishes Student Internship", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: instCookie,
        body: {
          as_institution: true,
          title: "E2E Institutional Summer Student Fellowship",
          opportunity_type: "Student Internship",
          target_audiences: ["student"],
          description: "Campus-wide research fellowship exclusively for undergraduate and master's students.",
          required_skills: ["Data Analysis", "Python"],
          eligibility_criteria: "Enrolled UG/PG students",
          duration: "10 Weeks",
          available_positions: 5,
          mode: "On-site",
          application_deadline: "2027-07-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 200);
      instStudentOppId = r.json.internship.id;
      assert.strictEqual(r.json.internship.provider_type, "institution");
      assert.deepStrictEqual(r.json.internship.target_audiences, ["student"]);
    });

    await check("Institution publishes Interdisciplinary Project for PhD Scholars & Faculty ONLY", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: instCookie,
        body: {
          as_institution: true,
          title: "E2E Interdisciplinary Quantum-AI Grant (PhD & Faculty)",
          opportunity_type: "Interdisciplinary Research Project",
          target_audiences: ["scholar", "faculty"],
          description: "Sponsored interdisciplinary research call open exclusively to PhD Scholars and Faculty.",
          required_skills: ["Quantum Algorithms", "Grant Writing"],
          eligibility_criteria: "PhD Scholars and University Faculty",
          duration: "6 Months",
          available_positions: 4,
          mode: "Hybrid",
          application_deadline: "2027-08-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 200);
      instPhdFacultyOppId = r.json.internship.id;
      assert.deepStrictEqual(r.json.internship.target_audiences, ["scholar", "faculty"]);
    });

    await check("Institution publishes Opportunity for All Eligible Audiences", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: instCookie,
        body: {
          as_institution: true,
          title: "E2E Open Climate Computing Consortium",
          opportunity_type: "Institutional Research Program",
          target_audiences: ["student", "scholar", "faculty"],
          description: "Open consortium research program welcoming Students, PhD Scholars, and Faculty.",
          required_skills: ["Simulation", "Python"],
          eligibility_criteria: "All academic research tiers",
          duration: "16 Weeks",
          available_positions: 10,
          mode: "Remote",
          application_deadline: "2027-09-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 200);
      instAllOppId = r.json.internship.id;
      assert.deepStrictEqual(r.json.internship.target_audiences, ["student", "scholar", "faculty"]);
    });

    // Discovery filtering check
    await check("Logged-in Student discovers Student-eligible opps, NOT PhD+Faculty-only opp", async () => {
      const pub = await api("/api/public", { cookie: studentCookie });
      assert.strictEqual(pub.status, 200);
      const ids = pub.json.internships.map((i) => i.internship.id);
      assert.ok(ids.includes(instStudentOppId), "Student should see student-eligible institutional opp");
      assert.ok(ids.includes(instAllOppId), "Student should see all-audience institutional opp");
      assert.ok(ids.includes(facultyBothOppId), "Student should see student+scholar faculty opp");
      assert.ok(!ids.includes(instPhdFacultyOppId), "Student must NOT see PhD+Faculty-only opp");
    });

    await check("Logged-in Faculty discovers Faculty-eligible opps, NOT Student-only opps", async () => {
      const pub = await api("/api/public", { cookie: facultyCookie });
      assert.strictEqual(pub.status, 200);
      const ids = pub.json.internships.map((i) => i.internship.id);
      assert.ok(ids.includes(instPhdFacultyOppId), "Faculty should see PhD+Faculty opp");
      assert.ok(ids.includes(instAllOppId), "Faculty should see all-audience opp");
      assert.ok(!ids.includes(instStudentOppId), "Faculty must NOT see student-only opp");
    });

    const baseAppPayload = {
      student_full_name: "E2E Applicant",
      student_email: studentEmail,
      student_phone: "+91 9876543211",
      college_university: "NIT Surathkal",
      degree: "B.Tech",
      department: "CSE",
      current_academic_year: "3rd Year",
      research_interests: ["Machine Learning"],
      technical_skills: ["Python", "PyTorch"],
      statement_of_purpose:
        "I am deeply interested in contributing to this research opportunity with my background in machine learning and systems.",
      relevant_experience: "Completed research coursework and open-source ML implementations.",
      expected_availability: "20 hours/week",
      preferred_duration: "10 Weeks",
      resume_url: "/sample-documents/student-cv.pdf",
    };

    await check("INELIGIBLE Student applying to PhD+Faculty-only opportunity is rejected (403)", async () => {
      const r = await api("/api/applications", {
        method: "POST",
        cookie: studentCookie,
        body: { ...baseAppPayload, internship_id: instPhdFacultyOppId },
      });
      assert.strictEqual(r.status, 403);
    });

    await check("ELIGIBLE Student applying to Institutional Student Internship succeeds (200)", async () => {
      const r = await api("/api/applications", {
        method: "POST",
        cookie: studentCookie,
        body: { ...baseAppPayload, internship_id: instStudentOppId },
      });
      assert.strictEqual(r.status, 200);
    });

    await check("ELIGIBLE PhD Scholar applying to PhD+Faculty Institutional Project succeeds (200)", async () => {
      const r = await api("/api/applications", {
        method: "POST",
        cookie: scholarCookie,
        body: {
          ...baseAppPayload,
          student_full_name: "E2E Test PhD Scholar",
          student_email: scholarEmail,
          degree: "Ph.D.",
          internship_id: instPhdFacultyOppId,
        },
      });
      assert.strictEqual(r.status, 200);
    });

    await check("ELIGIBLE Faculty applying to PhD+Faculty Institutional Project succeeds (200)", async () => {
      const r = await api("/api/applications", {
        method: "POST",
        cookie: facultyCookie,
        body: {
          ...baseAppPayload,
          student_full_name: "Prof. E2E Faculty Lead",
          student_email: facultyEmail,
          degree: "Associate Professor",
          internship_id: instPhdFacultyOppId,
        },
      });
      assert.strictEqual(r.status, 200);
    });

    await check("Institution sees all 3 incoming applications (Student, PhD, Faculty)", async () => {
      const r = await api("/api/applications?scope=institution", { cookie: instCookie });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.applications.length, 3);
    });

    // ------------------------------------------------------------------
    // 4. INSTITUTIONAL MEMBER PERMISSIONS & RBAC
    // ------------------------------------------------------------------
    console.log("\n--- 4. Institutional Team RBAC & Privilege Isolation ---");

    await check("Faculty account cannot access Admin API (403)", async () => {
      const r = await api("/api/admin", { cookie: facultyCookie });
      assert.strictEqual(r.status, 403);
    });

    await check("Institution account cannot access Admin API (403)", async () => {
      const r = await api("/api/admin", { cookie: instCookie });
      assert.strictEqual(r.status, 403);
    });

    await check("Institution Owner adds a read_only member", async () => {
      const r = await api("/api/institutions/members", {
        method: "POST",
        cookie: instCookie,
        body: {
          email: memberEmail,
          role: "read_only",
          department: "Audit Office",
          title: "Observer",
        },
      });
      assert.strictEqual(r.status, 200);
      memberRecordId = r.json.member.id;
    });

    await check("Read-only institution member CANNOT add another member (403)", async () => {
      const r = await api("/api/institutions/members", {
        method: "POST",
        cookie: memberCookie,
        body: { email: studentEmail, role: "admin" },
      });
      assert.strictEqual(r.status, 403);
    });

    await check("Read-only institution member CANNOT publish institutional opportunity (403)", async () => {
      const r = await api("/api/internships", {
        method: "POST",
        cookie: memberCookie,
        body: {
          as_institution: true,
          title: "Unauthorized ReadOnly Member Post",
          description: "Read-only members must never be able to publish institutional openings.",
          required_skills: ["Audit"],
          eligibility_criteria: "Students",
          duration: "4 Weeks",
          available_positions: 1,
          mode: "Remote",
          application_deadline: "2027-01-01",
          status: "Open",
        },
      });
      assert.strictEqual(r.status, 403);
    });

    await check("Institution Owner removes the read_only member", async () => {
      const r = await api(`/api/institutions/members?memberId=${memberRecordId}`, {
        method: "DELETE",
        cookie: instCookie,
      });
      assert.strictEqual(r.status, 200);
    });

    // ------------------------------------------------------------------
    // 5. ADMIN PANEL FOUR-SIDED GOVERNANCE
    // ------------------------------------------------------------------
    console.log("\n--- 5. Admin Panel Four-Sided Accounts & Verification Review ---");

    await check("Admin login succeeds", async () => {
      let envAdminEmail = process.env.STARSKY_ADMIN_EMAIL || "admin@starsky.edu";
      let envAdminPassword = process.env.STARSKY_ADMIN_PASSWORD || "Admin@2026";
      try {
        const envContent = fs.readFileSync(path.resolve(".env.local"), "utf-8");
        envAdminEmail =
          envContent.match(/STARSKY_ADMIN_EMAIL=(.*)/)?.[1]?.trim() || envAdminEmail;
        envAdminPassword =
          envContent.match(/STARSKY_ADMIN_PASSWORD=(.*)/)?.[1]?.trim() || envAdminPassword;
      } catch {
        // fallback
      }
      const r = await api("/api/auth/login", {
        method: "POST",
        body: { email: envAdminEmail, password: envAdminPassword, adminPortal: true },
      });
      assert.strictEqual(r.status, 200);
      adminCookie = r.cookie;
    });

    await check("GET /api/admin returns all four account categories & overview metrics", async () => {
      const r = await api("/api/admin", { cookie: adminCookie });
      assert.strictEqual(r.status, 200);
      assert.ok(Array.isArray(r.json.students));
      assert.ok(Array.isArray(r.json.scholars));
      assert.ok(Array.isArray(r.json.faculty));
      assert.ok(Array.isArray(r.json.institutionAccounts));
      assert.ok(r.json.overview.totalFaculty >= 1);
      assert.ok(r.json.overview.totalInstitutionAccounts >= 1);
    });

    await check("Admin approves pending Institution verification request", async () => {
      const r = await api("/api/admin", {
        method: "POST",
        cookie: adminCookie,
        body: {
          action: "review_institution",
          payload: {
            institutionId: instId,
            verification_status: "verified",
            verification_notes: "Verified AISHE code",
          },
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.institution.verification_status, "verified");
    });

    await check("Admin moderates an opportunity", async () => {
      const r = await api("/api/admin", {
        method: "POST",
        cookie: adminCookie,
        body: {
          action: "moderate_internship",
          payload: {
            internshipId: facultyStudentOppId,
            moderation_status: "approved",
            status: "Closed",
          },
        },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.internship.status, "Closed");
    });
  } finally {
    // Restore original production database cleanly so zero E2E test artifacts remain!
    fs.writeFileSync(DB_PATH, preTestDbRaw, "utf-8");
    console.log("\n[Cleanup] Restored data/starsky-db.json cleanly to pre-test snapshot.");
  }

  console.log("\n==============================================================");
  console.log(`FOUR-SIDED ECOSYSTEM AUDIT: ${passed}/${passed + failed} Passed (${failed} Failed)`);
  console.log("==============================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
