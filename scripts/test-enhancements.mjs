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

async function runEnhancementsAudit() {
  console.log("=================================================");
  console.log("   STARSKY ENHANCEMENTS & SUCCESS STORIES AUDIT  ");
  console.log("=================================================\n");

  // 1. Public Success Stories API
  console.log("--- 1. Public Success Stories API ---");
  {
    const res = await fetch(`${BASE_URL}/api/success-stories`);
    assert(res.status === 200, "Public /api/success-stories returns 200 OK");
    const data = await res.json();
    assert(data.success === true, "Response has success: true");
    assert(Array.isArray(data.stories) && data.stories.length >= 6, `Returned ${data.stories?.length} published stories`);
    
    // Verify only published stories returned
    const nonPublished = data.stories.filter((s) => s.status !== "published");
    assert(nonPublished.length === 0, "All public stories are strictly status: published");

    // Single story by slug
    const firstStory = data.stories[0];
    const slugRes = await fetch(`${BASE_URL}/api/success-stories?slug=${firstStory.slug}`);
    assert(slugRes.status === 200, `Single story lookup by slug '${firstStory.slug}' returns 200`);
    const slugData = await slugRes.json();
    assert(slugData.story?.id === firstStory.id, "Story details correctly retrieved by slug");

    // Non-existent slug
    const fakeRes = await fetch(`${BASE_URL}/api/success-stories?slug=non-existent-fake-slug-9999`);
    assert(fakeRes.status === 404, "Non-existent slug returns 404 Not Found");
  }

  // 2. Public Page and Homepage Integration
  console.log("\n--- 2. Public Pages & Navigation Routes ---");
  {
    const pageRes = await fetch(`${BASE_URL}/success-stories`);
    assert(pageRes.status === 200, "GET /success-stories page responds 200 OK");
    const pageHtml = await pageRes.text();
    assert(pageHtml.includes("Research Collaborations That Shaped Careers"), "Success Stories hero heading present");
    assert(pageHtml.includes("Sample Case Studies"), "Demonstration disclaimer banner present");

    const homeRes = await fetch(`${BASE_URL}/`);
    assert(homeRes.status === 200, "GET / responds 200 OK");
    const homeHtml = await homeRes.text();
    assert(homeHtml.includes("Research Mentorship Success Stories"), "Homepage includes Success Stories Showcase");
    assert(homeHtml.includes("/success-stories"), "Homepage links to /success-stories");
  }

  // 3. Navigation Route Verification (All 10 Routes in Hamburger Menu)
  console.log("\n--- 3. Hamburger Menu 10 Routes Integrity ---");
  {
    const routes = [
      "/",
      "/explore?tab=domains",
      "/knowledge-hub",
      "/institutions",
      "/trust-and-verification",
      "/explore?tab=scholars",
      "/success-stories",
      "/about",
      "/contact",
      "/careers",
    ];

    for (const route of routes) {
      const rRes = await fetch(`${BASE_URL}${route}`);
      assert(rRes.status === 200, `Route '${route}' responds 200 OK`);
    }
  }

  // 4. Admin Success Stories CMS & Security Controls
  console.log("\n--- 4. Admin Success Stories CRUD & Security ---");
  {
    // Unauthenticated POST /api/admin
    const unauthRes = await fetch(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_success_story", payload: { title: "Hacked Story" } }),
    });
    assert(unauthRes.status === 401 || unauthRes.status === 403, "Unauthenticated save_success_story rejected with 401/403");

    // Authenticate Admin
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: envAdminEmail, password: envAdminPassword }),
    });
    assert(adminLoginRes.status === 200, "Admin logged in successfully");
    const adminCookie = extractCookieHeader(adminLoginRes);

    // Verify GET /api/admin returns successStories collection
    const adminGet = await fetch(`${BASE_URL}/api/admin`, { headers: { Cookie: adminCookie } });
    assert(adminGet.status === 200, "GET /api/admin returned 200 OK");
    const adminData = await adminGet.json();
    assert(Array.isArray(adminData.successStories), "Admin payload includes successStories collection");

    // 4.1 Admin Create Draft Story
    const testTitle = `Audit Test Story ${Date.now()}`;
    const createRes = await fetch(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        action: "save_success_story",
        payload: {
          title: testTitle,
          person_name: "Test Protagonist",
          person_role: "Student Researcher",
          academic_domain: "Engineering & Computer Science",
          institution_name: "Test Institute",
          summary: "Audit test summary preview.",
          full_story: "Audit test full story narrative.",
          achievement: "Audit test achievement outcome.",
          status: "draft",
          is_featured: false,
          display_order: 99,
        },
      }),
    });
    assert(createRes.status === 200, "Admin created new draft success story");
    const createData = await createRes.json();
    assert(createData.success === true && Boolean(createData.story?.id), "Story created with unique ID");
    const createdId = createData.story.id;
    const createdSlug = createData.story.slug;

    // 4.2 Verify draft story is NOT visible in public API
    const publicCheck = await fetch(`${BASE_URL}/api/success-stories`);
    const pubCheckData = await publicCheck.json();
    const foundInPublic = pubCheckData.stories?.some((s) => s.id === createdId);
    assert(foundInPublic === false, "Draft story is strictly hidden from public API");

    // 4.3 Admin Update and Publish Story
    const updateRes = await fetch(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        action: "save_success_story",
        payload: {
          id: createdId,
          title: `${testTitle} (Published)`,
          status: "published",
        },
      }),
    });
    assert(updateRes.status === 200, "Admin updated and published story");

    // 4.4 Verify story is NOW visible in public API
    const publicCheck2 = await fetch(`${BASE_URL}/api/success-stories`);
    const pubCheckData2 = await publicCheck2.json();
    const foundInPublic2 = pubCheckData2.stories?.some((s) => s.id === createdId);
    assert(foundInPublic2 === true, "Published story is now visible in public API");

    // 4.5 Admin Delete Story
    const deleteRes = await fetch(`${BASE_URL}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        action: "delete_success_story",
        payload: { id: createdId },
      }),
    });
    assert(deleteRes.status === 200, "Admin deleted test story (Cleanup OK)");

    // 4.6 Verify deletion from public API
    const publicCheck3 = await fetch(`${BASE_URL}/api/success-stories`);
    const pubCheckData3 = await publicCheck3.json();
    const foundInPublic3 = pubCheckData3.stories?.some((s) => s.id === createdId);
    assert(foundInPublic3 === false, "Deleted story completely removed from public API");
  }

  console.log("\n=================================================");
  console.log(`ENHANCEMENTS AUDIT: ${passedTests}/${totalTests} Passed (${failedTests} Failed)`);
  console.log("=================================================");

  if (failedTests > 0) process.exit(1);
}

runEnhancementsAudit().catch((e) => {
  console.error("Enhancement audit error:", e);
  process.exit(1);
});
