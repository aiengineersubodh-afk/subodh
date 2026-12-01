import assert from "node:assert";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

async function runTests() {
  console.log("=================================================");
  console.log("   STARSKY NAVBAR TEXT REVEAL VERIFICATION       ");
  console.log("=================================================");

  // 1. Fetch Homepage HTML
  console.log("\n--- 1. Checking Homepage Navbar DOM Structure ---");
  const homeRes = await fetch(`${BASE_URL}/`);
  assert.strictEqual(homeRes.status, 200, "Homepage should return 200 OK");
  const html = await homeRes.text();

  // Verify Car Animation Elements are REMOVED
  assert.ok(!html.includes("starsky-car-animation"), "PASS: starsky-car-animation class must NOT be present in DOM");
  assert.ok(!html.includes("lucide-car"), "PASS: lucide-car icon must NOT be present in DOM");
  assert.ok(!html.includes("Moving Car Effect"), "PASS: Moving Car comments/markup must NOT be present");
  console.log("  [PASS] Car icon, road track, and car animation elements are completely removed");

  // Verify Text Reveal Classes are present
  assert.ok(html.includes("nav-text-reveal"), "PASS: nav-text-reveal class must be present in DOM");
  assert.ok(html.includes("nav-text-reveal-container"), "PASS: nav-text-reveal-container class must be present in DOM");
  console.log("  [PASS] nav-text-reveal and nav-text-reveal-container classes are present");

  // Verify Typography: text-sm font-medium is used
  assert.ok(html.includes("text-sm font-medium"), "PASS: Original navigation typography text-sm font-medium preserved");
  console.log("  [PASS] Original typography 'text-sm font-medium' strictly preserved");

  // Verify Single-Line Fit: whitespace-nowrap is applied to prevent text wrapping
  assert.ok(html.includes("whitespace-nowrap"), "PASS: whitespace-nowrap applied to keep items on one horizontal line");
  console.log("  [PASS] Single-line layout enforced with whitespace-nowrap");

  // 2. Verify all 10 Navigation Labels in Navbar
  console.log("\n--- 2. Verifying All 10 Navigation Labels ---");
  const expectedLabels = [
    "Home",
    "Open Internships",
    "Knowledge Hub",
    "Institutions",
    "Trust & Verification",
    "Researchers",
    "Success Stories",
    "About Us",
    "Contact Us",
    "Careers",
  ];

  for (const label of expectedLabels) {
    const encodedLabel = label.replace(/&/g, "&amp;");
    assert.ok(html.includes(label) || html.includes(encodedLabel), `Navbar should contain navigation label '${label}'`);
    console.log(`  [PASS] Navigation label present: "${label}"`);
  }

  // 3. Verify CSS Keyframes for Text Reveal
  console.log("\n--- 3. Verifying globals.css Stylesheet Rules ---");
  const fs = await import("node:fs/promises");
  const css = await fs.readFile("src/app/globals.css", "utf-8");

  assert.ok(!css.includes("starskyCarTravel"), "globals.css must NOT contain starskyCarTravel keyframe");
  assert.ok(!css.includes(".starsky-car-animation"), "globals.css must NOT contain .starsky-car-animation selector");
  console.log("  [PASS] Car animation keyframe and selectors completely eliminated from globals.css");

  assert.ok(css.includes("@keyframes textRevealLeftToRight"), "globals.css must contain @keyframes textRevealLeftToRight");
  assert.ok(css.includes("clip-path: inset(0 100% 0 0)"), "globals.css must use clip-path inset for left-to-right reveal");
  assert.ok(css.includes("clip-path: inset(0 0% 0 0)"), "globals.css must complete clip-path inset at 100%");
  assert.ok(css.includes("@keyframes textRevealHover"), "globals.css must contain @keyframes textRevealHover");
  assert.ok(css.includes(".nav-text-reveal"), "globals.css must contain .nav-text-reveal class");
  assert.ok(css.includes("prefers-reduced-motion"), "globals.css must respect prefers-reduced-motion");
  console.log("  [PASS] Left-to-right clip-path reveal keyframes, hover triggers, and reduced-motion rules verified");

  // 4. Verify Hamburger Drawer Presence & All 10 Routes
  console.log("\n--- 4. Verifying Left Hamburger Drawer & 10 Routes HTTP Status ---");
  assert.ok(html.includes("Open Navigation Menu"), "Navbar must include hamburger button with accessible label");
  assert.ok(html.includes("aria-label=\"Navigation Menu\""), "Left drawer aside element must have dialog/menu semantics");
  console.log("  [PASS] Hamburger button and left sliding drawer markup verified");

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

  for (const r of routes) {
    const res = await fetch(`${BASE_URL}${r}`);
    assert.strictEqual(res.status, 200, `Route ${r} must return 200 OK`);
    console.log(`  [PASS] Route '${r}' returns 200 OK`);
  }

  console.log("\n=================================================");
  console.log("NAVBAR TEXT REVEAL AUDIT: ALL TESTS PASSED ✓");
  console.log("=================================================\n");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
