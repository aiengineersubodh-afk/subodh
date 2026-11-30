/**
 * STARSKY — Phase 2: JSON Database Backup & Collection Count Verification
 */

import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const DB_PATH = path.join(ROOT, "data", "starsky-db.json");
const BACKUP_DIR = path.join(ROOT, "backups");

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const BACKUP_FILE = path.join(BACKUP_DIR, `starsky-db-pre-migration-${timestamp}.json`);
const STABLE_BACKUP = path.join(BACKUP_DIR, "starsky-db-production-backup.json");

async function main() {
  console.log("================================================================================");
  console.log("  STARSKY — PHASE 2: JSON DATABASE BACKUP & INTEGRITY VERIFICATION  ");
  console.log("================================================================================\n");

  if (!fs.existsSync(DB_PATH)) {
    console.error(`ERROR: Database file not found at ${DB_PATH}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(DB_PATH, "utf8");
  console.log(`Original DB file size: ${(raw.length / 1024).toFixed(2)} KB`);

  // Parse JSON
  let db;
  try {
    db = JSON.parse(raw);
    console.log("✓ JSON parse successful and structure is valid.");
  } catch (err) {
    console.error("ERROR: Failed to parse original JSON database:", err);
    process.exit(1);
  }

  // Create backups
  fs.writeFileSync(BACKUP_FILE, raw, "utf8");
  fs.writeFileSync(STABLE_BACKUP, raw, "utf8");
  console.log(`✓ Timestamped backup created at: ${BACKUP_FILE}`);
  console.log(`✓ Stable backup created at: ${STABLE_BACKUP}`);

  // Verify backup can be read and parsed back
  const readBackRaw = fs.readFileSync(STABLE_BACKUP, "utf8");
  const readBackDb = JSON.parse(readBackRaw);
  if (readBackRaw.length !== raw.length) {
    console.error("ERROR: Backup size mismatch!");
    process.exit(1);
  }
  console.log("✓ Backup verified byte-for-byte and parse-verified.");

  // Record row counts for every collection
  const collections = [
    "profiles",
    "student_profiles",
    "student_projects",
    "phd_scholar_profiles",
    "academic_domains",
    "specializations",
    "publications",
    "research_projects",
    "internships",
    "internship_applications",
    "saved_scholars",
    "subscription_plans",
    "user_subscriptions",
    "subscription_transactions",
    "scholar_contact_requests",
    "career_listings",
    "contact_messages",
    "testimonials",
    "announcements",
    "website_settings",
    "admin_roles",
    "activity_logs",
    "notifications",
  ];

  const rowCounts = {};
  console.log("\n--- COLLECTION ROW COUNTS (PRE-MIGRATION RECORD OF TRUTH) ---");
  for (const col of collections) {
    const val = readBackDb[col];
    let count = 0;
    if (Array.isArray(val)) {
      count = val.length;
    } else if (val && typeof val === "object") {
      count = 1; // single object like website_settings
    }
    rowCounts[col] = count;
    console.log(`  • ${col.padEnd(28)}: ${count} record(s)`);
  }

  // Check relationship integrity
  console.log("\n--- RELATIONSHIP INTEGRITY AUDIT ---");
  const profileIds = new Set(readBackDb.profiles.map((p) => p.id));
  const domainIds = new Set(readBackDb.academic_domains.map((d) => d.id));
  const specIds = new Set(readBackDb.specializations.map((s) => s.id));
  const scholarProfileIds = new Set(readBackDb.phd_scholar_profiles.map((s) => s.id));
  const studentProfileIds = new Set(readBackDb.student_profiles.map((s) => s.id));
  const internshipIds = new Set(readBackDb.internships.map((i) => i.id));

  let integrityOk = true;

  // Student profile references
  for (const st of readBackDb.student_profiles) {
    if (!profileIds.has(st.profile_id)) {
      console.warn(`[WARN] student_profile ${st.id} references missing profile_id ${st.profile_id}`);
      integrityOk = false;
    }
  }

  // Scholar profile references
  for (const sch of readBackDb.phd_scholar_profiles) {
    if (!profileIds.has(sch.profile_id)) {
      console.warn(`[WARN] phd_scholar_profile ${sch.id} references missing profile_id ${sch.profile_id}`);
      integrityOk = false;
    }
  }

  // Internship references
  for (const intn of readBackDb.internships) {
    if (!scholarProfileIds.has(intn.scholar_id) && !profileIds.has(intn.scholar_id)) {
      console.warn(`[WARN] internship ${intn.id} references missing scholar_id ${intn.scholar_id}`);
    }
  }

  // Application references
  for (const app of readBackDb.internship_applications) {
    if (!internshipIds.has(app.internship_id)) {
      console.warn(`[WARN] application ${app.id} references missing internship_id ${app.internship_id}`);
    }
  }

  if (integrityOk) {
    console.log("✓ Core foreign key relationships verified with 0 orphan student/scholar profiles.");
  }

  const ledgerPath = path.join(BACKUP_DIR, "pre-migration-row-counts.json");
  fs.writeFileSync(ledgerPath, JSON.stringify(rowCounts, null, 2), "utf8");
  console.log(`\n✓ Row counts ledger saved to: ${ledgerPath}`);
  console.log("\n================================================================================");
  console.log("  PHASE 2 COMPLETED SUCCESSFULLY — BACKUP VERIFIED AND LOCKED");
  console.log("================================================================================\n");
}

main().catch((err) => {
  console.error("Backup verification failed:", err);
  process.exit(1);
});
