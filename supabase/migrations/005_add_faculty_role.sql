-- Migration 005: Support Faculty Role in STARSKY PostgreSQL
-- Enables professors and faculty members to register, log in, post internships, and hire student researchers.

DO $$
BEGIN
  -- 1. Drop existing check constraint on profiles.role if present
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;

  -- 2. Add updated check constraint including 'faculty'
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('student', 'scholar', 'admin', 'faculty'));

  -- 3. Add designation and lab fields to phd_scholar_profiles if they do not exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'phd_scholar_profiles' AND column_name = 'designation'
  ) THEN
    ALTER TABLE public.phd_scholar_profiles ADD COLUMN designation TEXT DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'phd_scholar_profiles' AND column_name = 'lab_name'
  ) THEN
    ALTER TABLE public.phd_scholar_profiles ADD COLUMN lab_name TEXT DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'phd_scholar_profiles' AND column_name = 'lab_website_url'
  ) THEN
    ALTER TABLE public.phd_scholar_profiles ADD COLUMN lab_website_url TEXT DEFAULT '';
  END IF;
END $$;

