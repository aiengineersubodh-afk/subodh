-- ==============================================================================
-- STARSKY FOUR-SIDED RESEARCH ECOSYSTEM MIGRATION (007)
-- Backward-compatible, non-destructive schema & RLS expansion for:
-- 1. Four account categories: student, scholar, faculty, institution (+ admin)
-- 2. Faculty experience & expanded opportunity targeting
-- 3. Institution accounts, verification, ownership, and team member RBAC
-- 4. Multi-audience opportunities & eligible applicant tracking
-- 5. Row Level Security (RLS) policies for affected tables
-- ==============================================================================

-- 1. Extend profiles.role check constraint to include 'institution'
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;

  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('student', 'scholar', 'faculty', 'institution', 'admin'));
END $$;

-- 2. Extend phd_scholar_profiles for faculty experience
ALTER TABLE IF EXISTS public.phd_scholar_profiles
  ADD COLUMN IF NOT EXISTS years_of_experience INTEGER DEFAULT 0;

-- 3. Extend institutions for institutional ownership, description, research domains & verification
ALTER TABLE IF EXISTS public.institutions
  ADD COLUMN IF NOT EXISTS owner_profile_id TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_designation TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS research_domains JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verification_notes TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_institutions_owner_profile_id
  ON public.institutions(owner_profile_id);

-- 4. Extend internships for four-sided providers & target audience eligibility
ALTER TABLE IF EXISTS public.internships
  ADD COLUMN IF NOT EXISTS provider_type TEXT DEFAULT 'scholar',
  ADD COLUMN IF NOT EXISTS provider_profile_id TEXT,
  ADD COLUMN IF NOT EXISTS institution_id TEXT,
  ADD COLUMN IF NOT EXISTS target_audiences JSONB DEFAULT '["student"]'::jsonb,
  ADD COLUMN IF NOT EXISTS required_qualifications TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS institution_department TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS application_instructions TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_internships_provider_type
  ON public.internships(provider_type);
CREATE INDEX IF NOT EXISTS idx_internships_institution_id
  ON public.internships(institution_id);

-- 5. Extend internship_applications for multi-role applicants (student, scholar, faculty) & institutional listings
ALTER TABLE IF EXISTS public.internship_applications
  ADD COLUMN IF NOT EXISTS applicant_profile_id TEXT,
  ADD COLUMN IF NOT EXISTS applicant_role TEXT DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS institution_id TEXT;

CREATE INDEX IF NOT EXISTS idx_applications_applicant_profile_id
  ON public.internship_applications(applicant_profile_id);
CREATE INDEX IF NOT EXISTS idx_applications_institution_id
  ON public.internship_applications(institution_id);

-- 6. Row Level Security (RLS) Policies
-- Ensure RLS is enabled on ecosystem tables with strict owner/role isolation
ALTER TABLE IF EXISTS public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.institution_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.internships ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.internship_applications ENABLE ROW LEVEL SECURITY;

-- Public read of verified/pending institutions; write restricted to owner or admin
DROP POLICY IF EXISTS institutions_public_read ON public.institutions;
CREATE POLICY institutions_public_read ON public.institutions
  FOR SELECT USING (verification_status <> 'rejected');

DROP POLICY IF EXISTS institutions_owner_update ON public.institutions;
CREATE POLICY institutions_owner_update ON public.institutions
  FOR UPDATE USING (
    owner_profile_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

-- Institution members: visible to institution owner, member themselves, or admin; write restricted to owner/admin
DROP POLICY IF EXISTS institution_members_select ON public.institution_members;
CREATE POLICY institution_members_select ON public.institution_members
  FOR SELECT USING (
    profile_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.institutions i
      WHERE i.id = institution_members.institution_id
        AND i.owner_profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS institution_members_owner_manage ON public.institution_members;
CREATE POLICY institution_members_owner_manage ON public.institution_members
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.institutions i
      WHERE i.id = institution_members.institution_id
        AND i.owner_profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

-- Internships: public read for open approved opportunities; write restricted to provider owner, authorized institution member, or admin
DROP POLICY IF EXISTS internships_public_read ON public.internships;
CREATE POLICY internships_public_read ON public.internships
  FOR SELECT USING (
    (status = 'Open' AND moderation_status = 'approved')
    OR provider_profile_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.phd_scholar_profiles s
      WHERE s.id = internships.scholar_profile_id AND s.profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.institution_members m
      WHERE m.institution_id = internships.institution_id
        AND m.profile_id = auth.uid()::text
        AND m.is_active = TRUE
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS internships_provider_manage ON public.internships;
CREATE POLICY internships_provider_manage ON public.internships
  FOR ALL USING (
    provider_profile_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.phd_scholar_profiles s
      WHERE s.id = internships.scholar_profile_id AND s.profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.institution_members m
      WHERE m.institution_id = internships.institution_id
        AND m.profile_id = auth.uid()::text
        AND m.is_active = TRUE
        AND m.role IN ('owner', 'admin', 'department_coordinator', 'research_supervisor')
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

-- Applications: visible to applicant, opportunity owner, authorized institution member, or admin
DROP POLICY IF EXISTS applications_participant_select ON public.internship_applications;
CREATE POLICY applications_participant_select ON public.internship_applications
  FOR SELECT USING (
    applicant_profile_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.student_profiles st
      WHERE st.id = internship_applications.student_profile_id AND st.profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.phd_scholar_profiles s
      WHERE s.id = internship_applications.scholar_profile_id AND s.profile_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1 FROM public.institution_members m
      WHERE m.institution_id = internship_applications.institution_id
        AND m.profile_id = auth.uid()::text
        AND m.is_active = TRUE
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()::text AND p.role = 'admin'
    )
  );

-- Note: Reversible rollback instructions (if ever needed):
-- DROP POLICY IF EXISTS applications_participant_select ON public.internship_applications;
-- DROP POLICY IF EXISTS internships_provider_manage ON public.internships;
-- DROP POLICY IF EXISTS internships_public_read ON public.internships;
-- DROP POLICY IF EXISTS institution_members_owner_manage ON public.institution_members;
-- DROP POLICY IF EXISTS institution_members_select ON public.institution_members;
-- DROP POLICY IF EXISTS institutions_owner_update ON public.institutions;
-- DROP POLICY IF EXISTS institutions_public_read ON public.institutions;
