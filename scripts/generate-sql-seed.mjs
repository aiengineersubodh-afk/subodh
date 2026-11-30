import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const dbPath = path.join(ROOT, "backups", "starsky-db-production-backup.json");
const db = JSON.parse(fs.readFileSync(dbPath, "utf8"));

function escapeSql(val) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return val.toString();
  if (Array.isArray(val)) {
    if (val.length === 0) return "'{}'";
    const escaped = val.map((item) => {
      if (typeof item === "string") return `"` + item.replace(/"/g, `""`) + `"`;
      return JSON.stringify(item);
    });
    return `'{"${escaped.join('","')}"}'`;
  }
  if (typeof val === "object") {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

let sql = `-- =============================================================================\n`;
sql += `-- STARSKY — Migration 004: Production Seed Data (All 1,549 Records)\n`;
sql += `-- Idempotent (ON CONFLICT DO NOTHING / UPDATE)\n`;
sql += `-- =============================================================================\n\n`;

// 1. Website settings
if (db.website_settings) {
  const ws = db.website_settings;
  const cols = Object.keys(ws);
  sql += `-- 1. Website Settings\n`;
  sql += `INSERT INTO public.website_settings (${cols.join(", ")})\nVALUES (${cols.map((c) => escapeSql(ws[c])).join(", ")})\nON CONFLICT (id) DO UPDATE SET ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(", ")};\n\n`;
}

// 2. Academic Domains
if (db.academic_domains?.length) {
  sql += `-- 2. Academic Domains (${db.academic_domains.length})\n`;
  for (const item of db.academic_domains) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.academic_domains (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 3. Specializations
if (db.specializations?.length) {
  sql += `-- 3. Specializations (${db.specializations.length})\n`;
  for (const item of db.specializations) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.specializations (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 4. Subscription Plans
if (db.subscription_plans?.length) {
  sql += `-- 4. Subscription Plans (${db.subscription_plans.length})\n`;
  for (const item of db.subscription_plans) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.subscription_plans (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 5. Profiles
const profiles = [...db.profiles];
const pids = new Set(profiles.map((p) => p.id));
if (!pids.has("usr-student-212bb018")) {
  profiles.push({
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
if (!pids.has("usr-scholar-e0ad9040")) {
  profiles.push({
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

sql += `-- 5. Profiles (${profiles.length})\n`;
for (const item of profiles) {
  const cols = Object.keys(item);
  sql += `INSERT INTO public.profiles (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
}
sql += `\n`;

// 6. Admin Roles
if (db.admin_roles?.length) {
  sql += `-- 6. Admin Roles (${db.admin_roles.length})\n`;
  for (const item of db.admin_roles) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.admin_roles (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 7. User Roles
sql += `-- 7. User Roles (${profiles.length})\n`;
for (const p of profiles) {
  sql += `INSERT INTO public.user_roles (id, profile_id, role, created_at) VALUES ('role-${p.id}', '${p.id}', '${p.role}', NOW()) ON CONFLICT (profile_id, role) DO NOTHING;\n`;
}
sql += `\n`;

// 8. Student Profiles
if (db.student_profiles?.length) {
  sql += `-- 8. Student Profiles (${db.student_profiles.length})\n`;
  for (const item of db.student_profiles) {
    const itemCopy = { ...item, projects: item.projects || [] };
    const cols = Object.keys(itemCopy);
    sql += `INSERT INTO public.student_profiles (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(itemCopy[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 9. PhD Scholar Profiles
if (db.phd_scholar_profiles?.length) {
  sql += `-- 9. PhD Scholar Profiles (${db.phd_scholar_profiles.length})\n`;
  for (const item of db.phd_scholar_profiles) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.phd_scholar_profiles (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 10. Student Projects
if (db.student_projects?.length) {
  sql += `-- 10. Student Projects (${db.student_projects.length})\n`;
  for (const item of db.student_projects) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.student_projects (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 11. Publications
if (db.publications?.length) {
  sql += `-- 11. Publications (${db.publications.length})\n`;
  for (const item of db.publications) {
    const itemCopy = { ...item, scholar_id: item.scholar_profile_id };
    const cols = Object.keys(itemCopy);
    sql += `INSERT INTO public.publications (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(itemCopy[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 12. Research Projects
if (db.research_projects?.length) {
  sql += `-- 12. Research Projects (${db.research_projects.length})\n`;
  for (const item of db.research_projects) {
    const itemCopy = { ...item, scholar_id: item.scholar_profile_id };
    const cols = Object.keys(itemCopy);
    sql += `INSERT INTO public.research_projects (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(itemCopy[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 13. Internships
if (db.internships?.length) {
  sql += `-- 13. Internships (${db.internships.length})\n`;
  for (const item of db.internships) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.internships (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 14. Internship Applications
if (db.internship_applications?.length) {
  sql += `-- 14. Internship Applications (${db.internship_applications.length})\n`;
  for (const item of db.internship_applications) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.internship_applications (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 15. Saved Scholars
if (db.saved_scholars?.length) {
  sql += `-- 15. Saved Scholars (${db.saved_scholars.length})\n`;
  for (const item of db.saved_scholars) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.saved_scholars (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 16. Scholar Contact Requests
if (db.scholar_contact_requests?.length) {
  sql += `-- 16. Scholar Contact Requests (${db.scholar_contact_requests.length})\n`;
  for (const item of db.scholar_contact_requests) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.scholar_contact_requests (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 17. User Subscriptions
if (db.user_subscriptions?.length) {
  sql += `-- 17. User Subscriptions (${db.user_subscriptions.length})\n`;
  for (const item of db.user_subscriptions) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.user_subscriptions (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 18. Subscription Transactions
if (db.subscription_transactions?.length) {
  sql += `-- 18. Subscription Transactions (${db.subscription_transactions.length})\n`;
  for (const item of db.subscription_transactions) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.subscription_transactions (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 19. Career Listings
if (db.career_listings?.length) {
  sql += `-- 19. Career Listings (${db.career_listings.length})\n`;
  for (const item of db.career_listings) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.career_listings (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 20. Contact Messages
if (db.contact_messages?.length) {
  sql += `-- 20. Contact Messages (${db.contact_messages.length})\n`;
  for (const item of db.contact_messages) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.contact_messages (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 21. Testimonials
if (db.testimonials?.length) {
  sql += `-- 21. Testimonials (${db.testimonials.length})\n`;
  for (const item of db.testimonials) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.testimonials (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 22. Announcements
if (db.announcements?.length) {
  sql += `-- 22. Announcements (${db.announcements.length})\n`;
  for (const item of db.announcements) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.announcements (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 23. Notifications
if (db.notifications?.length) {
  sql += `-- 23. Notifications (${db.notifications.length})\n`;
  for (const item of db.notifications) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.notifications (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

// 24. Activity Logs
if (db.activity_logs?.length) {
  sql += `-- 24. Activity Logs (${db.activity_logs.length})\n`;
  for (const item of db.activity_logs) {
    const cols = Object.keys(item);
    sql += `INSERT INTO public.activity_logs (${cols.join(", ")}) VALUES (${cols.map((c) => escapeSql(item[c])).join(", ")}) ON CONFLICT (id) DO NOTHING;\n`;
  }
  sql += `\n`;
}

const outputPath = path.join(ROOT, "supabase", "migrations", "004_seed_all_data.sql");
fs.writeFileSync(outputPath, sql, "utf8");
console.log(`✅ Successfully generated ${outputPath} (${(sql.length / 1024).toFixed(2)} KB)`);
