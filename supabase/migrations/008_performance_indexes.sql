-- ==============================================================================
-- STARSKY PERFORMANCE INDEXES MIGRATION (008)
-- Targeted, non-destructive PostgreSQL indexes for authentication, onboarding,
-- four-sided opportunity discovery, application tracking, and dashboard queries.
-- All statements use CREATE INDEX IF NOT EXISTS for idempotency & safety.
-- ==============================================================================

-- 1. Authentication & User Lookups
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (LOWER(email)) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_role_status
  ON public.profiles (role, status) WHERE deleted_at IS NULL;

-- 2. Student & Researcher Profile Joins
CREATE INDEX IF NOT EXISTS idx_student_profiles_profile_id
  ON public.student_profiles (profile_id);

CREATE INDEX IF NOT EXISTS idx_phd_scholar_profiles_profile_id
  ON public.phd_scholar_profiles (profile_id);

CREATE INDEX IF NOT EXISTS idx_phd_scholar_profiles_discovery
  ON public.phd_scholar_profiles (verification_status, domain_id, specialization_id);

-- 3. Opportunity Discovery & Provider Dashboards
CREATE INDEX IF NOT EXISTS idx_internships_public_discovery
  ON public.internships (status, moderation_status, domain_id, specialization_id);

CREATE INDEX IF NOT EXISTS idx_internships_scholar_profile_id
  ON public.internships (scholar_profile_id);

CREATE INDEX IF NOT EXISTS idx_internships_provider_profile_id
  ON public.internships (provider_profile_id);

CREATE INDEX IF NOT EXISTS idx_internships_deadline
  ON public.internships (application_deadline);

-- 4. Application Tracking & Duplicate Prevention
CREATE INDEX IF NOT EXISTS idx_applications_internship_student
  ON public.internship_applications (internship_id, student_profile_id);

CREATE INDEX IF NOT EXISTS idx_applications_scholar_status
  ON public.internship_applications (scholar_profile_id, status);

CREATE INDEX IF NOT EXISTS idx_applications_submitted_at_desc
  ON public.internship_applications (submitted_at DESC);

-- 5. Institutions & Team Members RBAC Lookups
CREATE INDEX IF NOT EXISTS idx_institution_members_profile_active
  ON public.institution_members (profile_id, is_active);

CREATE INDEX IF NOT EXISTS idx_institution_members_inst_id
  ON public.institution_members (institution_id);

CREATE INDEX IF NOT EXISTS idx_institutions_verification_status
  ON public.institutions (verification_status);

-- 6. Notifications & Activity Audit Feed
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_profile_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at_desc
  ON public.activity_logs (created_at DESC);

-- 7. Taxonomy & Academic Navigation
CREATE INDEX IF NOT EXISTS idx_specializations_domain_active
  ON public.specializations (domain_id, is_active, display_order);

CREATE INDEX IF NOT EXISTS idx_academic_domains_active_order
  ON public.academic_domains (is_active, display_order);
