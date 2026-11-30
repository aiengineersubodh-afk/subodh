import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const ROOT = process.cwd();
const envLocalPath = path.join(ROOT, ".env.local");

// Load .env.local if present
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim();
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("❌ ERROR: Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local!");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function chunkUpsert(table, records, chunkSize = 50, onConflict = "id") {
  if (!records || records.length === 0) return { count: 0, error: null };
  let inserted = 0;
  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) {
      return { count: inserted, error: `[Table: ${table} chunk ${i}-${i + chunk.length}] ${error.message}` };
    }
    inserted += chunk.length;
  }
  return { count: inserted, error: null };
}

async function runMigration() {
  console.log("===============================================================================");
  console.log("🚀 STARSKY — IDEMPOTENT PRODUCTION DATA MIGRATION TO SUPABASE POSTGRESQL");
  console.log("===============================================================================");
  console.log(`Target Supabase URL: ${SUPABASE_URL}`);

  // 1. Preflight check: Check if academic_domains table exists
  console.log("\n[Preflight] Checking Supabase schema status...");
  const { data: testData, error: preflightError } = await supabase
    .from("academic_domains")
    .select("id")
    .limit(1);

  if (preflightError) {
    console.error("\n❌ PREFLIGHT CHECK FAILED:");
    console.error(`PostgREST error: ${preflightError.message}`);
    console.error("\n===============================================================================");
    console.error("ACTION REQUIRED BEFORE RUNNING THIS MIGRATION:");
    console.error("1. Open your Supabase Dashboard: https://supabase.com/dashboard");
    console.error("2. Navigate to SQL Editor in your project.");
    console.error("3. Paste and run the contents of:");
    console.error("   supabase/migrations/003_complete_starsky_production_schema.sql");
    console.error("4. Once migration 003 succeeds, re-run this script:");
    console.error("   node scripts/migrate-json-to-supabase.mjs");
    console.error("===============================================================================\n");
    process.exit(1);
  }

  console.log("✅ Supabase schema is ready and accessible. Proceeding with data migration...");

  // Load JSON Backup
  const backupPath = path.join(ROOT, "backups", "starsky-db-production-backup.json");
  const fallbackPath = path.join(ROOT, "data", "starsky-db.json");
  const sourcePath = fs.existsSync(backupPath) ? backupPath : fallbackPath;
  console.log(`\nReading source data from: ${sourcePath}`);
  const db = JSON.parse(fs.readFileSync(sourcePath, "utf8"));

  const results = {};
  const errors = [];

  // Helper for step execution
  async function executeStep(stepNum, totalSteps, name, table, items, chunkSize = 50) {
    process.stdout.write(`[${stepNum}/${totalSteps}] Migrating ${name} (${items?.length || (items ? 1 : 0)} records)... `);
    const records = Array.isArray(items) ? items : (items ? [items] : []);
    const { count, error } = await chunkUpsert(table, records, chunkSize);
    if (error) {
      console.log(`❌ ERROR`);
      console.error(`   ${error}`);
      errors.push({ table, error });
      results[table] = { status: "FAILED", count, total: records.length, error };
    } else {
      console.log(`✅ ${count} records upserted`);
      results[table] = { status: "SUCCESS", count, total: records.length };
    }
  }

  const TOTAL_STEPS = 24;

  // Step 1: Website Settings
  await executeStep(1, TOTAL_STEPS, "Website Settings", "website_settings", db.website_settings ? [db.website_settings] : []);

  // Step 2: Academic Domains
  await executeStep(2, TOTAL_STEPS, "Academic Domains", "academic_domains", db.academic_domains);

  // Step 3: Specializations
  await executeStep(3, TOTAL_STEPS, "Specializations", "specializations", db.specializations);

  // Step 4: Subscription Plans
  await executeStep(4, TOTAL_STEPS, "Subscription Plans", "subscription_plans", db.subscription_plans);

  // Step 5: Profiles (including synthetic placeholders for orphaned test records)
  const profilesMap = new Map((db.profiles || []).map((p) => [p.id, { ...p }]));

  // Check for orphaned student profile parent
  if (!profilesMap.has("usr-student-212bb018")) {
    profilesMap.set("usr-student-212bb018", {
      id: "usr-student-212bb018",
      email: "placeholder-student-212bb018@starsky.internal",
      full_name: "Legacy Test Student (Preserved)",
      avatar_url: "",
      phone: "",
      role: "student",
      status: "inactive",
      email_verified: false,
      onboarding_completed: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  // Check for orphaned scholar profile parent
  if (!profilesMap.has("usr-scholar-e0ad9040")) {
    profilesMap.set("usr-scholar-e0ad9040", {
      id: "usr-scholar-e0ad9040",
      email: "placeholder-scholar-e0ad9040@starsky.internal",
      full_name: "Legacy Test Scholar (Preserved)",
      avatar_url: "",
      phone: "",
      role: "scholar",
      status: "inactive",
      email_verified: false,
      onboarding_completed: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  const allProfiles = Array.from(profilesMap.values());
  await executeStep(5, TOTAL_STEPS, "User Profiles", "profiles", allProfiles);

  // Step 6: Admin Roles
  await executeStep(6, TOTAL_STEPS, "Admin Roles", "admin_roles", db.admin_roles);

  // Step 7: User Roles (derived from profiles)
  const userRoles = allProfiles.map((p) => ({
    id: `role-${p.id}`,
    profile_id: p.id,
    role: p.role,
    created_at: p.created_at || new Date().toISOString(),
  }));
  await executeStep(7, TOTAL_STEPS, "User Roles", "user_roles", userRoles);

  // Step 8: Student Profiles
  // Ensure projects array is JSONB compatible
  const sanitizedStudentProfiles = (db.student_profiles || []).map((sp) => ({
    ...sp,
    projects: sp.projects || [],
  }));
  await executeStep(8, TOTAL_STEPS, "Student Profiles", "student_profiles", sanitizedStudentProfiles);

  // Step 9: PhD Scholar Profiles
  await executeStep(9, TOTAL_STEPS, "PhD Scholar Profiles", "phd_scholar_profiles", db.phd_scholar_profiles);

  // Step 10: Student Projects
  await executeStep(10, TOTAL_STEPS, "Student Projects", "student_projects", db.student_projects);

  // Step 11: Publications
  const sanitizedPublications = (db.publications || []).map((pub) => ({
    ...pub,
    scholar_id: pub.scholar_profile_id,
  }));
  await executeStep(11, TOTAL_STEPS, "Publications", "publications", sanitizedPublications);

  // Step 12: Research Projects
  const sanitizedResearchProjects = (db.research_projects || []).map((rp) => ({
    ...rp,
    scholar_id: rp.scholar_profile_id,
  }));
  await executeStep(12, TOTAL_STEPS, "Research Projects", "research_projects", sanitizedResearchProjects);

  // Step 13: Internships
  await executeStep(13, TOTAL_STEPS, "Internships", "internships", db.internships);

  // Step 14: Internship Applications
  await executeStep(14, TOTAL_STEPS, "Internship Applications", "internship_applications", db.internship_applications);

  // Step 15: Saved Scholars
  await executeStep(15, TOTAL_STEPS, "Saved Scholars", "saved_scholars", db.saved_scholars);

  // Step 16: Scholar Contact Requests
  await executeStep(16, TOTAL_STEPS, "Scholar Contact Requests", "scholar_contact_requests", db.scholar_contact_requests);

  // Step 17: User Subscriptions
  await executeStep(17, TOTAL_STEPS, "User Subscriptions", "user_subscriptions", db.user_subscriptions);

  // Step 18: Subscription Transactions
  await executeStep(18, TOTAL_STEPS, "Subscription Transactions", "subscription_transactions", db.subscription_transactions);

  // Step 19: Career Listings
  await executeStep(19, TOTAL_STEPS, "Career Listings", "career_listings", db.career_listings);

  // Step 20: Contact Messages
  await executeStep(20, TOTAL_STEPS, "Contact Messages", "contact_messages", db.contact_messages);

  // Step 21: Testimonials
  await executeStep(21, TOTAL_STEPS, "Testimonials", "testimonials", db.testimonials);

  // Step 22: Announcements
  await executeStep(22, TOTAL_STEPS, "Announcements", "announcements", db.announcements);

  // Step 23: Notifications
  await executeStep(23, TOTAL_STEPS, "Notifications", "notifications", db.notifications, 100);

  // Step 24: Activity Logs
  await executeStep(24, TOTAL_STEPS, "Activity Logs", "activity_logs", db.activity_logs, 100);

  // Verification & Ledger Report
  console.log("\n===============================================================================");
  console.log("📊 MIGRATION VERIFICATION & SUMMARY");
  console.log("===============================================================================");
  let totalMigrated = 0;
  for (const [table, res] of Object.entries(results)) {
    console.log(`- ${table.padEnd(28)}: ${res.status} (${res.count}/${res.total} records)`);
    totalMigrated += res.count;
  }

  console.log("-------------------------------------------------------------------------------");
  console.log(`Total Records Migrated: ${totalMigrated}`);

  if (errors.length > 0) {
    console.error(`\n⚠️ Migration finished with ${errors.length} table errors:`);
    errors.forEach((e) => console.error(`  - ${e.table}: ${e.error}`));
    process.exit(1);
  } else {
    console.log("\n✅ ALL 23 COLLECTIONS SUCCESSFULLY MIGRATED TO SUPABASE POSTGRESQL!");
    console.log("===============================================================================");
  }
}

runMigration().catch((err) => {
  console.error("Unhandled migration failure:", err);
  process.exit(1);
});
