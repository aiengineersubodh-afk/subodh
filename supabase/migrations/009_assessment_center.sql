-- ============================================================================
-- STARSKY MIGRATION 009 — COMPLETE ASSESSMENT & EXAMINATION MANAGEMENT SYSTEM
-- Additive, non-destructive PostgreSQL / Supabase schema migration.
-- Preserves all existing tables, data, constraints, and RLS policies.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.assessments (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  creator_type TEXT NOT NULL CHECK (creator_type IN ('faculty', 'scholar', 'institution')),
  creator_profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creator_name TEXT NOT NULL,
  creator_affiliation TEXT,
  institution_id TEXT REFERENCES public.institutions(id) ON DELETE SET NULL,
  department TEXT,
  category TEXT NOT NULL DEFAULT 'Academic Assessment',
  assessment_type TEXT NOT NULL DEFAULT 'Subject Test',
  domain_id TEXT REFERENCES public.academic_domains(id) ON DELETE SET NULL,
  domain_name TEXT,
  specialization_id TEXT REFERENCES public.specializations(id) ON DELETE SET NULL,
  specialization_name TEXT,
  difficulty TEXT NOT NULL DEFAULT 'Intermediate'
    CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced', 'Research Level')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  passing_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  default_negative_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts >= 1),
  shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
  shuffle_options BOOLEAN NOT NULL DEFAULT FALSE,
  allow_navigation BOOLEAN NOT NULL DEFAULT TRUE,
  auto_submit_on_timeout BOOLEAN NOT NULL DEFAULT TRUE,
  result_release_mode TEXT NOT NULL DEFAULT 'manual_release'
    CHECK (result_release_mode IN ('immediate', 'after_window_close', 'manual_release')),
  results_released BOOLEAN NOT NULL DEFAULT FALSE,
  results_released_at TIMESTAMPTZ,
  security_mode TEXT NOT NULL DEFAULT 'standard'
    CHECK (security_mode IN ('standard', 'verified', 'proctored')),
  allow_passport_badge BOOLEAN NOT NULL DEFAULT TRUE,
  linked_internship_id TEXT REFERENCES public.internships(id) ON DELETE SET NULL,
  audience_mode TEXT NOT NULL DEFAULT 'specific_candidates'
    CHECK (audience_mode IN ('specific_candidates', 'eligible_audience')),
  selected_student_profile_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  eligibility_criteria JSONB,
  evaluator_profile_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'published', 'active', 'completed', 'archived', 'suspended')),
  published_version_id TEXT,
  version_count INTEGER NOT NULL DEFAULT 0,
  suspended_reason TEXT,
  suspended_by TEXT,
  suspended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.assessment_versions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL,
  total_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  passing_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  default_negative_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
  shuffle_options BOOLEAN NOT NULL DEFAULT FALSE,
  security_mode TEXT NOT NULL DEFAULT 'standard',
  sections_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  questions_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  published_by TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.assessment_sections (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  instructions TEXT DEFAULT '',
  time_limit_minutes INTEGER,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_questions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  section_id TEXT NOT NULL REFERENCES public.assessment_sections(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL,
  prompt TEXT NOT NULL,
  context_passage TEXT,
  image_url TEXT,
  code_language TEXT,
  starter_code TEXT,
  marks NUMERIC(10,2) NOT NULL DEFAULT 1,
  negative_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  topic_tag TEXT,
  time_limit_seconds INTEGER,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  word_limit INTEGER,
  numerical_answer NUMERIC(18,6),
  numerical_tolerance NUMERIC(18,6),
  correct_boolean BOOLEAN,
  model_answer_guideline TEXT,
  explanation TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_options (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  text TEXT NOT NULL,
  image_url TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.assessment_assignments (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES public.assessment_versions(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_via TEXT NOT NULL CHECK (assigned_via IN ('specific_candidates', 'eligible_audience')),
  assigned_by TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notified_at TIMESTAMPTZ,
  UNIQUE (assessment_id, student_user_id)
);

CREATE TABLE IF NOT EXISTS public.assessment_attempts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES public.assessment_versions(id) ON DELETE RESTRICT,
  student_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'under_evaluation', 'evaluated', 'invalidated')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  server_deadline_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  question_order JSONB NOT NULL DEFAULT '[]'::jsonb,
  option_orders JSONB NOT NULL DEFAULT '{}'::jsonb,
  sync_version INTEGER NOT NULL DEFAULT 1,
  tab_switch_count INTEGER NOT NULL DEFAULT 0,
  fullscreen_exit_count INTEGER NOT NULL DEFAULT 0,
  disconnection_count INTEGER NOT NULL DEFAULT 0,
  security_mode TEXT NOT NULL DEFAULT 'standard',
  client_user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_user_id, attempt_number)
);

CREATE TABLE IF NOT EXISTS public.assessment_answers (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  selected_option_ids JSONB,
  boolean_answer BOOLEAN,
  numerical_response NUMERIC(18,6),
  text_response TEXT,
  code_response TEXT,
  code_language TEXT,
  file_url TEXT,
  video_url TEXT,
  marked_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  client_updated_at TIMESTAMPTZ,
  answer_version INTEGER NOT NULL DEFAULT 1,
  is_auto_graded BOOLEAN NOT NULL DEFAULT FALSE,
  auto_score NUMERIC(10,2),
  manual_score NUMERIC(10,2),
  awarded_marks NUMERIC(10,2),
  evaluator_feedback TEXT,
  evaluated_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  evaluated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.assessment_events (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  attempt_id TEXT REFERENCES public.assessment_attempts(id) ON DELETE SET NULL,
  actor_profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_role TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_results (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES public.assessment_versions(id) ON DELETE RESTRICT,
  student_user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL,
  total_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  auto_graded_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  manual_graded_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  obtained_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(6,2) NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unattempted_count INTEGER NOT NULL DEFAULT 0,
  pending_manual_count INTEGER NOT NULL DEFAULT 0,
  evaluation_status TEXT NOT NULL DEFAULT 'auto_completed'
    CHECK (evaluation_status IN ('auto_completed', 'pending_manual', 'draft_review', 'finalized')),
  section_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  overall_feedback TEXT,
  evaluated_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  evaluated_at TIMESTAMPTZ,
  is_released BOOLEAN NOT NULL DEFAULT FALSE,
  released_at TIMESTAMPTZ,
  added_to_passport BOOLEAN NOT NULL DEFAULT FALSE,
  passport_added_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_reviews (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  evaluator_profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  evaluator_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  overall_feedback TEXT DEFAULT '',
  question_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.assessment_question_bank (
  id TEXT PRIMARY KEY,
  owner_profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('faculty', 'scholar', 'institution')),
  institution_id TEXT REFERENCES public.institutions(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  domain_id TEXT REFERENCES public.academic_domains(id) ON DELETE SET NULL,
  specialization_id TEXT REFERENCES public.specializations(id) ON DELETE SET NULL,
  topic_tag TEXT,
  question_type TEXT NOT NULL,
  prompt TEXT NOT NULL,
  context_passage TEXT,
  image_url TEXT,
  code_language TEXT,
  starter_code TEXT,
  marks NUMERIC(10,2) NOT NULL DEFAULT 1,
  negative_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  word_limit INTEGER,
  numerical_answer NUMERIC(18,6),
  numerical_tolerance NUMERIC(18,6),
  correct_boolean BOOLEAN,
  model_answer_guideline TEXT,
  explanation TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_assessments_creator ON public.assessments (creator_profile_id, status);
CREATE INDEX IF NOT EXISTS idx_assessments_institution ON public.assessments (institution_id, status);
CREATE INDEX IF NOT EXISTS idx_assessments_window ON public.assessments (status, start_at, end_at);
CREATE INDEX IF NOT EXISTS idx_assessments_domain ON public.assessments (domain_id, specialization_id);
CREATE INDEX IF NOT EXISTS idx_assessment_sections_assessment ON public.assessment_sections (assessment_id, display_order);
CREATE INDEX IF NOT EXISTS idx_assessment_questions_assessment ON public.assessment_questions (assessment_id, section_id, display_order);
CREATE INDEX IF NOT EXISTS idx_assessment_assignments_student ON public.assessment_assignments (student_user_id, assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_student ON public.assessment_attempts (student_user_id, assessment_id, status);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_assessment ON public.assessment_attempts (assessment_id, status);
CREATE INDEX IF NOT EXISTS idx_assessment_answers_attempt ON public.assessment_answers (attempt_id, question_id);
CREATE INDEX IF NOT EXISTS idx_assessment_events_assessment ON public.assessment_events (assessment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assessment_results_student ON public.assessment_results (student_user_id, assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_results_assessment ON public.assessment_results (assessment_id, evaluation_status);
CREATE INDEX IF NOT EXISTS idx_assessment_qbank_owner ON public.assessment_question_bank (owner_profile_id, institution_id);

-- Row Level Security (RLS)
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_question_bank ENABLE ROW LEVEL SECURITY;

-- Service role full access (server-side API routes enforce fine-grained RBAC & answer-key stripping)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'assessments', 'assessment_versions', 'assessment_sections', 'assessment_questions',
    'assessment_options', 'assessment_assignments', 'assessment_attempts', 'assessment_answers',
    'assessment_events', 'assessment_results', 'assessment_reviews', 'assessment_question_bank'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "service_role_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "service_role_all_%s" ON public.%I FOR ALL USING (auth.role() = ''service_role'') WITH CHECK (auth.role() = ''service_role'');', tbl, tbl);
  END LOOP;
END $$;
