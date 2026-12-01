// Automated comprehensive integration verification script for STARSKY Platform Upgrade
// Tests all 5 priorities, Admin Control Centre, and Homepage/Navbar routes.

const BASE_URL = process.env.TEST_URL || "http://localhost:3000";

async function runTests() {
  console.log("==================================================================");
  console.log(`STARSKY COMPLETE PLATFORM UPGRADE INTEGRATION TEST SUITE`);
  console.log(`Target Base URL: ${BASE_URL}`);
  console.log("==================================================================\n");

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`TEST: ${name} ... `);
      await fn();
      console.log("PASSED \x1b[32m✓\x1b[0m");
      passed++;
    } catch (err) {
      console.log(`FAILED \x1b[31m✗\x1b[0m\n  Error: ${err.message}`);
      failed++;
    }
  }

  // 1. Home Page & Public Navigation
  await test("GET / (Homepage responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("STARSKY")) throw new Error("Homepage missing STARSKY branding");
    if (!html.includes("The STARSKY 5-Pillar Verification Standard")) {
      throw new Error("Homepage missing 5-Pillar Trust section");
    }
    if (!html.includes("STARSKY Research Passport")) {
      throw new Error("Homepage missing Research Passport showcase");
    }
    if (!html.includes("Knowledge Hub")) {
      throw new Error("Homepage missing Knowledge Hub showcase");
    }
  });

  // 2. Priority 1 — Trust & Verification
  await test("GET /trust-and-verification (Public trust explanation page responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/trust-and-verification`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("5-Pillar Verification Standard")) {
      throw new Error("Missing verification pillars description");
    }
    if (!html.includes("Government Identity Verification")) {
      throw new Error("Missing pillar 1");
    }
    if (!html.includes("Peer-Reviewed Research Record")) {
      throw new Error("Missing pillar 5");
    }
  });

  // 3. Priority 2 — Research Passport
  await test("GET /api/passport?slug=ananya-raghavan (Returns enriched research passport)", async () => {
    const res = await fetch(`${BASE_URL}/api/passport?slug=ananya-raghavan`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.passport) throw new Error("Invalid response body");
    if (data.passport.slug !== "ananya-raghavan") throw new Error("Passport slug mismatch");
    if (!Array.isArray(data.passport.experiences) || data.passport.experiences.length === 0) {
      throw new Error("Missing experiences in passport");
    }
    if (!Array.isArray(data.passport.publications) || data.passport.publications.length === 0) {
      throw new Error("Missing publications in passport");
    }
    if (!data.passport.metrics || typeof data.passport.metrics.collaborations_count !== "number") {
      throw new Error("Missing passport metrics");
    }
  });

  await test("GET /passport/ananya-raghavan (Public passport page responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/passport/ananya-raghavan`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("Research Passport")) {
      throw new Error("Missing Research Passport in HTML");
    }
  });

  // 4. Priority 3 — Opportunity Ecosystem & Milestones
  await test("GET /explore?tab=internships (Opportunities directory responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/explore?tab=internships`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  await test("GET /api/public (Taxonomy and opportunities returned)", async () => {
    const res = await fetch(`${BASE_URL}/api/public`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.internships) || data.internships.length === 0) {
      throw new Error("No internships returned");
    }
    const sample = data.internships[0].internship;
    if (!sample.title) throw new Error("Missing title in internship");
  });

  // 5. Priority 4 — Institutional Portal
  await test("GET /institutions (Institutional landing page responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/institutions`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("Institutional Partnership")) {
      throw new Error("Missing institutional partnership title");
    }
    if (!html.includes("Indian Institute of Science")) {
      throw new Error("Missing premier partner IISc");
    }
  });

  await test("GET /api/institutions (Returns verified institutions)", async () => {
    const res = await fetch(`${BASE_URL}/api/institutions`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.institutions)) {
      throw new Error("Invalid institutions response");
    }
    if (data.institutions.length < 5) {
      throw new Error(`Expected at least 5 premier institutions, got ${data.institutions.length}`);
    }
  });

  await test("POST /api/institutions/enquiry (Public partnership inquiry submission)", async () => {
    const payload = {
      institution_name: "Indian Institute of Technology Madras",
      institution_type: "University",
      country: "India",
      representative_name: "Prof. K. Ramamurthi",
      representative_email: "dean.research@iitm.ac.in",
      representative_phone: "+91 44 2257 8000",
      representative_designation: "Dean of Academic Research",
      estimated_students_scholars: "500+",
      areas_of_interest: ["Engineering & Computer Science", "Physical Sciences & Quantum"],
      message: "Exploring campus-wide rollout of STARSKY for doctoral research internship supervision.",
    };

    const res = await fetch(`${BASE_URL}/api/institutions/enquiry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Inquiry submission failed");
  });

  await test("GET /dashboard/institution (Institutional dashboard responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/dashboard/institution`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  // 6. Priority 5 — Knowledge Hub
  await test("GET /knowledge-hub (Editorial hub responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/knowledge-hub`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("STARSKY Knowledge Hub")) {
      throw new Error("Missing Knowledge Hub header");
    }
  });

  await test("GET /api/knowledge (Returns categories and articles)", async () => {
    const res = await fetch(`${BASE_URL}/api/knowledge`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!data.success) throw new Error("Invalid knowledge API response");
    if (!Array.isArray(data.categories) || data.categories.length < 12) {
      throw new Error(`Expected 12 academic categories, got ${data.categories?.length}`);
    }
    if (!Array.isArray(data.articles) || data.articles.length < 4) {
      throw new Error(`Expected at least 4 published articles, got ${data.articles?.length}`);
    }
  });

  await test("GET /knowledge-hub/undergraduate-to-first-author-neurips-roadmap (Article responds 200)", async () => {
    const res = await fetch(
      `${BASE_URL}/knowledge-hub/undergraduate-to-first-author-neurips-roadmap`
    );
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    if (!html.includes("Knowledge Hub")) {
      throw new Error("Missing article page header");
    }

    // Also verify API returns exact markdown content
    const apiRes = await fetch(
      `${BASE_URL}/api/knowledge?slug=undergraduate-to-first-author-neurips-roadmap`
    );
    if (apiRes.status !== 200) throw new Error(`API expected 200, got ${apiRes.status}`);
    const apiData = await apiRes.json();
    if (!apiData.success || !apiData.article?.content) {
      throw new Error("Missing article content from API");
    }
  });

  // 7. Priority 6 — Admin Control Centre
  await test("GET /admin (Admin panel responds 200)", async () => {
    const res = await fetch(`${BASE_URL}/admin`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  console.log("\n==================================================================");
  console.log(`TEST SUITE COMPLETE: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
