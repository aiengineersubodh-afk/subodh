/**
 * STARSKY — PostgreSQL Cutover Readiness Test Suite
 * Tests core lifecycle flows, concurrent write safety, and schema validation.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";

const ROOT = process.cwd();
const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

// Load .env.local
const envLocalPath = path.join(ROOT, ".env.local");
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

const results = { passed: 0, failed: 0, skipped: 0 };

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    results.passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    results.failed++;
  }
}

function skip(message, reason) {
  console.log(`  [SKIP] ${message} (${reason})`);
  results.skipped++;
}

async function fetchJson(url, options = {}) {
  try {
    const res = await fetch(url, options);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    return { res, data, status: res.status };
  } catch (err) {
    return { res: null, data: null, status: 0, error: err.message };
  }
}

async function runReadinessSuite() {
  console.log("================================================================================");
  console.log("  STARSKY — POSTGRESQL CUTOVER READINESS TEST SUITE");
  console.log("  Target Base URL: " + BASE_URL);
  console.log("================================================================================\n");

  const adminEmail = process.env.STARSKY_ADMIN_EMAIL || "admin@starsky.edu";
  const adminPassword = process.env.STARSKY_ADMIN_PASSWORD || "Admin@2026";

  // ---------------------------------------------------------------------------
  // TEST GROUP 1: ADMIN LOGIN & SUPER-ADMIN PRIVILEGES
  // ---------------------------------------------------------------------------
  console.log("--- Test Group 1: Admin Authentication Lifecycle ---");
  const adminLogin = await fetchJson(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: adminPassword, adminPortal: true }),
  });

  assert(adminLogin.status === 200, "Admin logs in with HTTP 200 OK");
  assert(adminLogin.data?.user?.role === "admin", "Admin role verified as 'admin'");
  assert(adminLogin.data?.redirectUrl === "/admin", "Admin redirected to '/admin'");

  const adminCookie = adminLogin.res?.headers?.get("set-cookie") || "";
  const tokenMatch = adminCookie.match(/starsky_session_token=([^;]+)/);
  const adminToken = tokenMatch ? tokenMatch[1] : "";
  assert(Boolean(adminToken), "Admin receives valid starsky_session_token cookie");

  const adminMe = await fetchJson(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: `starsky_session_token=${adminToken}` },
  });
  assert(adminMe.status === 200, "Admin session verified at /api/auth/me");
  assert(adminMe.data?.session?.adminRole?.is_super_admin === true, "Admin has confirmed super-admin status");

  // ---------------------------------------------------------------------------
  // TEST GROUP 2: STUDENT REGISTRATION & LOGIN LIFECYCLE
  // ---------------------------------------------------------------------------
  console.log("\n--- Test Group 2: Student Registration & Authentication ---");
  const rand = crypto.randomBytes(3).toString("hex");
  const testStudentEmail = `test.student.${rand}@starsky.internal`;
  const testStudentPassword = "TestPassword@123";

  const studentRegister = await fetchJson(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testStudentEmail,
      password: testStudentPassword,
      full_name: "Test Student " + rand,
      role: "student",
      phone: "+91 9876543210",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
    }),
  });

  assert(
    studentRegister.status === 200 || studentRegister.status === 201,
    `Student registers successfully (HTTP ${studentRegister.status})`
  );

  const studentLogin = await fetchJson(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: testStudentEmail, password: testStudentPassword }),
  });
  assert(studentLogin.status === 200, "Registered student logs in with HTTP 200 OK");
  assert(studentLogin.data?.user?.role === "student", "Student role verified as 'student'");
  assert(
    studentLogin.data?.redirectUrl === "/onboarding/student" || studentLogin.data?.redirectUrl === "/dashboard/student",
    `Student redirected to valid destination (${studentLogin.data?.redirectUrl})`
  );

  const studentCookie = studentLogin.res?.headers?.get("set-cookie") || "";
  const studentTokenMatch = studentCookie.match(/starsky_session_token=([^;]+)/);
  const studentToken = studentTokenMatch ? studentTokenMatch[1] : "";

  // ---------------------------------------------------------------------------
  // TEST GROUP 3: PHD SCHOLAR REGISTRATION, ONBOARDING & APPROVAL
  // ---------------------------------------------------------------------------
  console.log("\n--- Test Group 3: PhD Scholar Lifecycle & Admin Approval ---");
  const testScholarEmail = `test.scholar.${rand}@starsky.internal`;
  const testScholarPassword = "TestPassword@123";

  const scholarRegister = await fetchJson(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testScholarEmail,
      password: testScholarPassword,
      full_name: "Dr. Scholar " + rand,
      role: "scholar",
      phone: "+91 9876543211",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
    }),
  });

  assert(
    scholarRegister.status === 200 || scholarRegister.status === 201,
    `PhD Scholar registers successfully (HTTP ${scholarRegister.status})`
  );

  const scholarLogin = await fetchJson(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: testScholarEmail, password: testScholarPassword }),
  });
  assert(scholarLogin.status === 200, "Registered PhD scholar logs in with HTTP 200 OK");
  assert(scholarLogin.data?.user?.role === "scholar", "Scholar role verified as 'scholar'");

  const scholarCookie = scholarLogin.res?.headers?.get("set-cookie") || "";
  const scholarTokenMatch = scholarCookie.match(/starsky_session_token=([^;]+)/);
  const scholarToken = scholarTokenMatch ? scholarTokenMatch[1] : "";

  // Scholar submits onboarding profile
  const scholarOnboarding = await fetchJson(`${BASE_URL}/api/onboarding/scholar`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `starsky_session_token=${scholarToken}`,
    },
    body: JSON.stringify({
      full_name: "Dr. Scholar " + rand,
      phone: "+91 9876543211",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      university_institution: "Indian Institute of Science (IISc)",
      department: "Computer Science and Automation",
      research_field: "Engineering",
      specialization: "Computer Science Engineering",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-computer-science-engineering",
      enrollment_year: 2023,
      expected_completion_year: 2027,
      current_research_topic: "Variational Quantum State Preparation in NISQ Architectures",
      biography: "Researching quantum compilation and noise resilience for variational circuits and quantum systems.",
      education_summary: "B.Tech in CSE, M.Tech in Systems",
      research_interests: ["Quantum Computing", "Deep Learning", "Algorithms"],
      technical_skills: ["Qiskit", "PyTorch", "Python", "C++"],
      research_tools: ["Qiskit Aer", "Pennylane"],
      certifications: ["IBM Certified Quantum Developer"],
      internship_availability: true,
    }),
  });

  assert(
    scholarOnboarding.status === 200,
    `Scholar profile submitted (HTTP ${scholarOnboarding.status})`
  );

  // Admin verifies & approves scholar
  const scholarProfileId = scholarOnboarding.data?.scholarProfile?.id;
  if (scholarProfileId) {
    const adminApprove = await fetchJson(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `starsky_session_token=${adminToken}`,
      },
      body: JSON.stringify({
        action: "verify_scholar",
        payload: {
          scholarId: scholarProfileId,
          verification_status: "approved",
        },
      }),
    });
    assert(adminApprove.status === 200, `Admin successfully approved PhD Scholar ${scholarProfileId}`);
  } else {
    skip("Admin scholar approval", "Scholar profile ID not returned from onboarding");
  }

  // ---------------------------------------------------------------------------
  // TEST GROUP 4: INTERNSHIP PUBLISHING & APPLICATIONS
  // ---------------------------------------------------------------------------
  console.log("\n--- Test Group 4: Internship Publishing & Application Workflow ---");
  const internshipPublish = await fetchJson(`${BASE_URL}/api/internships`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `starsky_session_token=${scholarToken}`,
    },
    body: JSON.stringify({
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-computer-science-engineering",
      title: "Research Intern — Quantum Variational Circuit Optimization",
      description: "Collaborate on benchmark studies evaluating barren plateau mitigation in deep quantum neural networks.",
      required_skills: ["Python", "Linear Algebra", "Qiskit"],
      eligibility_criteria: "Undergraduate or Graduate student in CS, Physics, or Math with basic quantum mechanics.",
      duration: "8 Weeks",
      available_positions: 2,
      mode: "Remote",
      application_deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      stipend: "INR 15,000 / month",
      status: "Open",
    }),
  });

  assert(
    internshipPublish.status === 200 || internshipPublish.status === 201,
    `PhD Scholar published internship (HTTP ${internshipPublish.status})`
  );

  const internshipId = internshipPublish.data?.internship?.id;
  if (internshipId && studentToken) {
    const studentApply = await fetchJson(`${BASE_URL}/api/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `starsky_session_token=${studentToken}`,
      },
      body: JSON.stringify({
        internship_id: internshipId,
        scholar_profile_id: scholarProfileId,
        student_full_name: "Test Student " + rand,
        student_email: testStudentEmail,
        student_phone: "+91 9876543210",
        college_university: "National Institute of Technology",
        degree: "B.Tech Computer Science",
        department: "Computer Science",
        current_academic_year: "3rd Year",
        research_interests: ["Quantum Computing", "Algorithms"],
        technical_skills: ["Python", "Linear Algebra"],
        statement_of_purpose: "I am passionate about quantum algorithms and have completed coursework in linear algebra and systems.",
        relevant_experience: "Implemented Grover's search in Qiskit as a semester project.",
        expected_availability: "20 hours / week",
        preferred_duration: "8 Weeks",
        resume_url: "https://example.com/resume.pdf",
      }),
    });

    assert(
      studentApply.status === 200 || studentApply.status === 201,
      `Student applied for internship (HTTP ${studentApply.status})`
    );

    // Test duplicate application prevention
    const duplicateApply = await fetchJson(`${BASE_URL}/api/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `starsky_session_token=${studentToken}`,
      },
      body: JSON.stringify({
        internship_id: internshipId,
        scholar_profile_id: scholarProfileId,
        student_full_name: "Test Student " + rand,
        student_email: testStudentEmail,
        student_phone: "+91 9876543210",
        college_university: "National Institute of Technology",
        degree: "B.Tech Computer Science",
        department: "Computer Science",
        current_academic_year: "3rd Year",
        research_interests: ["Quantum Computing"],
        technical_skills: ["Python"],
        statement_of_purpose: "Duplicate submission attempt with sufficient character length.",
        relevant_experience: "Relevant experience coursework description.",
        expected_availability: "20 hours / week",
        preferred_duration: "8 Weeks",
        resume_url: "https://example.com/resume.pdf",
      }),
    });

    assert(
      duplicateApply.status === 409,
      `Duplicate application rejected with HTTP 409 Conflict (HTTP ${duplicateApply.status})`
    );
  }

  // ---------------------------------------------------------------------------
  // TEST GROUP 5: MESSAGES & CONTACT FORM
  // ---------------------------------------------------------------------------
  console.log("\n--- Test Group 5: Messages & Authenticated Inquiries ---");
  const contactMsg = await fetchJson(`${BASE_URL}/api/contact`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `starsky_session_token=${studentToken || adminToken}`,
    },
    body: JSON.stringify({
      name: "Dr. Institutional Lead",
      email: `lead.${rand}@university.edu`,
      subject: "Research Collaboration Agreement Inquiry",
      message: "Our university department is interested in formal partnership with the STARSKY doctoral network.",
    }),
  });

  assert(
    contactMsg.status === 200 || contactMsg.status === 201,
    `Authenticated contact inquiry accepted (HTTP ${contactMsg.status})`
  );

  // ---------------------------------------------------------------------------
  // TEST GROUP 6: CONCURRENT DATABASE WRITES SIMULATION
  // ---------------------------------------------------------------------------
  console.log("\n--- Test Group 6: Concurrent Database Writes Simulation ---");
  const concurrentCount = 5;
  const concurrentPromises = [];

  for (let i = 0; i < concurrentCount; i++) {
    const cRand = `${rand}-${i}`;
    concurrentPromises.push(
      fetchJson(`${BASE_URL}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `starsky_session_token=${studentToken || adminToken}`,
        },
        body: JSON.stringify({
          name: `Concurrent User ${cRand}`,
          email: `concurrent.${cRand}@test.edu`,
          subject: `Concurrent Inquiry ${i}`,
          message: `Testing database lock handling and concurrent file I/O safety item #${i}.`,
        }),
      })
    );
  }

  const concurrentResults = await Promise.all(concurrentPromises);
  const successCount = concurrentResults.filter((r) => r.status === 200 || r.status === 201).length;
  assert(
    successCount === concurrentCount,
    `All ${concurrentCount} concurrent writes handled safely (${successCount}/${concurrentCount} HTTP 200)`
  );

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  console.log("\n================================================================================");
  console.log(`  TEST RESULTS: ${results.passed} PASSED | ${results.failed} FAILED | ${results.skipped} SKIPPED`);
  console.log("================================================================================\n");

  if (results.failed > 0) {
    process.exit(1);
  }
}

runReadinessSuite().catch((err) => {
  console.error("Test runner exception:", err);
  process.exit(1);
});
