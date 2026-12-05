export type AccountRole = "student" | "scholar" | "faculty" | "institution" | "admin";

export type TargetAudienceRole = "student" | "scholar" | "faculty";

export type OpportunityProviderType = "scholar" | "faculty" | "institution";

export type AccountStatus = "active" | "inactive" | "suspended";

export type VerificationStatus = "pending" | "approved" | "rejected";

export type InternshipMode = "Remote" | "On-site" | "Hybrid";

export type InternshipStatus = "Open" | "Closed" | "Draft";

export type ApplicationStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Shortlisted"
  | "Interview Scheduled"
  | "Accepted"
  | "Rejected"
  | "Withdrawn";

export type OpportunityType =
  | "Research Internship"
  | "Research Assistantship"
  | "Research Project"
  | "Collaborative Research"
  | "Research Collaboration"
  | "Research Team Recruitment"
  | "Academic Project"
  | "Research Mentorship"
  | "PhD Research Project"
  | "PhD Research Opportunity"
  | "Faculty Research Position"
  | "Interdisciplinary Research Project"
  | "Institutional Research Program";

export type VerificationCategory =
  | "identity"
  | "qualification"
  | "institution"
  | "phd_status"
  | "research_profile";

export type CategoryVerificationStatus =
  | "Not Submitted"
  | "Pending Review"
  | "Under Review"
  | "Verified"
  | "Rejected"
  | "Additional Information Required";

export type AdminPermissionKey =
  | "manage_users"
  | "verify_scholars"
  | "manage_domains"
  | "manage_internships"
  | "manage_applications"
  | "manage_cms"
  | "manage_settings"
  | "manage_admins"
  | "manage_institutions"
  | "manage_verifications"
  | "manage_passports"
  | "manage_milestones"
  | "manage_reports"
  | "manage_assessments";

export type SubscriptionStatus = "active" | "expired" | "revoked" | "pending_approval";

export type PaymentStatus =
  | "paid"
  | "pending_gateway_or_approval"
  | "admin_granted"
  | "waived"
  | "failed";

export interface Profile {
  id: string;
  email: string;
  password_hash?: string;
  full_name: string;
  avatar_url: string;
  phone: string;
  gender?: string;
  country: string;
  state: string;
  city: string;
  role: AccountRole;
  status: AccountStatus;
  email_verified: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface StudentProject {
  id: string;
  student_id: string;
  title: string;
  description: string;
  technologies: string;
  project_url?: string;
  github_url?: string;
  duration?: string;
  created_at: string;
  updated_at: string;
}

export interface StudentProfile {
  id: string;
  profile_id: string;
  college_university: string;
  degree: string;
  department: string;
  domain_id?: string;
  specialization_id?: string;
  academic_domain_id?: string;
  specialization?: string;
  current_year_semester: string;
  graduation_year: number;
  academic_interests: string[];
  preferred_domains: string[];
  skills: string[];
  programming_languages: string[];
  previous_projects: string;
  projects?: StudentProject[];
  research_experience: string;
  certifications: string[];
  resume_url: string;
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
  bio: string;
  onboarding_step?: number;
  created_at: string;
  updated_at: string;
}

export interface Publication {
  id: string;
  scholar_profile_id: string;
  title: string;
  journal_conference: string;
  publication_year: number;
  doi_or_url?: string;
  co_authors?: string;
  abstract?: string;
  created_at: string;
}

export interface ResearchProject {
  id: string;
  scholar_profile_id: string;
  title: string;
  description: string;
  status: "ongoing" | "completed" | "upcoming";
  technologies: string[];
  start_year?: number;
  end_year?: number;
  project_url?: string;
  created_at: string;
}

export interface CategoryVerificationDetail {
  status: CategoryVerificationStatus | string;
  document_url?: string;
  notes?: string;
  reviewed_at?: string;
  reviewed_by?: string;
}

export interface PhdScholarProfile {
  id: string;
  profile_id: string;
  university_institution: string;
  department: string;
  designation?: string;
  lab_name?: string;
  lab_website_url?: string;
  faculty_title?: string;
  highest_qualification?: string;
  years_of_experience?: number;
  research_field: string;
  specialization: string;
  domain_id: string;
  specialization_id: string;
  enrollment_year: number;
  expected_completion_year: number;
  current_research_topic: string;
  biography: string;
  current_research_description?: string;
  research_methodologies?: string;
  projects_summary?: string;
  laboratory_experience?: string;
  teaching_mentoring_experience?: string;
  research_achievements?: string;
  education_summary: string;
  research_interests: string[];
  technical_skills: string[];
  research_tools: string[];
  certifications: string[];
  google_scholar_url: string;
  orcid_id: string;
  linkedin_url: string;
  github_url: string;
  personal_website_url: string;
  internship_availability: boolean;
  verification_status: VerificationStatus;
  verification_categories?: Partial<Record<VerificationCategory, CategoryVerificationDetail | CategoryVerificationStatus | any>>;
  verified_badges?: string[];
  institution_id?: string;
  verification_notes?: string;
  verified_by?: string;
  verified_at?: string;
  profile_views: number;
  is_featured: boolean;
  onboarding_step?: number;
  created_at: string;
  updated_at: string;
}

export interface AcademicDomain {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon_name: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Specialization {
  id: string;
  domain_id: string;
  name: string;
  slug: string;
  description: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Internship {
  id: string;
  scholar_profile_id: string;
  provider_type?: OpportunityProviderType;
  provider_profile_id?: string;
  institution_id?: string;
  target_audiences?: TargetAudienceRole[];
  domain_id: string;
  specialization_id: string;
  title: string;
  description: string;
  required_skills: string[];
  eligibility_criteria: string;
  required_qualifications?: string;
  institution_department?: string;
  application_instructions?: string;
  duration: string;
  available_positions: number;
  mode: InternshipMode;
  application_deadline: string;
  stipend: string;
  opportunity_type?: "computational" | "literature_review" | "experimental" | "data_analysis" | "fieldwork" | OpportunityType | string;
  is_paid?: boolean;
  objectives?: string[];
  deliverables?: string[];
  prerequisites?: string[];
  status: InternshipStatus;
  moderation_status: VerificationStatus;
  created_at: string;
  updated_at: string;
}

export interface InternshipApplication {
  id: string;
  internship_id: string;
  student_profile_id: string;
  applicant_profile_id?: string;
  applicant_role?: TargetAudienceRole;
  scholar_profile_id: string;
  institution_id?: string;
  student_full_name: string;
  student_email: string;
  student_phone: string;
  college_university: string;
  degree: string;
  department: string;
  current_academic_year: string;
  research_interests: string[];
  technical_skills: string[];
  statement_of_purpose: string;
  relevant_experience: string;
  expected_availability: string;
  preferred_duration: string;
  resume_url: string;
  portfolio_url: string;
  linkedin_url: string;
  additional_message: string;
  status: ApplicationStatus;
  scholar_private_notes: string;
  is_reported: boolean;
  report_reason?: string;
  interview_scheduled_at?: string;
  interview_meeting_link?: string;
  interview_notes?: string;
  rejection_reason?: string;
  submitted_at: string;
  updated_at: string;
}

export interface SavedScholar {
  id: string;
  student_profile_id: string;
  scholar_profile_id: string;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  billing_cycle: "monthly" | "quarterly" | "yearly";
  price: number;
  currency: string;
  duration_days: number;
  description: string;
  features: string[];
  is_active: boolean;
  is_popular?: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface UserSubscription {
  id: string;
  student_id: string;
  student_profile_id?: string;
  plan_id: string;
  plan_name: string;
  status: SubscriptionStatus;
  start_date: string;
  expiry_date: string;
  payment_status: PaymentStatus;
  granted_by_admin_id?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionTransaction {
  id: string;
  subscription_id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  plan_id: string;
  plan_name: string;
  amount: number;
  currency: string;
  transaction_type: "subscription_request" | "admin_grant" | "admin_revoke" | "status_change";
  payment_status: PaymentStatus;
  notes: string;
  actor_id: string;
  actor_name: string;
  created_at: string;
}

export interface ScholarContactRequest {
  id: string;
  student_profile_id: string;
  student_user_id: string;
  student_name: string;
  student_email: string;
  scholar_profile_id: string;
  scholar_user_id: string;
  scholar_name: string;
  subject: string;
  research_interest_topic: string;
  message: string;
  status: "sent" | "read" | "replied";
  scholar_reply?: string;
  created_at: string;
  updated_at: string;
}

export interface CareerListing {
  id: string;
  title: string;
  department: string;
  location: string;
  employment_type: string;
  description: string;
  requirements: string[];
  application_email: string;
  is_published: boolean;
  closing_date: string;
  created_at: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "replied" | "archived";
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Testimonial {
  id: string;
  author_name: string;
  author_role: string;
  institution: string;
  quote: string;
  avatar_url: string;
  rating: number;
  is_featured: boolean;
  display_order: number;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  audience: "all" | "students" | "scholars";
  priority: "normal" | "important" | "urgent";
  is_active: boolean;
  expires_at?: string;
  created_at: string;
}

export interface WebsiteSettings {
  id: string;
  site_name: string;
  tagline: string;
  logo_text: string;
  hero_heading: string;
  hero_description: string;
  hero_image_url: string;
  about_title: string;
  about_content: string;
  mission_statement: string;
  vision_statement: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  footer_text: string;
  social_links: {
    linkedin: string;
    twitter: string;
    github: string;
  };
  seo_title: string;
  seo_description: string;
  maintenance_mode: boolean;
  allow_registrations: boolean;
  allow_student_registrations: boolean;
  allow_scholar_registrations: boolean;
  enable_email_notifications: boolean;
  enable_premium_system?: boolean;
  free_scholar_limit?: number;
  updated_at: string;
}

export interface AdminRoleRecord {
  id: string;
  profile_id: string;
  role_title: string;
  is_super_admin: boolean;
  permissions: AdminPermissionKey[];
  created_by?: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_profile_id?: string;
  actor_name: string;
  actor_role: AccountRole | "system" | "visitor";
  action: string;
  entity_type: string;
  entity_id?: string;
  details: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_profile_id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface LockedScholarPreview {
  id: string;
  research_field: string;
  specialization: string;
  domain_id: string;
  specialization_id: string;
  university_institution: string;
  department: string;
  internship_availability: boolean;
  locked: true;
}

export interface EnrichedScholar {
  scholar: PhdScholarProfile;
  profile: Profile;
  domain?: AcademicDomain;
  specializationObj?: Specialization;
  publications: Publication[];
  projects: ResearchProject[];
  internships: Internship[];
}

export interface EnrichedInternship {
  internship: Internship;
  scholar: PhdScholarProfile;
  scholarUser: Profile;
  providerType?: OpportunityProviderType;
  institution?: Institution;
  domain?: AcademicDomain;
  specialization?: Specialization;
}

export interface EnrichedApplication {
  application: InternshipApplication;
  internship: Internship;
  scholar: PhdScholarProfile;
  scholarUser: Profile;
  institution?: Institution;
  student: StudentProfile;
  studentUser: Profile;
}

export interface DatabaseStore {
  profiles: Profile[];
  student_profiles: StudentProfile[];
  student_projects: StudentProject[];
  phd_scholar_profiles: PhdScholarProfile[];
  academic_domains: AcademicDomain[];
  specializations: Specialization[];
  publications: Publication[];
  research_projects: ResearchProject[];
  internships: Internship[];
  internship_applications: InternshipApplication[];
  saved_scholars: SavedScholar[];
  subscription_plans: SubscriptionPlan[];
  user_subscriptions: UserSubscription[];
  subscription_transactions: SubscriptionTransaction[];
  scholar_contact_requests: ScholarContactRequest[];
  career_listings: CareerListing[];
  contact_messages: ContactMessage[];
  testimonials: Testimonial[];
  announcements: Announcement[];
website_settings: WebsiteSettings;
  admin_roles: AdminRoleRecord[];
  activity_logs: ActivityLog[];
  notifications: NotificationItem[];
  researcher_verifications: ResearcherVerificationRequest[];
  research_passports: ResearchPassport[];
  project_milestones: ProjectMilestone[];
  saved_opportunities: SavedOpportunity[];
  institutions: Institution[];
  institution_members: InstitutionMember[];
  partnership_enquiries: PartnershipEnquiry[];
  knowledge_categories: KnowledgeCategory[];
  knowledge_articles: KnowledgeArticle[];
  platform_reports: PlatformReport[];
  success_stories?: SuccessStory[];
  assessments?: Assessment[];
  assessment_versions?: AssessmentVersion[];
  assessment_sections?: AssessmentSection[];
  assessment_questions?: AssessmentQuestion[];
  assessment_options?: AssessmentOption[];
  assessment_assignments?: AssessmentAssignment[];
  assessment_attempts?: AssessmentAttempt[];
  assessment_answers?: AssessmentAnswer[];
  assessment_events?: AssessmentEvent[];
  assessment_results?: AssessmentResult[];
  assessment_reviews?: AssessmentReview[];
  assessment_question_bank?: AssessmentQuestionBankItem[];
}

export interface ResearcherVerificationRequest {
  id: string;
  scholar_profile_id: string;
  profile_id: string;
  category: VerificationCategory;
  document_type: string;
  document_name: string;
  document_url: string;
  document_number?: string;
  notes?: string;
  status: CategoryVerificationStatus;
  admin_feedback?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface PassportExperience {
  id: string;
  role: string;
  organization: string;
  department?: string;
  start_date: string;
  end_date?: string;
  current: boolean;
  description: string;
}

export interface PassportAchievement {
  id: string;
  title: string;
  issuer: string;
  year: number;
  description?: string;
  credential_url?: string;
}

export interface PassportPublication {
  id: string;
  title: string;
  venue: string;
  year: number;
  doi?: string;
  citations_count?: number;
}

export interface ResearchPassport {
  id: string;
  profile_id: string;
  slug: string;
  headline: string;
  bio: string;
  research_domains: string[];
  skills: string[];
  primary_affiliation: string;
  orcid?: string;
  google_scholar_id?: string;
  visibility: "public" | "registered_only" | "private";
  verified_status: "unverified" | "partially_verified" | "fully_verified";
  experiences: PassportExperience[];
  publications: PassportPublication[];
  achievements: PassportAchievement[];
  assessment_achievements?: PassportAssessmentAchievement[];
  metrics: {
    collaborations_count: number;
    projects_completed: number;
    mentorship_hours: number;
    endorsements_count: number;
  };
  custom_links?: { title: string; url: string }[];
  pdf_exported_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  application_id: string;
  internship_id: string;
  student_profile_id: string;
  scholar_profile_id: string;
  title: string;
  description: string;
  due_date: string;
  deliverable_url?: string;
  deliverable_notes?: string;
  status: "pending" | "in_progress" | "submitted" | "approved" | "changes_requested";
  feedback?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SavedOpportunity {
  id: string;
  student_profile_id: string;
  internship_id: string;
  created_at: string;
}

export type InstitutionRole =
  | "owner"
  | "admin"
  | "department_coordinator"
  | "research_supervisor"
  | "read_only";

export interface Institution {
  id: string;
  owner_profile_id?: string;
  name: string;
  slug: string;
  code: string;
  type: "University" | "Research Institute" | "College" | "Corporate Lab" | "Research Organization";
  country: string;
  state: string;
  city: string;
  website_url: string;
  logo_url?: string;
  description?: string;
  domain_email_suffix: string;
  accreditation: string;
  verification_status: "pending" | "verified" | "rejected";
  verification_notes?: string;
  tier: "Standard" | "Silver" | "Gold" | "Platinum";
  contact_person_name: string;
  contact_designation?: string;
  contact_person_email: string;
  contact_person_phone: string;
  departments: string[];
  research_domains?: string[];
  active_scholars_count: number;
  active_internships_count: number;
  created_at: string;
  updated_at: string;
}

export interface InstitutionMember {
  id: string;
  institution_id: string;
  profile_id: string;
  role: InstitutionRole;
  department: string;
  title: string;
  is_active: boolean;
  joined_at: string;
  created_at: string;
}

export interface PartnershipEnquiry {
  id: string;
  institution_name: string;
  institution_type: string;
  country: string;
  representative_name: string;
  representative_email: string;
  representative_phone: string;
  representative_designation: string;
  estimated_students_scholars: string;
  areas_of_interest: string[];
  message: string;
  status: "new" | "contacted" | "approved" | "declined";
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  display_order: number;
  icon_name?: string;
  articles_count: number;
  created_at: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  slug: string;
  category_id: string;
  category_slug: string;
  excerpt: string;
  content: string;
  cover_image_url?: string;
  author_profile_id?: string;
  author_name: string;
  author_title: string;
  author_avatar_url?: string;
  reading_time_minutes: number;
  tags: string[];
  status: "draft" | "published" | "archived";
  is_featured: boolean;
  views_count: number;
  meta_title?: string;
  meta_description?: string;
  published_at?: string;
  created_at: string;
  updated_at: string;
}

export interface PlatformReport {
  id: string;
  reporter_profile_id?: string;
  entity_type: "opportunity" | "scholar" | "student" | "application" | "institution" | "article" | "assessment";
  entity_id: string;
  reason: string;
  details: string;
  status: "pending" | "resolved" | "dismissed";
  admin_action_notes?: string;
  resolved_at?: string;
  created_at: string;
}

export type SuccessStoryStatus = "draft" | "published" | "unpublished";

export interface SuccessStory {
  id: string;
  title: string;
  slug: string;
  person_name: string;
  person_role: string;
  academic_domain: string;
  institution_name?: string;
  summary: string;
  full_story: string;
  achievement: string;
  image_url?: string;
  status: SuccessStoryStatus;
  is_featured: boolean;
  display_order: number;
  published_at?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
}

// ============================================================
// STARSKY ASSESSMENT & EXAMINATION MANAGEMENT SYSTEM TYPES
// ============================================================

export type AssessmentCreatorType = "faculty" | "scholar" | "institution";

export type AssessmentType =
  | "Quiz"
  | "Subject Test"
  | "Skill Assessment"
  | "Research Aptitude Test"
  | "Internship Screening Test"
  | "Institutional Examination"
  | "Mock Test";

export type AssessmentDifficulty = "Beginner" | "Intermediate" | "Advanced" | "Research Level";

export type AssessmentSecurityMode = "standard" | "verified" | "proctored";

export type AssessmentStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "active"
  | "completed"
  | "archived"
  | "suspended";

export type AssessmentAudienceMode = "specific_candidates" | "eligible_audience";

export type AssessmentResultReleaseMode =
  | "immediate"
  | "after_window_close"
  | "manual_release";

export type AssessmentQuestionType =
  | "mcq_single"
  | "mcq_multi"
  | "true_false"
  | "short_answer"
  | "long_descriptive"
  | "numerical"
  | "case_study"
  | "research_analysis"
  | "code_editor"
  | "data_interpretation"
  | "file_upload"
  | "video_response"
  | "essay";

export interface AssessmentEligibilityCriteria {
  domain_ids?: string[];
  specialization_ids?: string[];
  universities?: string[];
  degrees?: string[];
  departments?: string[];
  academic_years?: string[];
  graduation_years?: number[];
  skills?: string[];
  academic_interests?: string[];
  verified_only?: boolean;
}

export interface AssessmentOption {
  id: string;
  question_id: string;
  label: string;
  text: string;
  image_url?: string;
  is_correct: boolean;
  display_order: number;
}

export interface AssessmentQuestion {
  id: string;
  assessment_id: string;
  section_id: string;
  question_type: AssessmentQuestionType;
  prompt: string;
  context_passage?: string;
  image_url?: string;
  code_language?: string;
  starter_code?: string;
  marks: number;
  negative_marks: number;
  difficulty: AssessmentDifficulty;
  topic_tag?: string;
  time_limit_seconds?: number;
  is_required: boolean;
  word_limit?: number;
  numerical_answer?: number;
  numerical_tolerance?: number;
  correct_boolean?: boolean;
  model_answer_guideline?: string;
  explanation?: string;
  options: AssessmentOption[];
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface AssessmentSection {
  id: string;
  assessment_id: string;
  title: string;
  instructions?: string;
  time_limit_minutes?: number;
  display_order: number;
  created_at: string;
}

export interface AssessmentVersion {
  id: string;
  assessment_id: string;
  version_number: number;
  title: string;
  description: string;
  instructions: string;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  negative_marking_enabled: boolean;
  default_negative_marks: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  security_mode: AssessmentSecurityMode;
  sections_snapshot: AssessmentSection[];
  questions_snapshot: AssessmentQuestion[];
  published_by: string;
  published_at: string;
}

export interface Assessment {
  id: string;
  title: string;
  description: string;
  instructions: string;
  creator_type: AssessmentCreatorType;
  creator_profile_id: string;
  creator_name: string;
  creator_affiliation?: string;
  institution_id?: string;
  department?: string;
  category: string;
  assessment_type: AssessmentType;
  domain_id?: string;
  domain_name?: string;
  specialization_id?: string;
  specialization_name?: string;
  difficulty: AssessmentDifficulty;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  negative_marking_enabled: boolean;
  default_negative_marks: number;
  max_attempts: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  allow_navigation: boolean;
  auto_submit_on_timeout: boolean;
  result_release_mode: AssessmentResultReleaseMode;
  results_released: boolean;
  results_released_at?: string;
  security_mode: AssessmentSecurityMode;
  allow_passport_badge: boolean;
  linked_internship_id?: string;
  audience_mode: AssessmentAudienceMode;
  selected_student_profile_ids: string[];
  eligibility_criteria?: AssessmentEligibilityCriteria;
  evaluator_profile_ids?: string[];
  start_at: string;
  end_at: string;
  status: AssessmentStatus;
  published_version_id?: string;
  version_count: number;
  suspended_reason?: string;
  suspended_by?: string;
  suspended_at?: string;
  created_at: string;
  updated_at: string;
  published_at?: string;
}

export interface AssessmentAssignment {
  id: string;
  assessment_id: string;
  version_id: string;
  student_profile_id: string;
  student_user_id: string;
  assigned_via: AssessmentAudienceMode;
  assigned_by: string;
  assigned_at: string;
  notified_at?: string;
}

export type AssessmentAttemptStatus =
  | "in_progress"
  | "submitted"
  | "auto_submitted"
  | "under_evaluation"
  | "evaluated"
  | "invalidated";

export interface AssessmentAttempt {
  id: string;
  assessment_id: string;
  version_id: string;
  student_user_id: string;
  student_profile_id: string;
  attempt_number: number;
  status: AssessmentAttemptStatus;
  started_at: string;
  server_deadline_at: string;
  submitted_at?: string;
  last_synced_at: string;
  question_order: string[];
  option_orders: Record<string, string[]>;
  sync_version: number;
  tab_switch_count: number;
  fullscreen_exit_count: number;
  disconnection_count: number;
  security_mode: AssessmentSecurityMode;
  client_user_agent?: string;
  created_at: string;
  updated_at: string;
}

export interface AssessmentAnswer {
  id: string;
  attempt_id: string;
  assessment_id: string;
  question_id: string;
  student_user_id: string;
  selected_option_ids?: string[];
  boolean_answer?: boolean | null;
  numerical_response?: number | null;
  text_response?: string;
  code_response?: string;
  code_language?: string;
  file_url?: string;
  video_url?: string;
  marked_for_review: boolean;
  time_spent_seconds: number;
  client_updated_at?: string;
  answer_version: number;
  is_auto_graded: boolean;
  auto_score?: number;
  manual_score?: number;
  awarded_marks?: number;
  evaluator_feedback?: string;
  evaluated_by?: string;
  evaluated_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AssessmentEvent {
  id: string;
  assessment_id: string;
  attempt_id?: string;
  actor_profile_id: string;
  actor_role: AccountRole;
  event_type:
    | "created"
    | "updated"
    | "published"
    | "scheduled"
    | "suspended"
    | "unsuspended"
    | "attempt_started"
    | "attempt_resumed"
    | "answer_saved"
    | "offline_sync"
    | "tab_switch"
    | "fullscreen_exit"
    | "submitted"
    | "auto_submitted"
    | "evaluation_draft_saved"
    | "evaluation_finalized"
    | "results_released"
    | "passport_added"
    | "reported";
  details: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AssessmentResult {
  id: string;
  attempt_id: string;
  assessment_id: string;
  version_id: string;
  student_user_id: string;
  student_profile_id: string;
  total_marks: number;
  auto_graded_marks: number;
  manual_graded_marks: number;
  obtained_marks: number;
  percentage: number;
  passed: boolean;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  pending_manual_count: number;
  evaluation_status: "auto_completed" | "pending_manual" | "draft_review" | "finalized";
  section_scores: Array<{
    section_id: string;
    section_title: string;
    obtained_marks: number;
    total_marks: number;
    percentage: number;
  }>;
  topic_breakdown: Array<{
    topic: string;
    obtained_marks: number;
    total_marks: number;
    accuracy: number;
  }>;
  overall_feedback?: string;
  evaluated_by?: string;
  evaluated_at?: string;
  is_released: boolean;
  released_at?: string;
  added_to_passport?: boolean;
  passport_added_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AssessmentReview {
  id: string;
  attempt_id: string;
  assessment_id: string;
  evaluator_profile_id: string;
  evaluator_name: string;
  status: "draft" | "finalized";
  overall_feedback: string;
  question_scores: Record<string, { marks: number; feedback: string }>;
  created_at: string;
  updated_at: string;
  finalized_at?: string;
}

export interface AssessmentQuestionBankItem {
  id: string;
  owner_profile_id: string;
  owner_type: AssessmentCreatorType;
  institution_id?: string;
  title: string;
  domain_id?: string;
  specialization_id?: string;
  topic_tag?: string;
  question_type: AssessmentQuestionType;
  prompt: string;
  context_passage?: string;
  image_url?: string;
  code_language?: string;
  starter_code?: string;
  marks: number;
  negative_marks: number;
  difficulty: AssessmentDifficulty;
  word_limit?: number;
  numerical_answer?: number;
  numerical_tolerance?: number;
  correct_boolean?: boolean;
  model_answer_guideline?: string;
  explanation?: string;
  options: Array<{
    id: string;
    label: string;
    text: string;
    is_correct: boolean;
    display_order: number;
  }>;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export interface PassportAssessmentAchievement {
  id: string;
  assessment_id: string;
  attempt_id: string;
  result_id: string;
  assessment_title: string;
  issuer_name: string;
  issuer_type: AssessmentCreatorType;
  issuer_affiliation?: string;
  domain_name?: string;
  specialization_name?: string;
  difficulty: AssessmentDifficulty;
  obtained_marks: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  skill_breakdown: Array<{
    topic: string;
    accuracy: number;
  }>;
  verified: boolean;
  completed_at: string;
  added_at: string;
}

