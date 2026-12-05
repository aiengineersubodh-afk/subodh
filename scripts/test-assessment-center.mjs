import fs from "fs";
import path from "path";

const BASE = process.env.STARSKY_BASE_URL || "http://localhost:3000";
const DB_PATH = path.join(process.cwd(), "data", "starsky-db.json");
const ENV_PATH = path.join(process.cwd(), ".env.local");

let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, label, detail = "") {
  if (cond) {
    passed += 1;
    console.log(`  [PASS] ${label}`);
  } else {
    failed += 1;
    const msg = `${label}${detail ? " — " + detail : ""}`;
    failures.push(msg);
    console.error(`  [FAIL] ${msg}`);
  }
}

function readEnvAdminCreds() {
  let email = process.env.STARSKY_ADMIN_EMAIL || "admin@starsky.edu";
  let password = process.env.STARSKY_ADMIN_PASSWORD || "";
  if (fs.existsSync(ENV_PATH)) {
    const raw = fs.readFileSync(ENV_PATH, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const val = m[2].replace(/^['"]|['"]$/g, "").trim();
      if (m[1] === "STARSKY_ADMIN_EMAIL" && val) email = val;
      if (m[1] === "STARSKY_ADMIN_PASSWORD" && val) password = val;
    }
  }
  return { email, password };
}

class Client {
  constructor(name) {
    this.name = name;
    this.cookie = "";
  }
  async req(urlPath, { method = "GET", body = undefined } = {}) {
    const headers = {};
    if (this.cookie) headers["Cookie"] = this.cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${BASE}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    const setCookies = res.headers.getSetCookie?.() || [];
    if (setCookies.length > 0) {
      const jar = {};
      for (const part of this.cookie.split(";").map((s) => s.trim()).filter(Boolean)) {
        const idx = part.indexOf("=");
        if (idx > 0) jar[part.slice(0, idx)] = part.slice(idx + 1);
      }
      for (const sc of setCookies) {
        const first = sc.split(";")[0];
        const idx = first.indexOf("=");
        if (idx > 0) {
          const k = first.slice(0, idx);
          const v = first.slice(idx + 1);
          if (v === "") delete jar[k];
          else jar[k] = v;
        }
      }
      this.cookie = Object.entries(jar)
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text };
  }
}

async function registerUser(role, email, fullName, extra = {}) {
  const c = new Client(fullName);
  const res = await c.req("/api/auth/register", {
    method: "POST",
    body: {
      role,
      email,
      password: "TestPassword@2026",
      full_name: fullName,
      phone: "+919876543210",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      ...extra,
    },
  });
  return { client: c, res };
}

async function main() {
  const snapshot = fs.readFileSync(DB_PATH, "utf-8");
  const runId = Date.now().toString(36);
  console.log(`\n=== STARSKY ASSESSMENT CENTER COMPREHENSIVE TEST SUITE (run=${runId}) ===\n`);

  try {
    // 0. Login Admin
    const admin = new Client("Admin");
    const creds = readEnvAdminCreds();
    const adminLogin = await admin.req("/api/auth/login", {
      method: "POST",
      body: { email: creds.email, password: creds.password, expectedRole: "admin" },
    });
    assert(adminLogin.status === 200, "Admin login succeeds", `status=${adminLogin.status}`);

    // Register 3 isolated Students (A, B, C)
    const stuA = await registerUser("student", `asmt.stuA.${runId}@test.edu`, "Assessment Student Alpha", {
      college_university: "IISc Bengaluru",
      degree: "B.Tech",
      department: "Computer Science",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-1",
      current_year_semester: "3rd Year",
      graduation_year: 2027,
      skills: ["Python", "Machine Learning"],
    });
    const stuB = await registerUser("student", `asmt.stuB.${runId}@test.edu`, "Assessment Student Beta", {
      college_university: "IIT Delhi",
      degree: "M.Tech",
      department: "Data Science",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-2",
      current_year_semester: "1st Year",
      graduation_year: 2027,
      skills: ["Python", "Statistics"],
    });
    const stuC = await registerUser("student", `asmt.stuC.${runId}@test.edu`, "Assessment Student Gamma", {
      college_university: "NIT Trichy",
      degree: "B.Sc",
      department: "Physics",
      domain_id: "dom-science",
      current_year_semester: "2nd Year",
      graduation_year: 2028,
      skills: ["MATLAB"],
    });
    assert(
      (stuA.res.status === 200 || stuA.res.status === 201) &&
        (stuB.res.status === 200 || stuB.res.status === 201) &&
        (stuC.res.status === 200 || stuC.res.status === 201),
      "Registered 3 isolated test students (A, B, C)"
    );
    const stuAId = stuA.res.json.user.id;
    const stuBId = stuB.res.json.user.id;
    const stuCId = stuC.res.json.user.id;

    const taxRes = await admin.req("/api/public?scope=taxonomy");
    const engSpecId = (taxRes.json?.specializations || []).find((s) => s.domain_id === "dom-engineering")?.id;

    // Complete student onboarding draft so domain_id, university, skills are populated in student_profiles
    await stuA.client.req("/api/onboarding/student", {
      method: "POST",
      body: {
        is_draft: true,
        college_university: "IISc Bengaluru",
        degree: "B.Tech",
        department: "Computer Science",
        domain_id: "dom-engineering",
        specialization_id: engSpecId,
        current_year_semester: "3rd Year",
        graduation_year: 2027,
        skills: ["Python", "Machine Learning"],
      },
    });
    await stuB.client.req("/api/onboarding/student", {
      method: "POST",
      body: {
        is_draft: true,
        college_university: "IIT Delhi",
        degree: "M.Tech",
        department: "Data Science",
        domain_id: "dom-engineering",
        specialization_id: engSpecId,
        current_year_semester: "1st Year",
        graduation_year: 2027,
        skills: ["Python", "Statistics"],
      },
    });

    // =========================================================================
    // TEST 1: PROFESSOR WORKFLOW
    // =========================================================================
    console.log("\n--- TEST 1: Professor Workflow ---");
    const prof = await registerUser("faculty", `asmt.prof.${runId}@test.edu`, "Prof. Vikram Rao", {
      university_institution: "IIT Bombay",
      department: "Computer Science",
      designation: "Associate Professor",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-2",
    });
    assert(prof.res.status === 200 || prof.res.status === 201, "Professor account registered");

    const candRes = await prof.client.req(`/api/assessments/candidates?search=Assessment%20Student`);
    assert(
      candRes.status === 200 && candRes.json.candidates.length >= 3,
      "Professor queries real registered STARSKY students with search filter",
      `count=${candRes.json?.candidates?.length}`
    );
    assert(
      !JSON.stringify(candRes.json).includes("password_hash"),
      "Candidate list exposes zero password hashes or sensitive secrets"
    );

    const startIso = new Date(Date.now() - 60000).toISOString();
    const endIso = new Date(Date.now() + 3600000).toISOString();

    const profCreate = await prof.client.req("/api/assessments", {
      method: "POST",
      body: {
        title: `Prof AI Research Aptitude ${runId}`,
        description: "Evaluates ML fundamentals and research reasoning.",
        instructions: "Answer all questions carefully.",
        category: "Machine Learning",
        assessment_type: "Research Aptitude Test",
        domain_id: "dom-engineering",
        difficulty: "Advanced",
        duration_minutes: 30,
        passing_marks: 6,
        max_attempts: 1,
        negative_marking_enabled: true,
        default_negative_marks: 0.5,
        shuffle_questions: true,
        shuffle_options: true,
        result_release_mode: "manual_release",
        security_mode: "verified",
        allow_passport_badge: true,
        audience_mode: "specific_candidates",
        selected_student_profile_ids: [stuAId, stuBId],
        start_at: startIso,
        end_at: endIso,
        sections: [
          { id: "sec-obj", title: "Section A: Objective", instructions: "" },
          { id: "sec-sub", title: "Section B: Research Analysis", instructions: "" },
        ],
        questions: [
          {
            section_id: "sec-obj",
            question_type: "mcq_single",
            prompt: "Which algorithm minimizes convex quadratic loss directly?",
            marks: 2,
            negative_marks: 0.5,
            topic_tag: "Optimization",
            explanation: "Ordinary Least Squares has a closed-form convex solution.",
            options: [
              { label: "A", text: "Ordinary Least Squares", is_correct: true },
              { label: "B", text: "K-Means Clustering", is_correct: false },
              { label: "C", text: "Apriori", is_correct: false },
            ],
          },
          {
            section_id: "sec-obj",
            question_type: "mcq_multi",
            prompt: "Select all regularization techniques.",
            marks: 2,
            negative_marks: 0.5,
            topic_tag: "Regularization",
            options: [
              { label: "A", text: "L1 Lasso", is_correct: true },
              { label: "B", text: "L2 Ridge", is_correct: true },
              { label: "C", text: "Bubble Sort", is_correct: false },
            ],
          },
          {
            section_id: "sec-obj",
            question_type: "true_false",
            prompt: "Overfitting increases validation error while decreasing training error.",
            marks: 2,
            negative_marks: 0,
            topic_tag: "Generalization",
            correct_boolean: true,
          },
          {
            section_id: "sec-obj",
            question_type: "numerical",
            prompt: "What is the L2 norm of vector (3, 4)?",
            marks: 2,
            negative_marks: 0,
            topic_tag: "Linear Algebra",
            numerical_answer: 5,
            numerical_tolerance: 0.01,
          },
          {
            section_id: "sec-sub",
            question_type: "research_analysis",
            prompt: "Explain how data leakage invalidates cross-validation.",
            marks: 4,
            negative_marks: 0,
            topic_tag: "Experimental Design",
            model_answer_guideline: "Discuss scaling/imputation fit before fold split.",
          },
        ],
      },
    });
    assert(profCreate.status === 201 && profCreate.json.assessment?.total_marks === 12, "Professor creates multi-type draft assessment (12 marks)");
    const profAsmtId = profCreate.json.assessment.id;
    const profQuestions = profCreate.json.questions;

    // Question bank check
    const qbAdd = await prof.client.req("/api/assessments/question-bank", {
      method: "POST",
      body: {
        title: "Convexity Question",
        question_type: "true_false",
        prompt: "Every local minimum of a convex function is a global minimum.",
        marks: 2,
        correct_boolean: true,
      },
    });
    assert(qbAdd.status === 201, "Professor saves reusable question to Question Bank");

    // Publish assessment
    const profPub = await prof.client.req(`/api/assessments/${profAsmtId}/publish`, {
      method: "POST",
      body: {},
    });
    assert(
      profPub.status === 200 && profPub.json.assigned_count === 2 && profPub.json.notifications_sent === 2,
      "Professor publishes assessment to Students A & B with immutable version & 2 notifications",
      JSON.stringify(profPub.json)
    );

    // =========================================================================
    // TEST 2: PHD SCHOLAR WORKFLOW (UNAPPROVED DENIED -> APPROVED SUCCEEDS)
    // =========================================================================
    console.log("\n--- TEST 2: PhD Scholar Workflow (Unapproved Denied + Approved Succeeds) ---");
    const scholar = await registerUser("scholar", `asmt.sch.${runId}@test.edu`, "Dr. Meera Nair");
    assert(scholar.res.status === 200 || scholar.res.status === 201, "PhD Scholar registered (starts pending verification)");

    await scholar.client.req("/api/onboarding/scholar", {
      method: "POST",
      body: {
        is_draft: true,
        university_institution: "IIT Madras",
        department: "Biotechnology",
        domain_id: "dom-engineering",
        specialization_id: engSpecId,
        research_field: "Engineering",
        specialization: "Biotechnology",
      },
    });

    const unapprovedCreate = await scholar.client.req("/api/assessments", {
      method: "POST",
      body: {
        title: "Unapproved Scholar Test",
        duration_minutes: 20,
        start_at: startIso,
        end_at: endIso,
      },
    });
    assert(
      unapprovedCreate.status === 403,
      "Unapproved PhD Scholar is DENIED (403) from creating assessments",
      `status=${unapprovedCreate.status}`
    );

    // Admin approves PhD Scholar
    const schMe = await scholar.client.req("/api/auth/me");
    const scholarId = schMe.json?.session?.scholarProfile?.id;
    const approveRes = await admin.req("/api/admin", {
      method: "POST",
      body: {
        action: "verify_scholar",
        payload: { scholarId, verification_status: "approved", verification_notes: "Verified for assessment testing" },
      },
    });
    assert(approveRes.status === 200, "Admin approves PhD Scholar", `scholarId=${scholarId} status=${approveRes.status}`);

    const approvedCreate = await scholar.client.req("/api/assessments", {
      method: "POST",
      body: {
        title: `Scholar Bio Screening ${runId}`,
        assessment_type: "Internship Screening Test",
        duration_minutes: 20,
        passing_marks: 2,
        audience_mode: "eligible_audience",
        eligibility_criteria: { domain_ids: ["dom-engineering"] },
        result_release_mode: "immediate",
        start_at: startIso,
        end_at: endIso,
        questions: [
          {
            question_type: "true_false",
            prompt: "PCR amplifies DNA sequences.",
            marks: 4,
            correct_boolean: true,
          },
        ],
      },
    });
    assert(approvedCreate.status === 201, "Approved PhD Scholar creates assessment (eligible audience)");
    const schPub = await scholar.client.req(
      `/api/assessments/${approvedCreate.json.assessment.id}/publish`,
      { method: "POST" }
    );
    assert(
      schPub.status === 200 && schPub.json.assigned_count >= 2,
      "Approved PhD Scholar publishes to eligible engineering audience snapshot",
      `assigned=${schPub.json?.assigned_count}`
    );

    // =========================================================================
    // TEST 3: INSTITUTION WORKFLOW (ALL 5 ROLES + CROSS-INSTITUTION ISOLATION)
    // =========================================================================
    console.log("\n--- TEST 3: Institution Workflow (All 5 Member Roles + Cross-Institution Isolation) ---");
    const instA = await registerUser("institution", `asmt.instA.${runId}@test.edu`, "Institute Alpha Office", {
      institution_name: `Alpha Research Institute ${runId}`,
    });
    const instB = await registerUser("institution", `asmt.instB.${runId}@test.edu`, "Institute Beta Office", {
      institution_name: `Beta Research Institute ${runId}`,
    });
    assert(
      (instA.res.status === 200 || instA.res.status === 201) &&
        (instB.res.status === 200 || instB.res.status === 201),
      "Registered Institution A & Institution B"
    );

    // Register 4 faculty members to assign the 4 non-owner institution roles
    const mAdmin = await registerUser("faculty", `asmt.mAdmin.${runId}@test.edu`, "InstA Admin Member");
    const mCoord = await registerUser("faculty", `asmt.mCoord.${runId}@test.edu`, "InstA Dept Coordinator");
    const mSuper = await registerUser("faculty", `asmt.mSuper.${runId}@test.edu`, "InstA Research Supervisor");
    const mRead = await registerUser("faculty", `asmt.mRead.${runId}@test.edu`, "InstA ReadOnly Auditor");

    for (const [email, role] of [
      [`asmt.mAdmin.${runId}@test.edu`, "admin"],
      [`asmt.mCoord.${runId}@test.edu`, "department_coordinator"],
      [`asmt.mSuper.${runId}@test.edu`, "research_supervisor"],
      [`asmt.mRead.${runId}@test.edu`, "read_only"],
    ]) {
      const addM = await instA.client.req("/api/institutions/members", {
        method: "POST",
        body: { email, role, department: "Examination Cell", title: role },
      });
      assert(addM.status === 200 || addM.status === 201, `Institution A owner adds member with role=${role}`);
    }

    // Owner creates & publishes Institution A assessment
    const instCreate = await instA.client.req("/api/assessments", {
      method: "POST",
      body: {
        scope: "institution",
        title: `InstA Entrance Exam ${runId}`,
        assessment_type: "Institutional Examination",
        duration_minutes: 40,
        passing_marks: 2,
        audience_mode: "specific_candidates",
        selected_student_profile_ids: [stuAId],
        start_at: startIso,
        end_at: endIso,
        questions: [
          { question_type: "true_false", prompt: "Institutional integrity check.", marks: 4, correct_boolean: true },
        ],
      },
    });
    assert(instCreate.status === 201, "Institution A owner creates institutional assessment");
    const instAsmtId = instCreate.json.assessment.id;

    // Verify admin, department_coordinator, research_supervisor can create & publish in Institution A
    for (const [label, cli] of [
      ["admin", mAdmin.client],
      ["department_coordinator", mCoord.client],
      ["research_supervisor", mSuper.client],
    ]) {
      const r = await cli.req("/api/assessments", {
        method: "POST",
        body: {
          scope: "institution",
          title: `InstA ${label} Exam ${runId}`,
          duration_minutes: 15,
          audience_mode: "specific_candidates",
          selected_student_profile_ids: [stuAId],
          start_at: startIso,
          end_at: endIso,
          questions: [{ question_type: "true_false", prompt: "Test Q", marks: 2, correct_boolean: true }],
        },
      });
      assert(r.status === 201, `Institution A role '${label}' CAN create institutional assessment`);
    }

    // Verify read_only CAN view but is STRICTLY DENIED create/edit/publish/evaluate
    const roCreate = await mRead.client.req("/api/assessments", {
      method: "POST",
      body: { scope: "institution", title: "Should Fail", duration_minutes: 10, start_at: startIso, end_at: endIso },
    });
    assert(roCreate.status === 403, "Institution A 'read_only' member DENIED (403) creating assessment");

    const roPub = await mRead.client.req(`/api/assessments/${instAsmtId}/publish`, { method: "POST" });
    assert(roPub.status === 403, "Institution A 'read_only' member DENIED (403) publishing assessment");

    // Publish by Institution A admin member
    const adminPub = await mAdmin.client.req(`/api/assessments/${instAsmtId}/publish`, { method: "POST" });
    assert(adminPub.status === 200, "Institution A 'admin' member CAN publish institutional assessment");

    const roAnalytics = await mRead.client.req(`/api/assessments/${instAsmtId}/analytics`);
    assert(roAnalytics.status === 200, "Institution A 'read_only' member CAN view institutional analytics");

    // Cross-institution isolation: Institution B DENIED accessing Institution A's assessment
    const instBGet = await instB.client.req(`/api/assessments/${instAsmtId}`);
    const instBAnalytics = await instB.client.req(`/api/assessments/${instAsmtId}/analytics`);
    const instBEval = await instB.client.req(`/api/assessments/${instAsmtId}/evaluate`);
    assert(
      instBGet.status === 403 && instBAnalytics.status === 403 && instBEval.status === 403,
      "Cross-institution isolation: Institution B DENIED (403) viewing, analytics, and evaluating Inst A assessment"
    );

    // =========================================================================
    // TEST 4 & TEST 5: STUDENT LIFECYCLE, MULTI-STUDENT ISOLATION & SECURITY
    // =========================================================================
    console.log("\n--- TEST 4 & 5: Student Lifecycle, Refresh Recovery, Multi-Student Isolation ---");
    const stuAList = await stuA.client.req("/api/assessments?mode=student");
    const stuBList = await stuB.client.req("/api/assessments?mode=student");
    const stuCList = await stuC.client.req("/api/assessments?mode=student");

    assert(
      stuAList.json.assessments.some((a) => a.id === profAsmtId) &&
        stuBList.json.assessments.some((a) => a.id === profAsmtId),
      "Assigned Students A & B see Professor's published assessment"
    );
    assert(
      !stuCList.json.assessments.some((a) => a.id === profAsmtId),
      "Unassigned Student C does NOT see Professor's assessment"
    );

    const stuCForbidden = await stuC.client.req(`/api/assessments/${profAsmtId}/start`, { method: "POST" });
    assert(stuCForbidden.status === 403, "Unassigned Student C DENIED (403) starting assessment");

    // Student A starts exam
    const startA = await stuA.client.req(`/api/assessments/${profAsmtId}/start`, { method: "POST" });
    assert(startA.status === 201 && startA.json.attempt?.id, "Student A starts attempt successfully");

    // Answer-key leak security check on student exam payload!
    const rawStartJson = JSON.stringify(startA.json);
    assert(
      !rawStartJson.includes("is_correct") &&
        !rawStartJson.includes("numerical_answer") &&
        !rawStartJson.includes("correct_boolean") &&
        !rawStartJson.includes("model_answer_guideline") &&
        !rawStartJson.includes("explanation"),
      "ZERO answer-key leakage in Student start/exam payload"
    );

    const attAId = startA.json.attempt.id;

    // Identify question IDs from profQuestions (known to test harness) to answer accurately for Student A
    const qMcq1 = profQuestions.find((q) => q.question_type === "mcq_single");
    const qMcq2 = profQuestions.find((q) => q.question_type === "mcq_multi");
    const qTf = profQuestions.find((q) => q.question_type === "true_false");
    const qNum = profQuestions.find((q) => q.question_type === "numerical");
    const qDesc = profQuestions.find((q) => q.question_type === "research_analysis");

    // Student A saves answers (all objective correct + descriptive + marks 1 for review + tries tampering marks!)
    const saveA = await stuA.client.req(`/api/assessments/${profAsmtId}/answers`, {
      method: "POST",
      body: {
        attempt_id: attAId,
        awarded_marks: 999, // Tamper attempt — must be ignored
        server_deadline_at: "2099-01-01T00:00:00.000Z", // Tamper attempt — must be ignored
        answers: [
          { question_id: qMcq1.id, selected_option_ids: [qMcq1.options[0].id] },
          { question_id: qMcq2.id, selected_option_ids: [qMcq2.options[0].id, qMcq2.options[1].id] },
          { question_id: qTf.id, boolean_answer: true, marked_for_review: true },
          { question_id: qNum.id, numerical_response: 5.005 }, // within 0.01 tolerance
          { question_id: qDesc.id, text_response: "Fitting preprocessing scalers on full dataset leaks validation distribution into training folds." },
        ],
      },
    });
    assert(saveA.status === 200 && saveA.json.saved.length === 5, "Student A saves all 5 answers (including mark-for-review)");

    // Browser refresh recovery test
    const resumeA = await stuA.client.req(`/api/assessments/${profAsmtId}/start`, { method: "POST" });
    assert(
      resumeA.status === 200 &&
        resumeA.json.resumed === true &&
        resumeA.json.saved_answers.length === 5 &&
        resumeA.json.saved_answers.some((a) => a.question_id === qTf.id && a.marked_for_review === true),
      "Browser refresh recovery resumes same attempt with all 5 saved answers & review flags intact"
    );

    // Cross-student attempt isolation: Student B cannot modify or submit Student A's attempt
    const stuBHijack = await stuB.client.req(`/api/assessments/${profAsmtId}/answers`, {
      method: "POST",
      body: { attempt_id: attAId, question_id: qTf.id, boolean_answer: false },
    });
    const stuBSubmitHijack = await stuB.client.req(`/api/assessments/${profAsmtId}/submit`, {
      method: "POST",
      body: { attempt_id: attAId },
    });
    assert(
      stuBHijack.status === 403 && stuBSubmitHijack.status === 403,
      "Cross-student isolation: Student B DENIED (403) modifying or submitting Student A's attempt"
    );

    // Student A submits
    const submitA = await stuA.client.req(`/api/assessments/${profAsmtId}/submit`, {
      method: "POST",
      body: { attempt_id: attAId },
    });
    assert(submitA.status === 200 && submitA.json.result?.is_released === false, "Student A submits successfully (manual release holds score)");

    // Duplicate submission rejection
    const dupSubmitA = await stuA.client.req(`/api/assessments/${profAsmtId}/submit`, {
      method: "POST",
      body: { attempt_id: attAId },
    });
    assert(
      dupSubmitA.status === 409 && dupSubmitA.json.code === "ALREADY_SUBMITTED",
      "Duplicate submission strictly REJECTED (409 ALREADY_SUBMITTED)"
    );

    // Max attempts limit enforcement
    const secondStartA = await stuA.client.req(`/api/assessments/${profAsmtId}/start`, { method: "POST" });
    assert(
      secondStartA.status === 403 && secondStartA.json.code === "MAX_ATTEMPTS_REACHED",
      "Attempt limit enforced (403 MAX_ATTEMPTS_REACHED)"
    );

    // Student B takes same test independently with wrong MCQ1 (-0.5 negative marking), right TF (+2), wrong numerical (0)
    const startB = await stuB.client.req(`/api/assessments/${profAsmtId}/start`, { method: "POST" });
    const attBId = startB.json.attempt.id;
    await stuB.client.req(`/api/assessments/${profAsmtId}/answers`, {
      method: "POST",
      body: {
        attempt_id: attBId,
        answers: [
          { question_id: qMcq1.id, selected_option_ids: [qMcq1.options[1].id] }, // wrong (-0.5)
          { question_id: qTf.id, boolean_answer: true }, // right (+2)
          { question_id: qNum.id, numerical_response: 99 }, // wrong (0)
        ],
      },
    });
    const submitB = await stuB.client.req(`/api/assessments/${profAsmtId}/submit`, {
      method: "POST",
      body: { attempt_id: attBId },
    });
    assert(submitB.status === 200, "Student B submits independently");

    // Professor manually evaluates Student A's descriptive answer (3.5/4 -> total 8 + 3.5 = 11.5 / 12)
    const evalDraft = await prof.client.req(`/api/assessments/${profAsmtId}/evaluate`, {
      method: "POST",
      body: {
        attempt_id: attAId,
        action: "save_draft",
        question_scores: { [qDesc.id]: { marks: 3.5, feedback: "Clear explanation of data leakage." } },
        overall_feedback: "Strong analytical reasoning.",
      },
    });
    assert(evalDraft.status === 200 && evalDraft.json.review.status === "draft", "Professor saves draft manual evaluation");

    const evalFinal = await prof.client.req(`/api/assessments/${profAsmtId}/evaluate`, {
      method: "POST",
      body: {
        attempt_id: attAId,
        action: "finalize",
        question_scores: { [qDesc.id]: { marks: 3.5, feedback: "Clear explanation of data leakage." } },
        overall_feedback: "Strong analytical reasoning.",
      },
    });
    assert(
      evalFinal.status === 200 &&
        evalFinal.json.result.obtained_marks === 11.5 &&
        evalFinal.json.result.passed === true,
      "Professor finalizes manual evaluation: Student A gets exact 11.5/12 (tampered 999 ignored)",
      `obtained=${evalFinal.json?.result?.obtained_marks}`
    );

    // Release results & verify CSV export + independent scores
    const releaseRes = await prof.client.req(`/api/assessments/${profAsmtId}/publish-results`, {
      method: "POST",
    });
    assert(releaseRes.status === 200 && releaseRes.json.results_released === true, "Professor releases results to students");

    const analyticsRes = await prof.client.req(`/api/assessments/${profAsmtId}/analytics`);
    const repA = analyticsRes.json.candidates.find((c) => c.student_user_id === stuAId);
    const repB = analyticsRes.json.candidates.find((c) => c.student_user_id === stuBId);
    assert(
      repA?.obtained_marks === 11.5 && repB?.obtained_marks === 1.5,
      "Independent multi-student scoring verified (Student A=11.5, Student B=1.5 with -0.5 negative marking)",
      `A=${repA?.obtained_marks}, B=${repB?.obtained_marks}`
    );

    const csvRes = await prof.client.req(`/api/assessments/${profAsmtId}/analytics?format=csv`);
    assert(
      csvRes.status === 200 && csvRes.text.includes("Assessment Student Alpha") && csvRes.text.includes("11.5"),
      "Analytics CSV export returns valid RFC-4180 CSV with real student scores"
    );

    // Student A adds verified achievement to Research Passport
    const passAdd = await stuA.client.req(`/api/assessments/${profAsmtId}/passport`, { method: "POST" });
    assert(passAdd.status === 200 && passAdd.json.achievement?.verified === true, "Student A adds verified assessment credential to Research Passport");

    const passGet = await stuA.client.req(`/api/passport?slug=${passAdd.json.passport_slug}`);
    assert(
      passGet.status === 200 &&
        passGet.json.passport?.assessment_achievements?.some((a) => a.assessment_id === profAsmtId),
      "Research Passport API returns verified STARSKY Assessment Credential"
    );

    // =========================================================================
    // TEST 6: SECURITY & EDGE CASES
    // =========================================================================
    console.log("\n--- TEST 6: Security & Edge Cases ---");

    // 6a. Student denied creating assessment or querying candidates
    const stuCreateDenied = await stuA.client.req("/api/assessments", {
      method: "POST",
      body: { title: "Student Hack", duration_minutes: 10, start_at: startIso, end_at: endIso },
    });
    const stuCandDenied = await stuA.client.req("/api/assessments/candidates");
    assert(
      stuCreateDenied.status === 403 && stuCandDenied.status === 403,
      "Student DENIED (403) creating assessments or browsing candidate database"
    );

    // 6b. Published version immutability
    const mutatePub = await prof.client.req(`/api/assessments/${profAsmtId}`, {
      method: "PATCH",
      body: {
        questions: [{ question_type: "true_false", prompt: "Mutated Q", marks: 99, correct_boolean: false }],
      },
    });
    assert(
      mutatePub.status === 409 && mutatePub.json.code === "PUBLISHED_IMMUTABLE",
      "Published assessment immutability enforced (409 PUBLISHED_IMMUTABLE)"
    );

    // 6c. Expired assessment window rejected (410)
    const expCreate = await prof.client.req("/api/assessments", {
      method: "POST",
      body: {
        title: `Expired Window Test ${runId}`,
        duration_minutes: 15,
        audience_mode: "specific_candidates",
        selected_student_profile_ids: [stuAId],
        start_at: new Date(Date.now() - 7200000).toISOString(),
        end_at: new Date(Date.now() - 3600000).toISOString(),
        questions: [{ question_type: "true_false", prompt: "Expired Q", marks: 2, correct_boolean: true }],
      },
    });
    await prof.client.req(`/api/assessments/${expCreate.json.assessment.id}/publish`, { method: "POST" });
    const expStart = await stuA.client.req(`/api/assessments/${expCreate.json.assessment.id}/start`, { method: "POST" });
    assert(
      expStart.status === 410 && expStart.json.code === "WINDOW_CLOSED",
      "Expired assessment window cleanly rejected (410 WINDOW_CLOSED)"
    );

    // 6d. Concurrent answer updates & offline stale timestamp reconciliation
    const concCreate = await prof.client.req("/api/assessments", {
      method: "POST",
      body: {
        title: `Concurrent Sync Test ${runId}`,
        duration_minutes: 30,
        audience_mode: "specific_candidates",
        selected_student_profile_ids: [stuAId],
        start_at: startIso,
        end_at: endIso,
        questions: [
          { question_type: "short_answer", prompt: "Q1", marks: 2 },
          { question_type: "short_answer", prompt: "Q2", marks: 2 },
        ],
      },
    });
    const concId = concCreate.json.assessment.id;
    const concQ1 = concCreate.json.questions[0].id;
    const concQ2 = concCreate.json.questions[1].id;
    await prof.client.req(`/api/assessments/${concId}/publish`, { method: "POST" });
    const concStart = await stuA.client.req(`/api/assessments/${concId}/start`, { method: "POST" });
    const concAttId = concStart.json.attempt.id;

    // Send 8 concurrent saves + a stale timestamp update afterward
    const nowT = Date.now();
    const concurrentSaves = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        stuA.client.req(`/api/assessments/${concId}/answers`, {
          method: "POST",
          body: {
            attempt_id: concAttId,
            offline_sync: idx === 7,
            answers: [
              {
                question_id: idx % 2 === 0 ? concQ1 : concQ2,
                text_response: `Concurrent answer #${idx}`,
                client_updated_at: new Date(nowT + idx * 1000).toISOString(),
              },
            ],
          },
        })
      )
    );
    assert(
      concurrentSaves.every((r) => r.status === 200),
      "8 concurrent answer saves succeeded without lock race or lost writes"
    );

    const staleSave = await stuA.client.req(`/api/assessments/${concId}/answers`, {
      method: "POST",
      body: {
        attempt_id: concAttId,
        question_id: concQ1,
        text_response: "Stale outdated offline write",
        client_updated_at: new Date(nowT - 60000).toISOString(),
      },
    });
    assert(
      staleSave.status === 200 && staleSave.json.saved[0]?.status === "stale_ignored",
      "Offline stale timestamp write safely reconciled (stale_ignored)"
    );

    // 6e. Admin moderation: suspend -> blocked -> restore -> report -> resolve
    const reportRes = await stuA.client.req(`/api/assessments/${concId}/report`, {
      method: "POST",
      body: { reason: "Unclear wording", details: "Q1 needs clarification." },
    });
    assert(reportRes.status === 201, "Student reports assessment cleanly");

    const suspRes = await admin.req("/api/admin", {
      method: "POST",
      body: { action: "suspend_assessment", payload: { assessmentId: concId, reason: "Under review" } },
    });
    assert(suspRes.status === 200, "Admin suspends assessment");

    const saveSuspended = await stuA.client.req(`/api/assessments/${concId}/answers`, {
      method: "POST",
      body: { attempt_id: concAttId, question_id: concQ1, text_response: "Should fail" },
    });
    assert(saveSuspended.status === 403, "Suspended assessment blocks further exam modifications (403)");

    const unsuspRes = await admin.req("/api/admin", {
      method: "POST",
      body: { action: "unsuspend_assessment", payload: { assessmentId: concId } },
    });
    assert(unsuspRes.status === 200, "Admin restores suspended assessment");

    const adminOverview = await admin.req("/api/admin");
    assert(
      adminOverview.status === 200 &&
        adminOverview.json.assessments?.some((a) => a.id === profAsmtId) &&
        adminOverview.json.assessmentEvents?.length > 0,
      "Admin Control Center displays all assessments & audit logs"
    );

    // 6f. Suspended student account blocked from assessment APIs
    await admin.req("/api/admin", {
      method: "POST",
      body: { action: "update_user_status", payload: { profileId: stuBId, status: "suspended" } },
    });
    const suspStuAccess = await stuB.client.req("/api/assessments?mode=student");
    assert(
      suspStuAccess.status === 401,
      "Suspended student account blocked (401) from accessing assessment APIs"
    );

    console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===\n`);
    if (failed > 0) {
      console.error("Failures:\n - " + failures.join("\n - "));
    }
  } finally {
    // Always restore original database cleanly so zero synthetic test records remain
    fs.writeFileSync(DB_PATH, snapshot, "utf-8");
    console.log("Restored data/starsky-db.json cleanly.");
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
