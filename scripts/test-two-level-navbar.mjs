import assert from "node:assert";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

async function runTests() {
  console.log("=================================================");
  console.log("   STARSKY TWO-LEVEL NAVBAR ARCHITECTURE AUDIT   ");
  console.log("=================================================");

  // 1. Fetch Homepage HTML
  console.log("\n--- 1. Checking Two-Level Header HTML Structure ---");
  const homeRes = await fetch(`${BASE_URL}/`);
  assert.strictEqual(homeRes.status, 200, "Homepage must return 200 OK");
  const html = await homeRes.text();

  // Verify Two Distinct Rows
  assert.ok(html.includes('data-nav-row="brand-account"'), "Header must contain Row 1 for Brand and Account");
  assert.ok(html.includes('data-nav-row="main-navigation"'), "Header must contain Row 2 for Main Website Navigation");
  console.log("  [PASS] Two distinct header rows present in DOM");

  // Verify Row 1: Brand and Account Elements
  assert.ok(html.includes("Open Navigation Menu"), "Row 1 must contain hamburger button");
  assert.ok(html.includes("STARSKY"), "Row 1 must contain STARSKY brand name");
  assert.ok(html.includes("Research Ecosystem"), "Row 1 must contain 'Research Ecosystem' tagline");
  assert.ok(html.includes("Login"), "Row 1 must contain Login button");
  assert.ok(html.includes("Create Account"), "Row 1 must contain Create Account primary CTA");
  console.log("  [PASS] Row 1 Brand (Hamburger, Logo, Tagline) and Account (Login, Create Account) verified");

  // Verify Zero Overlapping Isolation:
  // Home and STARSKY are in separate rows
  const row1Index = html.indexOf('data-nav-row="brand-account"');
  const row2Index = html.indexOf('data-nav-row="main-navigation"');
  const starskyIndex = html.indexOf("STARSKY", row1Index);
  const homeIndex = html.indexOf(">Home<", row2Index);
  const loginIndex = html.indexOf("Login", row1Index);
  const careersIndex = html.indexOf(">Careers<", row2Index);

  assert.ok(row1Index < row2Index, "Row 1 must appear before Row 2 in DOM");
  assert.ok(starskyIndex < row2Index, "STARSKY brand must be inside Row 1");
  assert.ok(homeIndex > row2Index, "Home navigation link must be strictly inside Row 2");
  assert.ok(loginIndex < row2Index, "Login button must be strictly inside Row 1");
  assert.ok(careersIndex > row2Index, "Careers navigation link must be strictly inside Row 2");
  console.log("  [PASS] Zero overlap verified: Brand/Login isolated in Row 1, Nav links isolated in Row 2");

  // 2. Verify all 10 Navigation Labels in Row 2
  console.log("\n--- 2. Verifying All 10 Navigation Items in Row 2 ---");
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

  // Slice Row 2 HTML only
  const row2Html = html.slice(row2Index, html.indexOf("Navigation Menu", row2Index + 100));

  for (const label of expectedLabels) {
    const encodedLabel = label.replace(/&/g, "&amp;");
    const found = row2Html.includes(`>${label}<`) || row2Html.includes(`>${encodedLabel}<`);
    assert.ok(found, `Row 2 must contain navigation item '${label}'`);
    console.log(`  [PASS] Row 2 navigation item present: "${label}"`);
  }

  // 3. Verify Layout & Active Indicator in Row 2
  console.log("\n--- 3. Verifying Spacing, Active Indicator & Overflow Rules ---");
  assert.ok(row2Html.includes("h-[2.5px] bg-[#2563EB]"), "Row 2 must render active blue bottom indicator");
  assert.ok(row2Html.includes("no-scrollbar"), "Row 2 must use no-scrollbar for smooth horizontal display");
  assert.ok(row2Html.includes("hidden md:block"), "Row 2 must be hidden on mobile (<md) and visible on desktop/tablet");
  console.log("  [PASS] Active blue indicator and responsive classes verified");

  // 4. Verify Visual Order: Row 1 -> Row 2 -> Main Content (Announcement / Hero)
  console.log("\n--- 4. Verifying Visual Order (Row 1 -> Row 2 -> Main Content Container) ---");
  const headerIndex = html.indexOf("<header");
  const headerCloseIndex = html.indexOf("</header>");
  const mainIndex = html.indexOf("<main");

  assert.ok(headerIndex < row1Index, "Row 1 must be inside <header>");
  assert.ok(row1Index < row2Index, "Row 1 must appear before Row 2");
  assert.ok(row2Index < headerCloseIndex, "Row 2 must be inside <header>");
  assert.ok(headerCloseIndex < mainIndex, "<header> (Row 1 & 2) must precede <main> container (Announcement & Hero)");
  console.log("  [PASS] Verified strict DOM hierarchy: <header>[Row 1 -> Row 2] precedes <main>[Announcement -> Hero]");

  // 5. Verify Hamburger Drawer Semantics & All 10 Navigation Links
  console.log("\n--- 5. Verifying Left Drawer & 10 Routes HTTP Status ---");
  assert.ok(html.includes("aria-label=\"Navigation Menu\""), "Left drawer must have navigation menu semantics");
  assert.ok(html.includes("10 Sections"), "Drawer directory must display 10 Sections badge");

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
  console.log("TWO-LEVEL NAVBAR AUDIT: ALL TESTS PASSED ✓");
  console.log("=================================================\n");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
