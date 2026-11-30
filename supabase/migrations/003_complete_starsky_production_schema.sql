-- =============================================================================
-- STARSKY — Migration 003: Complete Production-Grade Normalized Schema
-- 100% Compatible with DatabaseStore, All 23 Collections, Supabase Auth & RLS
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. CORE PROFILES & PERMISSIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  full_name TEXT NOT NULL,
  avatar_url TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  gender TEXT,
  country TEXT DEFAULT 'India',
  state TEXT DEFAULT '',
  city TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'scholar', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user ON public.profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status) WHERE deleted_at IS NULL;

-- Admin Roles Record
CREATE TABLE IF NOT EXISTS public.admin_roles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL DEFAULT 'Platform Administrator',
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  created_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_roles_profile ON public.admin_roles(profile_id);

-- Secondary User Roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'scholar', 'admin')),
  assigned_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_profile ON public.user_roles(profile_id);

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE auth_user_id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. ACADEMIC DOMAINS & SPECIALIZATIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_domains (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon_name TEXT NOT NULL DEFAULT 'BookOpen',
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academic_domains_slug ON public.academic_domains(slug);
CREATE INDEX IF NOT EXISTS idx_academic_domains_order ON public.academic_domains(display_order) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS public.specializations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  domain_id TEXT NOT NULL REFERENCES public.academic_domains(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_specializations_domain ON public.specializations(domain_id);
CREATE INDEX IF NOT EXISTS idx_specializations_slug ON public.specializations(slug);

-- -----------------------------------------------------------------------------
-- 3. STUDENT PROFILES & PROJECTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  college_university TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  domain_id TEXT REFERENCES public.academic_domains(id) ON DELETE SET NULL,
  specialization_id TEXT REFERENCES public.specializations(id) ON DELETE SET NULL,
  academic_domain_id TEXT REFERENCES public.academic_domains(id) ON DELETE SET NULL,
  specialization TEXT DEFAULT '',
  current_year_semester TEXT NOT NULL DEFAULT '',
  graduation_year INTEGER NOT NULL DEFAULT 2026,
  academic_interests TEXT[] NOT NULL DEFAULT '{}',
  preferred_domains TEXT[] NOT NULL DEFAULT '{}',
  skills TEXT[] NOT NULL DEFAULT '{}',
  programming_languages TEXT[] NOT NULL DEFAULT '{}',
  previous_projects TEXT DEFAULT '',
  projects JSONB DEFAULT '[]'::jsonb,
  research_experience TEXT DEFAULT '',
  certifications TEXT[] NOT NULL DEFAULT '{}',
  resume_url TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  portfolio_url TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_profiles_profile ON public.student_profiles(profile_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_domain ON public.student_profiles(domain_id);

CREATE TABLE IF NOT EXISTS public.student_projects (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  technologies TEXT NOT NULL DEFAULT '',
  project_url TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  duration TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_projects_student ON public.student_projects(student_id);

-- -----------------------------------------------------------------------------
-- 4. PHD SCHOLAR PROFILES, PUBLICATIONS & PROJECTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.phd_scholar_profiles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  university_institution TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  highest_qualification TEXT DEFAULT '',
  research_field TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  domain_id TEXT REFERENCES public.academic_domains(id) ON DELETE SET NULL,
  specialization_id TEXT REFERENCES public.specializations(id) ON DELETE SET NULL,
  enrollment_year INTEGER NOT NULL DEFAULT 2023,
  expected_completion_year INTEGER NOT NULL DEFAULT 2027,
  current_research_topic TEXT NOT NULL DEFAULT '',
  biography TEXT NOT NULL DEFAULT '',
  current_research_description TEXT DEFAULT '',
  research_methodologies TEXT DEFAULT '',
  projects_summary TEXT DEFAULT '',
  laboratory_experience TEXT DEFAULT '',
  teaching_mentoring_experience TEXT DEFAULT '',
  research_achievements TEXT DEFAULT '',
  education_summary TEXT NOT NULL DEFAULT '',
  research_interests TEXT[] NOT NULL DEFAULT '{}',
  technical_skills TEXT[] NOT NULL DEFAULT '{}',
  research_tools TEXT[] NOT NULL DEFAULT '{}',
  certifications TEXT[] NOT NULL DEFAULT '{}',
  google_scholar_url TEXT DEFAULT '',
  orcid_id TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  personal_website_url TEXT DEFAULT '',
  internship_availability BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  verification_notes TEXT,
  verified_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  profile_views INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phd_scholar_profile ON public.phd_scholar_profiles(profile_id);
CREATE INDEX IF NOT EXISTS idx_phd_scholar_domain ON public.phd_scholar_profiles(domain_id);
CREATE INDEX IF NOT EXISTS idx_phd_scholar_status ON public.phd_scholar_profiles(verification_status);

CREATE TABLE IF NOT EXISTS public.publications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  scholar_profile_id TEXT NOT NULL REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  scholar_id TEXT REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  journal_conference TEXT NOT NULL,
  publication_year INTEGER NOT NULL,
  doi_or_url TEXT,
  co_authors TEXT DEFAULT '',
  abstract TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publications_scholar ON public.publications(scholar_profile_id);

CREATE TABLE IF NOT EXISTS public.research_projects (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  scholar_profile_id TEXT NOT NULL REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  scholar_id TEXT REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ongoing',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  start_year INTEGER,
  end_year INTEGER,
  project_url TEXT,
  funding_agency TEXT,
  grant_amount TEXT,
  start_date TEXT,
  end_date TEXT,
  role_in_project TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_research_projects_scholar ON public.research_projects(scholar_profile_id);

-- -----------------------------------------------------------------------------
-- 5. INTERNSHIPS & APPLICATIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.internships (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  scholar_profile_id TEXT NOT NULL REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  domain_id TEXT NOT NULL REFERENCES public.academic_domains(id) ON DELETE RESTRICT,
  specialization_id TEXT NOT NULL REFERENCES public.specializations(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  eligibility_criteria TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '8 Weeks',
  available_positions INTEGER NOT NULL DEFAULT 2,
  mode TEXT NOT NULL CHECK (mode IN ('Remote', 'On-site', 'Hybrid', 'remote', 'on-site', 'hybrid')),
  application_deadline TIMESTAMPTZ NOT NULL,
  stipend TEXT NOT NULL DEFAULT 'Unpaid / Academic Credit',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Closed', 'Draft', 'open', 'closed', 'draft')),
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_internships_scholar ON public.internships(scholar_profile_id);
CREATE INDEX IF NOT EXISTS idx_internships_domain ON public.internships(domain_id);
CREATE INDEX IF NOT EXISTS idx_internships_status ON public.internships(status, moderation_status);

CREATE TABLE IF NOT EXISTS public.internship_applications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  internship_id TEXT NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  scholar_profile_id TEXT NOT NULL REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  student_full_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  student_phone TEXT NOT NULL DEFAULT '',
  college_university TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  current_academic_year TEXT NOT NULL DEFAULT '',
  research_interests TEXT[] NOT NULL DEFAULT '{}',
  technical_skills TEXT[] NOT NULL DEFAULT '{}',
  statement_of_purpose TEXT NOT NULL DEFAULT '',
  relevant_experience TEXT DEFAULT '',
  expected_availability TEXT DEFAULT '',
  preferred_duration TEXT DEFAULT '',
  resume_url TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  additional_message TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn', 'submitted', 'under_review', 'shortlisted', 'accepted', 'rejected', 'withdrawn')),
  scholar_private_notes TEXT DEFAULT '',
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  report_reason TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_internship ON public.internship_applications(internship_id);
CREATE INDEX IF NOT EXISTS idx_applications_student ON public.internship_applications(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_applications_scholar ON public.internship_applications(scholar_profile_id);

-- -----------------------------------------------------------------------------
-- 6. SAVED SCHOLARS & DIRECT CONTACT REQUESTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_scholars (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  student_profile_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  scholar_profile_id TEXT NOT NULL REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_profile_id, scholar_profile_id)
);

CREATE TABLE IF NOT EXISTS public.scholar_contact_requests (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  student_profile_id TEXT REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  scholar_profile_id TEXT REFERENCES public.phd_scholar_profiles(id) ON DELETE CASCADE,
  scholar_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scholar_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  research_interest_topic TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'read', 'replied', 'pending', 'accepted', 'declined')),
  scholar_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_requests_scholar ON public.scholar_contact_requests(scholar_user_id);
CREATE INDEX IF NOT EXISTS idx_contact_requests_student ON public.scholar_contact_requests(student_user_id);

-- -----------------------------------------------------------------------------
-- 7. SUBSCRIPTIONS & MONETIZATION
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'yearly')),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  duration_days INTEGER NOT NULL DEFAULT 30,
  description TEXT NOT NULL DEFAULT '',
  features TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_profile_id TEXT REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  plan_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked', 'pending_approval')),
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expiry_date TIMESTAMPTZ NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending_gateway_or_approval', 'admin_granted', 'waived', 'failed')),
  granted_by_admin_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_student ON public.user_subscriptions(student_id);

CREATE TABLE IF NOT EXISTS public.subscription_transactions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  subscription_id TEXT,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  plan_name TEXT NOT NULL DEFAULT '',
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  transaction_type TEXT NOT NULL DEFAULT 'subscription_request',
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending_gateway_or_approval', 'admin_granted', 'waived', 'failed')),
  notes TEXT DEFAULT '',
  actor_id TEXT,
  actor_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_student ON public.subscription_transactions(student_id);

-- -----------------------------------------------------------------------------
-- 8. CMS, SETTINGS & PLATFORM AUDIT
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.website_settings (
  id TEXT PRIMARY KEY DEFAULT 'settings-1',
  site_name TEXT NOT NULL DEFAULT 'STARSKY',
  tagline TEXT NOT NULL DEFAULT '',
  logo_text TEXT NOT NULL DEFAULT 'STARSKY',
  hero_heading TEXT NOT NULL DEFAULT '',
  hero_description TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT NOT NULL DEFAULT '',
  about_title TEXT NOT NULL DEFAULT '',
  about_content TEXT NOT NULL DEFAULT '',
  mission_statement TEXT NOT NULL DEFAULT '',
  vision_statement TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT 'contact@starsky.edu',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_address TEXT NOT NULL DEFAULT '',
  footer_text TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  allow_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  allow_student_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  allow_scholar_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  enable_email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  enable_premium_system BOOLEAN NOT NULL DEFAULT TRUE,
  free_scholar_limit INTEGER NOT NULL DEFAULT 5,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'students', 'scholars')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'important', 'urgent')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  institution TEXT NOT NULL,
  quote TEXT NOT NULL,
  avatar_url TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.career_listings (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  location TEXT NOT NULL,
  employment_type TEXT NOT NULL,
  description TEXT NOT NULL,
  requirements TEXT[] NOT NULL DEFAULT '{}',
  application_email TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  closing_date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied', 'archived', 'Unread', 'Read', 'Replied', 'Archived')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  recipient_profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_profile_id, is_read);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor_profile_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs(created_at DESC);
