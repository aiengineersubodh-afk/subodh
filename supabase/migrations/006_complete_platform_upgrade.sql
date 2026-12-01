-- ==============================================================================
-- STARSKY COMPLETE PLATFORM UPGRADE MIGRATION (006)
-- Adds Trust & Verification, Research Passports, Advanced Opportunities & Milestones,
-- Institutional Partnership Portal, Knowledge Hub, and Audit Reports.
-- ==============================================================================

-- 1. Extend phd_scholar_profiles
ALTER TABLE IF EXISTS phd_scholar_profiles
  ADD COLUMN IF NOT EXISTS verified_badges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verification_categories JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS institution_id TEXT;

-- 2. Extend internships
ALTER TABLE IF EXISTS internships
  ADD COLUMN IF NOT EXISTS opportunity_type TEXT DEFAULT 'Research Internship',
  ADD COLUMN IF NOT EXISTS objectives JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS deliverables JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS prerequisites JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT TRUE;

-- 3. Extend internship_applications
ALTER TABLE IF EXISTS internship_applications
  ADD COLUMN IF NOT EXISTS interview_scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS interview_meeting_link TEXT,
  ADD COLUMN IF NOT EXISTS interview_notes TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- 4. Researcher Verification Requests
CREATE TABLE IF NOT EXISTS researcher_verifications (
  id TEXT PRIMARY KEY,
  scholar_profile_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  category TEXT NOT NULL,
  document_type TEXT NOT NULL,
  document_name TEXT NOT NULL,
  document_url TEXT NOT NULL,
  document_number TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'Pending Review',
  admin_feedback TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Research Passports
CREATE TABLE IF NOT EXISTS research_passports (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  headline TEXT NOT NULL,
  bio TEXT NOT NULL,
  research_domains JSONB DEFAULT '[]'::jsonb,
  skills JSONB DEFAULT '[]'::jsonb,
  primary_affiliation TEXT NOT NULL,
  orcid TEXT,
  google_scholar_id TEXT,
  visibility TEXT NOT NULL DEFAULT 'public',
  verified_status TEXT NOT NULL DEFAULT 'unverified',
  experiences JSONB DEFAULT '[]'::jsonb,
  publications JSONB DEFAULT '[]'::jsonb,
  achievements JSONB DEFAULT '[]'::jsonb,
  metrics JSONB DEFAULT '{"collaborations_count": 0, "projects_completed": 0, "mentorship_hours": 0, "endorsements_count": 0}'::jsonb,
  custom_links JSONB DEFAULT '[]'::jsonb,
  pdf_exported_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Project Milestones
CREATE TABLE IF NOT EXISTS project_milestones (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  internship_id TEXT NOT NULL,
  student_profile_id TEXT NOT NULL,
  scholar_profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  due_date TIMESTAMPTZ NOT NULL,
  deliverable_url TEXT,
  deliverable_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  feedback TEXT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Saved Opportunities
CREATE TABLE IF NOT EXISTS saved_opportunities (
  id TEXT PRIMARY KEY,
  student_profile_id TEXT NOT NULL,
  internship_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_profile_id, internship_id)
);

-- 8. Institutions
CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  country TEXT NOT NULL,
  state TEXT NOT NULL,
  city TEXT NOT NULL,
  website_url TEXT NOT NULL,
  logo_url TEXT,
  domain_email_suffix TEXT NOT NULL,
  accreditation TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  tier TEXT NOT NULL DEFAULT 'Standard',
  contact_person_name TEXT NOT NULL,
  contact_person_email TEXT NOT NULL,
  contact_person_phone TEXT NOT NULL,
  departments JSONB DEFAULT '[]'::jsonb,
  active_scholars_count INTEGER DEFAULT 0,
  active_internships_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Institution Members
CREATE TABLE IF NOT EXISTS institution_members (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'read_only',
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Partnership Enquiries
CREATE TABLE IF NOT EXISTS partnership_enquiries (
  id TEXT PRIMARY KEY,
  institution_name TEXT NOT NULL,
  institution_type TEXT NOT NULL,
  country TEXT NOT NULL,
  representative_name TEXT NOT NULL,
  representative_email TEXT NOT NULL,
  representative_phone TEXT NOT NULL,
  representative_designation TEXT NOT NULL,
  estimated_students_scholars TEXT NOT NULL,
  areas_of_interest JSONB DEFAULT '[]'::jsonb,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Knowledge Categories
CREATE TABLE IF NOT EXISTS knowledge_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1,
  icon_name TEXT,
  articles_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Knowledge Articles
CREATE TABLE IF NOT EXISTS knowledge_articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category_id TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  cover_image_url TEXT,
  author_profile_id TEXT,
  author_name TEXT NOT NULL,
  author_title TEXT NOT NULL,
  author_avatar_url TEXT,
  reading_time_minutes INTEGER NOT NULL DEFAULT 5,
  tags JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft',
  is_featured BOOLEAN DEFAULT FALSE,
  views_count INTEGER DEFAULT 0,
  meta_title TEXT,
  meta_description TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Platform Reports
CREATE TABLE IF NOT EXISTS platform_reports (
  id TEXT PRIMARY KEY,
  reporter_profile_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_action_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
