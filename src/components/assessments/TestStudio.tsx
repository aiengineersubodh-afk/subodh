"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  Layers,
  Loader2,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  AcademicDomain,
  AssessmentAudienceMode,
  AssessmentDifficulty,
  AssessmentQuestionBankItem,
  AssessmentQuestionType,
  AssessmentResultReleaseMode,
  AssessmentSecurityMode,
  AssessmentType,
  Specialization,
} from "@/types/database";

type StudioRole = "faculty" | "scholar" | "institution";
type StudioTab = "overview" | "assessments" | "create" | "bank" | "analytics" | "evaluate";

interface CandidateRow {
  profile_id: string;
  student_profile_id: string;
  full_name: string;
  email: string;
  college_university: string;
  degree: string;
  department: string;
  domain_name?: string;
  specialization_name?: string;
  current_year_semester: string;
  graduation_year: number;
  skills: string[];
  email_verified: boolean;
}

interface DraftSection {
  id: string;
  title: string;
  instructions: string;
  time_limit_minutes?: number;
}

interface DraftOption {
  id: string;
  label: string;
  text: string;
  is_correct: boolean;
}

interface DraftQuestion {
  id: string;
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
  word_limit?: number;
  is_required: boolean;
  numerical_answer?: number | string;
  numerical_tolerance?: number | string;
  correct_boolean?: boolean;
  model_answer_guideline?: string;
  explanation?: string;
  options: DraftOption[];
}

const QUESTION_TYPE_LABELS: Record<AssessmentQuestionType, string> = {
  mcq_single: "Multiple Choice (Single Correct)",
  mcq_multi: "Multiple Choice (Multi-Select)",
  true_false: "True / False",
  numerical: "Numerical Value",
  short_answer: "Short Answer",
  long_descriptive: "Long Descriptive",
  case_study: "Case Study",
  research_analysis: "Research Paper Analysis",
  code_editor: "Coding / Algorithmic (Editor)",
  data_interpretation: "Data Interpretation",
  file_upload: "File Upload Response",
  video_response: "Video / Presentation Link",
  essay: "Essay / Research Proposal",
};

const ASSESSMENT_TYPES: AssessmentType[] = [
  "Quiz",
  "Subject Test",
  "Skill Assessment",
  "Research Aptitude Test",
  "Internship Screening Test",
  "Institutional Examination",
  "Mock Test",
];

const DIFFICULTIES: AssessmentDifficulty[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Research Level",
];

function createDefaultOption(idx: number, isCorrect = false): DraftOption {
  return {
    id: `tmp-opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: String.fromCharCode(65 + idx),
    text: "",
    is_correct: isCorrect,
  };
}

function createBlankQuestion(sectionId: string): DraftQuestion {
  return {
    id: `tmp-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    section_id: sectionId,
    question_type: "mcq_single",
    prompt: "",
    marks: 2,
    negative_marks: 0,
    difficulty: "Intermediate",
    topic_tag: "",
    is_required: false,
    correct_boolean: true,
    numerical_answer: "",
    numerical_tolerance: 0.01,
    code_language: "python",
    starter_code: "",
    options: [
      createDefaultOption(0, true),
      createDefaultOption(1, false),
      createDefaultOption(2, false),
      createDefaultOption(3, false),
    ],
  };
}

function toLocalDateTimeInput(iso: string): string {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export default function TestStudio({ studioRole }: { studioRole: StudioRole }) {
  const scopeParam = studioRole === "institution" ? "institution" : "personal";
  const backHref =
    studioRole === "institution"
      ? "/dashboard/institution"
      : studioRole === "scholar"
      ? "/dashboard/scholar"
      : "/dashboard/faculty";

  const [activeTab, setActiveTab] = useState<StudioTab>("overview");
  const [loading, setLoading] = useState(true);
  const [authority, setAuthority] = useState<{
    canCreate: boolean;
    canViewStudio: boolean;
    creatorType?: string;
    institutionName?: string;
    institutionRole?: string;
    denialReason?: string;
  } | null>(null);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [institutionMembers, setInstitutionMembers] = useState<any[]>([]);
  const [domains, setDomains] = useState<AcademicDomain[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Wizard state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Step 1: Basic Info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState(
    "Read each question carefully. Your responses are auto-saved continuously. The timer is synchronized with the STARSKY server."
  );
  const [category, setCategory] = useState("Academic Research");
  const [assessmentType, setAssessmentType] = useState<AssessmentType>(
    studioRole === "institution" ? "Institutional Examination" : "Subject Test"
  );
  const [domainId, setDomainId] = useState("");
  const [specializationId, setSpecializationId] = useState("");
  const [difficulty, setDifficulty] = useState<AssessmentDifficulty>("Intermediate");
  const [department, setDepartment] = useState("");
  const [allowPassportBadge, setAllowPassportBadge] = useState(true);

  // Step 2: Candidate Selection
  const [audienceMode, setAudienceMode] = useState<AssessmentAudienceMode>("specific_candidates");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [evaluatorIds, setEvaluatorIds] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [candLoading, setCandLoading] = useState(false);
  const [candTotal, setCandTotal] = useState(0);
  const [candPage, setCandPage] = useState(1);
  const [candFacets, setCandFacets] = useState<{
    universities: string[];
    degrees: string[];
    departments: string[];
    academic_years: string[];
  }>({ universities: [], degrees: [], departments: [], academic_years: [] });
  const [candSearch, setCandSearch] = useState("");
  const [candDomain, setCandDomain] = useState("");
  const [candSpec, setCandSpec] = useState("");
  const [candUni, setCandUni] = useState("");
  const [candDegree, setCandDegree] = useState("");
  const [candDept, setCandDept] = useState("");
  const [candYear, setCandYear] = useState("");
  const [candSkill, setCandSkill] = useState("");
  const [candVerifiedOnly, setCandVerifiedOnly] = useState(false);

  // Step 3: Config & Security
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [passingMarks, setPassingMarks] = useState(4);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [negativeMarkingEnabled, setNegativeMarkingEnabled] = useState(false);
  const [defaultNegativeMarks, setDefaultNegativeMarks] = useState(0.5);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [allowNavigation, setAllowNavigation] = useState(true);
  const [autoSubmitOnTimeout, setAutoSubmitOnTimeout] = useState(true);
  const [resultReleaseMode, setResultReleaseMode] =
    useState<AssessmentResultReleaseMode>("manual_release");
  const [securityMode, setSecurityMode] = useState<AssessmentSecurityMode>("standard");
  const [startAt, setStartAt] = useState(() => toLocalDateTimeInput(new Date().toISOString()));
  const [endAt, setEndAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
  );

  // Step 4 & 5: Sections & Questions
  const initialSecId = "sec-default-1";
  const [sections, setSections] = useState<DraftSection[]>([
    { id: initialSecId, title: "Section A: Core Questions", instructions: "" },
  ]);
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    createBlankQuestion(initialSecId),
  ]);

  // Question Bank
  const [bankItems, setBankItems] = useState<AssessmentQuestionBankItem[]>([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const [showBankImportModal, setShowBankImportModal] = useState(false);

  // Analytics & Evaluation
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>("");
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [evalData, setEvalData] = useState<any>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, { marks: number; feedback: string }>>({});
  const [overallFeedbackDraft, setOverallFeedbackDraft] = useState("");
  const [savingEval, setSavingEval] = useState(false);

  const loadStudio = useCallback(async () => {
    setLoading(true);
    try {
      const [asmtRes, taxRes] = await Promise.all([
        fetch(`/api/assessments?scope=${scopeParam}`),
        fetch("/api/public?scope=taxonomy"),
      ]);
      const asmtJson = await asmtRes.json();
      const taxJson = await taxRes.json();
      if (asmtRes.ok && asmtJson.success) {
        setAuthority(asmtJson.authority);
        setAssessments(asmtJson.assessments || []);
        setInstitutionMembers(asmtJson.institution_members || []);
        if (!selectedAssessmentId && asmtJson.assessments?.length > 0) {
          const firstPub = asmtJson.assessments.find((a: any) => a.status !== "draft");
          if (firstPub) setSelectedAssessmentId(firstPub.id);
        }
      } else {
        setAuthority({
          canCreate: false,
          canViewStudio: false,
          denialReason: asmtJson.error || "Unable to load Assessment Studio.",
        });
      }
      if (taxRes.ok) {
        setDomains(taxJson.domains || []);
        setSpecializations(taxJson.specializations || []);
      }
    } catch {
      setBanner({ type: "error", text: "Failed to load Assessment Center data." });
    } finally {
      setLoading(false);
    }
  }, [scopeParam, selectedAssessmentId]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const loadCandidates = useCallback(async () => {
    setCandLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("scope", scopeParam);
      sp.set("page", String(candPage));
      sp.set("limit", "20");
      if (candSearch) sp.set("search", candSearch);
      if (candDomain) sp.set("domain_id", candDomain);
      if (candSpec) sp.set("specialization_id", candSpec);
      if (candUni) sp.set("university", candUni);
      if (candDegree) sp.set("degree", candDegree);
      if (candDept) sp.set("department", candDept);
      if (candYear) sp.set("academic_year", candYear);
      if (candSkill) sp.set("skill", candSkill);
      if (candVerifiedOnly) sp.set("verified_only", "true");

      const res = await fetch(`/api/assessments/candidates?${sp.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setCandidates(data.candidates || []);
        setCandTotal(data.pagination?.total || 0);
        if (data.facets) setCandFacets(data.facets);
      }
    } finally {
      setCandLoading(false);
    }
  }, [
    scopeParam,
    candPage,
    candSearch,
    candDomain,
    candSpec,
    candUni,
    candDegree,
    candDept,
    candYear,
    candSkill,
    candVerifiedOnly,
  ]);

  useEffect(() => {
    if (activeTab === "create" && wizardStep === 2) {
      loadCandidates();
    }
  }, [activeTab, wizardStep, loadCandidates]);

  const loadBank = useCallback(async () => {
    setBankLoading(true);
    try {
      const sp = new URLSearchParams({ scope: scopeParam });
      if (bankSearch) sp.set("search", bankSearch);
      const res = await fetch(`/api/assessments/question-bank?${sp.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setBankItems(data.items || []);
      }
    } finally {
      setBankLoading(false);
    }
  }, [scopeParam, bankSearch]);

  useEffect(() => {
    if (activeTab === "bank" || showBankImportModal) {
      loadBank();
    }
  }, [activeTab, showBankImportModal, loadBank]);

  const loadAnalytics = useCallback(async (id: string) => {
    if (!id) return;
    setAnalyticsLoading(true);
    try {
      const res = await fetch(`/api/assessments/${id}/analytics`);
      const data = await res.json();
      if (res.ok && data.success) {
        setAnalyticsData(data);
      } else {
        setAnalyticsData(null);
      }
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const loadEvaluationQueue = useCallback(async (id: string) => {
    if (!id) return;
    setEvalLoading(true);
    try {
      const res = await fetch(`/api/assessments/${id}/evaluate`);
      const data = await res.json();
      if (res.ok && data.success) {
        setEvalData(data);
        if (data.submissions?.length > 0) {
          const first = data.submissions[0];
          setActiveSubmissionId(first.attempt_id);
          initEvalDraft(first);
        } else {
          setActiveSubmissionId(null);
        }
      } else {
        setEvalData(null);
      }
    } finally {
      setEvalLoading(false);
    }
  }, []);

  const initEvalDraft = (sub: any) => {
    const map: Record<string, { marks: number; feedback: string }> = {};
    for (const r of sub.responses || []) {
      map[r.question_id] = {
        marks:
          typeof r.answer?.manual_score === "number"
            ? r.answer.manual_score
            : typeof r.answer?.awarded_marks === "number"
            ? r.answer.awarded_marks
            : 0,
        feedback: r.answer?.evaluator_feedback || "",
      };
    }
    setScoreDrafts(map);
    setOverallFeedbackDraft(sub.review?.overall_feedback || sub.result?.overall_feedback || "");
  };

  useEffect(() => {
    if (activeTab === "analytics" && selectedAssessmentId) {
      loadAnalytics(selectedAssessmentId);
    }
  }, [activeTab, selectedAssessmentId, loadAnalytics]);

  useEffect(() => {
    if (activeTab === "evaluate" && selectedAssessmentId) {
      loadEvaluationQueue(selectedAssessmentId);
    }
  }, [activeTab, selectedAssessmentId, loadEvaluationQueue]);

  const filteredSpecs = useMemo(() => {
    if (!domainId) return specializations;
    return specializations.filter((s) => s.domain_id === domainId);
  }, [domainId, specializations]);

  const computedTotalMarks = useMemo(
    () => Math.round(questions.reduce((s, q) => s + (Number(q.marks) || 0), 0) * 100) / 100,
    [questions]
  );

  const resetWizard = () => {
    const secId = `sec-${Date.now()}`;
    setEditingId(null);
    setWizardStep(1);
    setTitle("");
    setDescription("");
    setInstructions(
      "Read each question carefully. Your responses are auto-saved continuously. The timer is synchronized with the STARSKY server."
    );
    setCategory("Academic Research");
    setAssessmentType(studioRole === "institution" ? "Institutional Examination" : "Subject Test");
    setDomainId("");
    setSpecializationId("");
    setDifficulty("Intermediate");
    setDepartment("");
    setAllowPassportBadge(true);
    setAudienceMode("specific_candidates");
    setSelectedStudentIds([]);
    setEvaluatorIds([]);
    setDurationMinutes(45);
    setPassingMarks(4);
    setMaxAttempts(1);
    setNegativeMarkingEnabled(false);
    setDefaultNegativeMarks(0.5);
    setShuffleQuestions(false);
    setShuffleOptions(false);
    setAllowNavigation(true);
    setAutoSubmitOnTimeout(true);
    setResultReleaseMode("manual_release");
    setSecurityMode("standard");
    setStartAt(toLocalDateTimeInput(new Date().toISOString()));
    setEndAt(toLocalDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()));
    setSections([{ id: secId, title: "Section A: Core Questions", instructions: "" }]);
    setQuestions([createBlankQuestion(secId)]);
  };

  const openDraftForEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/assessments/${id}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.error || "Unable to load draft." });
        return;
      }
      const a = data.assessment;
      setEditingId(a.id);
      setTitle(a.title || "");
      setDescription(a.description || "");
      setInstructions(a.instructions || "");
      setCategory(a.category || "Academic Research");
      setAssessmentType(a.assessment_type || "Subject Test");
      setDomainId(a.domain_id || "");
      setSpecializationId(a.specialization_id || "");
      setDifficulty(a.difficulty || "Intermediate");
      setDepartment(a.department || "");
      setAllowPassportBadge(a.allow_passport_badge !== false);
      setAudienceMode(a.audience_mode || "specific_candidates");
      setSelectedStudentIds(a.selected_student_profile_ids || []);
      setEvaluatorIds(a.evaluator_profile_ids || []);
      setDurationMinutes(a.duration_minutes || 45);
      setPassingMarks(a.passing_marks || 0);
      setMaxAttempts(a.max_attempts || 1);
      setNegativeMarkingEnabled(Boolean(a.negative_marking_enabled));
      setDefaultNegativeMarks(a.default_negative_marks || 0);
      setShuffleQuestions(Boolean(a.shuffle_questions));
      setShuffleOptions(Boolean(a.shuffle_options));
      setAllowNavigation(a.allow_navigation !== false);
      setAutoSubmitOnTimeout(a.auto_submit_on_timeout !== false);
      setResultReleaseMode(a.result_release_mode || "manual_release");
      setSecurityMode(a.security_mode || "standard");
      setStartAt(toLocalDateTimeInput(a.start_at));
      setEndAt(toLocalDateTimeInput(a.end_at));
      setSections(
        data.sections?.length > 0
          ? data.sections
          : [{ id: "sec-1", title: "Section A", instructions: "" }]
      );
      setQuestions(
        data.questions?.length > 0
          ? data.questions
          : [createBlankQuestion(data.sections?.[0]?.id || "sec-1")]
      );
      setWizardStep(1);
      setActiveTab("create");
    } catch {
      setBanner({ type: "error", text: "Failed to open draft." });
    }
  };

  const buildPayload = () => ({
    scope: scopeParam,
    title,
    description,
    instructions,
    category,
    assessment_type: assessmentType,
    domain_id: domainId || undefined,
    specialization_id: specializationId || undefined,
    difficulty,
    department: department || undefined,
    allow_passport_badge: allowPassportBadge,
    audience_mode: audienceMode,
    selected_student_profile_ids: selectedStudentIds,
    eligibility_criteria:
      audienceMode === "eligible_audience"
        ? {
            domain_ids: candDomain ? [candDomain] : undefined,
            specialization_ids: candSpec ? [candSpec] : undefined,
            universities: candUni ? [candUni] : undefined,
            degrees: candDegree ? [candDegree] : undefined,
            departments: candDept ? [candDept] : undefined,
            academic_years: candYear ? [candYear] : undefined,
            skills: candSkill ? [candSkill] : undefined,
            verified_only: candVerifiedOnly || undefined,
          }
        : undefined,
    evaluator_profile_ids: evaluatorIds,
    duration_minutes: Number(durationMinutes),
    passing_marks: Number(passingMarks),
    max_attempts: Number(maxAttempts),
    negative_marking_enabled: negativeMarkingEnabled,
    default_negative_marks: Number(defaultNegativeMarks),
    shuffle_questions: shuffleQuestions,
    shuffle_options: shuffleOptions,
    allow_navigation: allowNavigation,
    auto_submit_on_timeout: autoSubmitOnTimeout,
    result_release_mode: resultReleaseMode,
    security_mode: securityMode,
    start_at: startAt ? new Date(startAt).toISOString() : new Date().toISOString(),
    end_at: endAt
      ? new Date(endAt).toISOString()
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    sections,
    questions,
  });

  const handleSaveDraft = async (): Promise<string | null> => {
    setBanner(null);
    setSaving(true);
    try {
      const payload = buildPayload();
      const url = editingId ? `/api/assessments/${editingId}` : "/api/assessments";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.error || "Failed to save draft." });
        return null;
      }
      setEditingId(data.assessment.id);
      setBanner({ type: "success", text: `Saved draft "${data.assessment.title}" successfully.` });
      await loadStudio();
      return data.assessment.id;
    } catch {
      setBanner({ type: "error", text: "Network error while saving draft." });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setBanner(null);
    setPublishing(true);
    try {
      const savedId = await handleSaveDraft();
      if (!savedId) {
        setPublishing(false);
        return;
      }
      const res = await fetch(`/api/assessments/${savedId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_student_profile_ids: selectedStudentIds }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.error || "Failed to publish assessment." });
        return;
      }
      setBanner({
        type: "success",
        text: `Published "${data.assessment.title}" (v${data.version.version_number}) to ${data.assigned_count} registered candidate(s)!`,
      });
      setSelectedAssessmentId(savedId);
      resetWizard();
      setActiveTab("assessments");
      await loadStudio();
    } catch {
      setBanner({ type: "error", text: "Network error while publishing assessment." });
    } finally {
      setPublishing(false);
    }
  };

  const handleReleaseResults = async (id: string) => {
    setBanner(null);
    const res = await fetch(`/api/assessments/${id}/publish-results`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({
        type: "success",
        text: `Results released to students (${data.released_count} released, ${data.notified_count} notified).`,
      });
      await loadStudio();
      if (activeTab === "analytics") await loadAnalytics(id);
    } else {
      setBanner({ type: "error", text: data.error || "Failed to release results." });
    }
  };

  const handleSaveQuestionToBank = async (q: DraftQuestion) => {
    const res = await fetch("/api/assessments/question-bank", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: scopeParam,
        title: q.prompt.slice(0, 60) || "Untitled Question",
        domain_id: domainId || undefined,
        specialization_id: specializationId || undefined,
        topic_tag: q.topic_tag,
        question_type: q.question_type,
        prompt: q.prompt,
        context_passage: q.context_passage,
        image_url: q.image_url,
        code_language: q.code_language,
        starter_code: q.starter_code,
        marks: q.marks,
        negative_marks: q.negative_marks,
        difficulty: q.difficulty,
        word_limit: q.word_limit,
        numerical_answer: q.numerical_answer,
        numerical_tolerance: q.numerical_tolerance,
        correct_boolean: q.correct_boolean,
        model_answer_guideline: q.model_answer_guideline,
        explanation: q.explanation,
        options: q.options,
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({ type: "success", text: "Question saved to your reusable Question Bank." });
    } else {
      setBanner({ type: "error", text: data.error || "Failed to save to Question Bank." });
    }
  };

  const handleImportFromBank = (item: AssessmentQuestionBankItem) => {
    const targetSecId = sections[0]?.id || initialSecId;
    const imported: DraftQuestion = {
      id: `tmp-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      section_id: targetSecId,
      question_type: item.question_type,
      prompt: item.prompt,
      context_passage: item.context_passage,
      image_url: item.image_url,
      code_language: item.code_language,
      starter_code: item.starter_code,
      marks: item.marks,
      negative_marks: item.negative_marks,
      difficulty: item.difficulty,
      topic_tag: item.topic_tag,
      word_limit: item.word_limit,
      is_required: false,
      numerical_answer: item.numerical_answer,
      numerical_tolerance: item.numerical_tolerance,
      correct_boolean: item.correct_boolean,
      model_answer_guideline: item.model_answer_guideline,
      explanation: item.explanation,
      options: (item.options || []).map((o, idx) => ({
        id: `tmp-opt-${Date.now()}-${idx}`,
        label: o.label,
        text: o.text,
        is_correct: o.is_correct,
      })),
    };
    setQuestions((prev) => [...prev, imported]);
    setShowBankImportModal(false);
    setBanner({ type: "success", text: `Imported "${item.title}" into question builder.` });
  };

  const handleSaveEvaluation = async (action: "save_draft" | "finalize") => {
    if (!selectedAssessmentId || !activeSubmissionId) return;
    setSavingEval(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/assessments/${selectedAssessmentId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attempt_id: activeSubmissionId,
          action,
          question_scores: scoreDrafts,
          overall_feedback: overallFeedbackDraft,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({
          type: "success",
          text:
            action === "finalize"
              ? `Evaluation finalized! Score: ${data.result.obtained_marks}/${data.result.total_marks} (${data.result.percentage}%).`
              : "Evaluation draft saved.",
        });
        await loadEvaluationQueue(selectedAssessmentId);
        await loadStudio();
      } else {
        setBanner({ type: "error", text: data.error || "Failed to save evaluation." });
      }
    } finally {
      setSavingEval(false);
    }
  };

  const handleDeleteOrArchive = async (id: string) => {
    const res = await fetch(`/api/assessments/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({
        type: "success",
        text: data.archived ? "Assessment archived safely." : "Draft deleted.",
      });
      await loadStudio();
    } else {
      setBanner({ type: "error", text: data.error || "Failed to delete/archive assessment." });
    }
  };

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      if (statusFilter !== "all" && a.effective_status !== statusFilter) return false;
      if (searchQuery) {
        const hay = `${a.title} ${a.category} ${a.domain_name || ""}`.toLowerCase();
        if (!hay.includes(searchQuery.toLowerCase())) return false;
      }
      return true;
    });
  }, [assessments, statusFilter, searchQuery]);

  const overviewStats = useMemo(() => {
    const total = assessments.length;
    const activeCount = assessments.filter(
      (a) => a.effective_status === "active" || a.effective_status === "scheduled"
    ).length;
    const totalAssigned = assessments.reduce((s, a) => s + (a.stats?.assigned_count || 0), 0);
    const pendingManual = assessments.reduce((s, a) => s + (a.stats?.pending_manual_count || 0), 0);
    return { total, activeCount, totalAssigned, pendingManual };
  }, [assessments]);

  const activeSubmission = useMemo(
    () => (evalData?.submissions || []).find((s: any) => s.attempt_id === activeSubmissionId),
    [evalData, activeSubmissionId]
  );

  const roleTitle =
    studioRole === "institution"
      ? "Institutional Examination & Assessment Studio"
      : studioRole === "scholar"
      ? "PhD Scholar Assessment Studio"
      : "Professor & Faculty Test Studio";

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading STARSKY Assessment Center...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Studio Top Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Dashboard
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3" /> STARSKY Assessment Center
                </span>
                {authority?.institutionName && (
                  <span className="text-xs font-medium text-slate-500">
                    {authority.institutionName} ({authority.institutionRole})
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">{roleTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {authority?.canCreate && (
              <button
                onClick={() => {
                  resetWizard();
                  setActiveTab("create");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Assessment
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-slate-100">
          {(
            [
              { id: "overview", label: "Overview", icon: Layers },
              { id: "assessments", label: "My Assessments", icon: FileText },
              { id: "create", label: editingId ? "Edit Draft" : "Create Assessment", icon: Plus, requiresWrite: true },
              { id: "bank", label: "Question Bank", icon: Database },
              { id: "analytics", label: "Results & Analytics", icon: BarChart3 },
              { id: "evaluate", label: "Manual Evaluation", icon: ClipboardCheck },
            ] as Array<{ id: StudioTab; label: string; icon: any; requiresWrite?: boolean }>
          )
            .filter((t) => !t.requiresWrite || authority?.canCreate)
            .map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? "border-blue-600 text-blue-700"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Authority Warning Banner (e.g. unapproved PhD scholar or read_only institution member) */}
        {authority && !authority.canCreate && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-900">Creator Action Restricted</h3>
              <p className="text-xs text-amber-800 mt-0.5">
                {authority.denialReason ||
                  "You currently have view-only access in the Assessment Studio."}
              </p>
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`rounded-xl border p-4 flex items-center justify-between gap-3 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button onClick={() => setBanner(null)} className="text-slate-500 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500 uppercase">Total Assessments</div>
                <div className="text-3xl font-bold text-slate-900 mt-1">{overviewStats.total}</div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500 uppercase">Active & Scheduled</div>
                <div className="text-3xl font-bold text-blue-600 mt-1">{overviewStats.activeCount}</div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500 uppercase">Candidates Assigned</div>
                <div className="text-3xl font-bold text-emerald-600 mt-1">{overviewStats.totalAssigned}</div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500 uppercase">Pending Manual Grading</div>
                <div className="text-3xl font-bold text-amber-600 mt-1">{overviewStats.pendingManual}</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Recent Assessments</h2>
                <button
                  onClick={() => setActiveTab("assessments")}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>
              {assessments.length === 0 ? (
                <div className="text-center py-10">
                  <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-600">No assessments created yet.</p>
                  {authority?.canCreate && (
                    <button
                      onClick={() => {
                        resetWizard();
                        setActiveTab("create");
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create Your First Assessment
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {assessments.slice(0, 5).map((a) => (
                    <div key={a.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">{a.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 capitalize">
                            {a.effective_status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {a.assessment_type} • {a.stats?.question_count || 0} Qs • {a.total_marks} Marks • {a.duration_minutes} mins • {a.stats?.assigned_count || 0} Assigned
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {a.status === "draft" && authority?.canCreate && (
                          <button
                            onClick={() => openDraftForEdit(a.id)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                          >
                            Edit Draft
                          </button>
                        )}
                        {a.status !== "draft" && (
                          <button
                            onClick={() => {
                              setSelectedAssessmentId(a.id);
                              setActiveTab("analytics");
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                          >
                            Analytics
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MY ASSESSMENTS */}
        {activeTab === "assessments" && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search assessments by title, category, or domain..."
                  className="w-full text-sm outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                {["all", "draft", "scheduled", "active", "completed", "suspended"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                      statusFilter === st
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredAssessments.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                No assessments match the selected filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredAssessments.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{a.title}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            a.effective_status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : a.effective_status === "scheduled"
                              ? "bg-blue-100 text-blue-800"
                              : a.effective_status === "suspended"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {a.effective_status}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-medium">
                          {a.assessment_type}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs">
                          {a.security_mode} mode
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{a.description || "No description provided."}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                        <span>{a.stats?.question_count || 0} Questions</span>
                        <span>{a.total_marks} Total Marks</span>
                        <span>{a.duration_minutes} mins</span>
                        <span>{a.stats?.assigned_count || 0} Assigned</span>
                        <span>{a.stats?.submitted_count || 0} Submitted</span>
                        {a.stats?.pending_manual_count > 0 && (
                          <span className="text-amber-700 font-semibold">
                            {a.stats.pending_manual_count} Pending Manual Review
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {a.status === "draft" && authority?.canCreate && (
                        <button
                          onClick={() => openDraftForEdit(a.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit Draft
                        </button>
                      )}
                      {a.status !== "draft" && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedAssessmentId(a.id);
                              setActiveTab("analytics");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                          >
                            <BarChart3 className="w-3.5 h-3.5" /> Analytics
                          </button>
                          <button
                            onClick={() => {
                              setSelectedAssessmentId(a.id);
                              setActiveTab("evaluate");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" /> Evaluate
                          </button>
                          {!a.results_released && authority?.canCreate && (
                            <button
                              onClick={() => handleReleaseResults(a.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              <Award className="w-3.5 h-3.5" /> Release Results
                            </button>
                          )}
                          <a
                            href={`/api/assessments/${a.id}/analytics?format=csv`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="w-3.5 h-3.5" /> CSV
                          </a>
                        </>
                      )}
                      {authority?.canCreate && (
                        <button
                          onClick={() => handleDeleteOrArchive(a.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 6-STEP CREATE / EDIT ASSESSMENT WIZARD */}
        {activeTab === "create" && authority?.canCreate && (
          <div className="space-y-6">
            {/* Step Progress Indicator */}
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {[
                  { n: 1, label: "Basic Info" },
                  { n: 2, label: "Candidates" },
                  { n: 3, label: "Config & Security" },
                  { n: 4, label: "Sections" },
                  { n: 5, label: "Questions" },
                  { n: 6, label: "Preview & Publish" },
                ].map((s) => (
                  <button
                    key={s.n}
                    onClick={() => setWizardStep(s.n)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition-colors ${
                      wizardStep === s.n
                        ? "bg-blue-600 text-white"
                        : wizardStep > s.n
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    <span className="opacity-75 mr-1">{s.n}.</span> {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* STEP 1: BASIC INFO */}
            {wizardStep === 1 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <h2 className="text-base font-bold text-slate-900">Step 1: Basic Assessment Information</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Assessment Title *
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Machine Learning Research Aptitude Examination 2026"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Assessment Type</label>
                    <select
                      value={assessmentType}
                      onChange={(e) => setAssessmentType(e.target.value as AssessmentType)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {ASSESSMENT_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty Level</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as AssessmentDifficulty)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Domain</label>
                    <select
                      value={domainId}
                      onChange={(e) => {
                        setDomainId(e.target.value);
                        setSpecializationId("");
                      }}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">All / Interdisciplinary</option>
                      {domains.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
                    <select
                      value={specializationId}
                      onChange={(e) => setSpecializationId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Select specialization</option>
                      {filteredSpecs.map((sp) => (
                        <option key={sp.id} value={sp.id}>{sp.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <input
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department (Optional)</label>
                    <input
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g., Computer Science & AI"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe the scope, topics covered, and purpose of this assessment."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Candidate Instructions</label>
                    <textarea
                      rows={3}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-2">
                    <input
                      id="passport-badge"
                      type="checkbox"
                      checked={allowPassportBadge}
                      onChange={(e) => setAllowPassportBadge(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <label htmlFor="passport-badge" className="text-sm text-slate-700">
                      Allow verified students to add finalized achievements from this assessment to their STARSKY Research Passport
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: CANDIDATE SELECTION */}
            {wizardStep === 2 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Step 2: Candidate Selection</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Querying real registered STARSKY students. Target audience is snapshotted at publish time.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAudienceMode("specific_candidates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        audienceMode === "specific_candidates"
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      Select Specific Candidates ({selectedStudentIds.length})
                    </button>
                    <button
                      onClick={() => setAudienceMode("eligible_audience")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        audienceMode === "eligible_audience"
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      Eligible Audience ({candTotal} matching)
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <input
                    value={candSearch}
                    onChange={(e) => {
                      setCandSearch(e.target.value);
                      setCandPage(1);
                    }}
                    placeholder="Search name, email, skill..."
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <select
                    value={candDomain}
                    onChange={(e) => {
                      setCandDomain(e.target.value);
                      setCandPage(1);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">All Domains</option>
                    {domains.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  <select
                    value={candUni}
                    onChange={(e) => {
                      setCandUni(e.target.value);
                      setCandPage(1);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">All Universities</option>
                    {candFacets.universities.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <select
                    value={candDegree}
                    onChange={(e) => {
                      setCandDegree(e.target.value);
                      setCandPage(1);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">All Degrees</option>
                    {candFacets.degrees.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    value={candDept}
                    onChange={(e) => {
                      setCandDept(e.target.value);
                      setCandPage(1);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">All Departments</option>
                    {candFacets.departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    value={candYear}
                    onChange={(e) => {
                      setCandYear(e.target.value);
                      setCandPage(1);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">All Academic Years</option>
                    {candFacets.academic_years.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <input
                    value={candSkill}
                    onChange={(e) => {
                      setCandSkill(e.target.value);
                      setCandPage(1);
                    }}
                    placeholder="Filter by skill (e.g. Python)"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={candVerifiedOnly}
                      onChange={(e) => setCandVerifiedOnly(e.target.checked)}
                    />
                    Verified Email Only
                  </label>
                </div>

                {/* Candidate Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Matching Registered Students: {candTotal}
                    </span>
                    {audienceMode === "specific_candidates" && candidates.length > 0 && (
                      <button
                        onClick={() => {
                          const pageIds = candidates.map((c) => c.profile_id);
                          const allSelected = pageIds.every((id) => selectedStudentIds.includes(id));
                          if (allSelected) {
                            setSelectedStudentIds((prev) =>
                              prev.filter((id) => !pageIds.includes(id))
                            );
                          } else {
                            setSelectedStudentIds((prev) =>
                              Array.from(new Set([...prev, ...pageIds]))
                            );
                          }
                        }}
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        Toggle All on Page
                      </button>
                    )}
                  </div>
                  {candLoading ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                      Searching registered students...
                    </div>
                  ) : candidates.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No registered students match the current filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                          <tr>
                            {audienceMode === "specific_candidates" && <th className="p-3 w-10">Sel</th>}
                            <th className="p-3">Student</th>
                            <th className="p-3">University / Institution</th>
                            <th className="p-3">Degree & Dept</th>
                            <th className="p-3">Domain</th>
                            <th className="p-3">Skills</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {candidates.map((c) => {
                            const checked = selectedStudentIds.includes(c.profile_id);
                            return (
                              <tr key={c.profile_id} className="hover:bg-slate-50">
                                {audienceMode === "specific_candidates" && (
                                  <td className="p-3">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedStudentIds((prev) =>
                                          checked
                                            ? prev.filter((id) => id !== c.profile_id)
                                            : [...prev, c.profile_id]
                                        )
                                      }
                                    />
                                  </td>
                                )}
                                <td className="p-3">
                                  <div className="font-semibold text-slate-900">{c.full_name}</div>
                                  <div className="text-slate-500">{c.email}</div>
                                </td>
                                <td className="p-3">{c.college_university || "—"}</td>
                                <td className="p-3">
                                  {c.degree || "—"} {c.department ? `• ${c.department}` : ""}
                                </td>
                                <td className="p-3">{c.domain_name || "—"}</td>
                                <td className="p-3">
                                  <div className="flex flex-wrap gap-1">
                                    {(c.skills || []).slice(0, 3).map((sk) => (
                                      <span key={sk} className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px]">
                                        {sk}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Institution Evaluator Assignment */}
                {studioRole === "institution" && institutionMembers.length > 0 && (
                  <div className="pt-4 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-slate-900 mb-2">
                      Assign Institutional Evaluators (Optional)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {institutionMembers
                        .filter((m) => m.role !== "read_only")
                        .map((m) => {
                          const active = evaluatorIds.includes(m.profile_id);
                          return (
                            <button
                              key={m.profile_id}
                              type="button"
                              onClick={() =>
                                setEvaluatorIds((prev) =>
                                  active
                                    ? prev.filter((id) => id !== m.profile_id)
                                    : [...prev, m.profile_id]
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                active
                                  ? "bg-indigo-600 text-white border-indigo-600"
                                  : "bg-white text-slate-700 border-slate-300"
                              }`}
                            >
                              {m.full_name} ({m.role})
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: CONFIG & SECURITY */}
            {wizardStep === 3 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <h2 className="text-base font-bold text-slate-900">Step 3: Assessment Configuration & Security Mode</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Passing Marks (Total currently: {computedTotalMarks})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={passingMarks}
                      onChange={(e) => setPassingMarks(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Maximum Attempts
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={maxAttempts}
                      onChange={(e) => setMaxAttempts(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Schedule Start Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      value={startAt}
                      onChange={(e) => setStartAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Schedule End Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      value={endAt}
                      onChange={(e) => setEndAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Result Release Mode
                    </label>
                    <select
                      value={resultReleaseMode}
                      onChange={(e) =>
                        setResultReleaseMode(e.target.value as AssessmentResultReleaseMode)
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="immediate">Immediate (Auto-graded tests)</option>
                      <option value="after_window_close">After Assessment Window Closes</option>
                      <option value="manual_release">Manual Release by Creator</option>
                    </select>
                  </div>
                </div>

                {/* Security Mode Cards */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Assessment Security Mode
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {(
                      [
                        {
                          id: "standard",
                          title: "Standard Mode",
                          desc: "Server-authoritative timer, autosave, attempt limits, and answer-key protection.",
                        },
                        {
                          id: "verified",
                          title: "Verified Mode",
                          desc: "Adds browser tab-switch detection, copy-warning telemetry, and full audit log.",
                        },
                        {
                          id: "proctored",
                          title: "Proctored Mode",
                          desc: "Browser fullscreen prompt, tab/focus violation counter, and integrity event logging.",
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSecurityMode(m.id)}
                        className={`p-4 rounded-xl border text-left transition-colors ${
                          securityMode === m.id
                            ? "border-blue-600 bg-blue-50/70"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                          <Shield className="w-4 h-4 text-blue-600" />
                          {m.title}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{m.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={negativeMarkingEnabled}
                      onChange={(e) => setNegativeMarkingEnabled(e.target.checked)}
                    />
                    Enable Negative Marking
                  </label>
                  {negativeMarkingEnabled && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-600">Default Deduction:</span>
                      <input
                        type="number"
                        min={0}
                        step="0.25"
                        value={defaultNegativeMarks}
                        onChange={(e) => setDefaultNegativeMarks(Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-slate-300 text-xs"
                      />
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={shuffleQuestions}
                      onChange={(e) => setShuffleQuestions(e.target.checked)}
                    />
                    Shuffle Question Order
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={shuffleOptions}
                      onChange={(e) => setShuffleOptions(e.target.checked)}
                    />
                    Shuffle MCQ Options
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowNavigation}
                      onChange={(e) => setAllowNavigation(e.target.checked)}
                    />
                    Allow Free Question Navigation
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoSubmitOnTimeout}
                      onChange={(e) => setAutoSubmitOnTimeout(e.target.checked)}
                    />
                    Auto-Submit on Server Timeout
                  </label>
                </div>
              </div>
            )}

            {/* STEP 4: SECTIONS */}
            {wizardStep === 4 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">Step 4: Assessment Sections</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) => [
                        ...prev,
                        {
                          id: `sec-${Date.now()}`,
                          title: `Section ${String.fromCharCode(65 + prev.length)}`,
                          instructions: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Section
                  </button>
                </div>
                <div className="space-y-3">
                  {sections.map((sec, idx) => (
                    <div key={sec.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <input
                          value={sec.title}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s))
                            )
                          }
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold bg-white"
                          placeholder={`Section ${idx + 1} title`}
                        />
                        {sections.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSections((prev) => prev.filter((s) => s.id !== sec.id))
                            }
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <input
                        value={sec.instructions}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((s) =>
                              s.id === sec.id ? { ...s, instructions: e.target.value } : s
                            )
                          )
                        }
                        placeholder="Optional section-specific instructions..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 5: QUESTION BUILDER */}
            {wizardStep === 5 && (
              <div className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Step 5: Question Builder ({questions.length} Questions • {computedTotalMarks} Marks)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Supports all 13 academic & research question types with auto-grading and manual rubrics.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBankImportModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Database className="w-3.5 h-3.5" /> Import from Bank
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => [
                          ...prev,
                          createBlankQuestion(sections[0]?.id || initialSecId),
                        ])
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Question
                    </button>
                  </div>
                </div>

                {questions.map((q, qIdx) => (
                  <div key={q.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <span className="font-bold text-sm text-blue-700">Question {qIdx + 1}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={q.section_id}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? { ...item, section_id: e.target.value } : item
                              )
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        >
                          {sections.map((s) => (
                            <option key={s.id} value={s.id}>{s.title}</option>
                          ))}
                        </select>
                        <select
                          value={q.question_type}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? { ...item, question_type: e.target.value as AssessmentQuestionType }
                                  : item
                              )
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-medium"
                        >
                          {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>{lbl}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleSaveQuestionToBank(q)}
                          className="px-2.5 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 text-xs font-medium hover:bg-indigo-50"
                        >
                          Save to Bank
                        </button>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((item) => item.id !== q.id))
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <textarea
                        rows={2}
                        value={q.prompt}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id ? { ...item, prompt: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Enter question statement..."
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                      />

                      {(q.question_type === "case_study" ||
                        q.question_type === "research_analysis" ||
                        q.question_type === "data_interpretation") && (
                        <textarea
                          rows={3}
                          value={q.context_passage || ""}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? { ...item, context_passage: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Paste case study passage, abstract, or dataset description..."
                          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      )}

                      {/* MCQ Options */}
                      {(q.question_type === "mcq_single" || q.question_type === "mcq_multi") && (
                        <div className="space-y-2 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                          <div className="text-xs font-semibold text-slate-600">
                            Options (check correct answer{q.question_type === "mcq_multi" ? "s" : ""}):
                          </div>
                          {q.options.map((opt, oIdx) => (
                            <div key={opt.id} className="flex items-center gap-2">
                              <input
                                type={q.question_type === "mcq_single" ? "radio" : "checkbox"}
                                name={`correct-${q.id}`}
                                checked={opt.is_correct}
                                onChange={(e) =>
                                  setQuestions((prev) =>
                                    prev.map((item) => {
                                      if (item.id !== q.id) return item;
                                      return {
                                        ...item,
                                        options: item.options.map((o) =>
                                          q.question_type === "mcq_single"
                                            ? { ...o, is_correct: o.id === opt.id }
                                            : o.id === opt.id
                                            ? { ...o, is_correct: e.target.checked }
                                            : o
                                        ),
                                      };
                                    })
                                  )
                                }
                              />
                              <span className="text-xs font-bold w-5">{String.fromCharCode(65 + oIdx)}.</span>
                              <input
                                value={opt.text}
                                onChange={(e) =>
                                  setQuestions((prev) =>
                                    prev.map((item) =>
                                      item.id === q.id
                                        ? {
                                            ...item,
                                            options: item.options.map((o) =>
                                              o.id === opt.id ? { ...o, text: e.target.value } : o
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                                placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                              />
                              {q.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuestions((prev) =>
                                      prev.map((item) =>
                                        item.id === q.id
                                          ? {
                                              ...item,
                                              options: item.options.filter((o) => o.id !== opt.id),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="text-rose-500 p-1"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id
                                    ? {
                                        ...item,
                                        options: [
                                          ...item.options,
                                          createDefaultOption(item.options.length, false),
                                        ],
                                      }
                                    : item
                                )
                              )
                            }
                            className="text-xs font-semibold text-blue-600 hover:underline mt-1"
                          >
                            + Add Option
                          </button>
                        </div>
                      )}

                      {/* True/False */}
                      {q.question_type === "true_false" && (
                        <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                          <span className="font-semibold">Correct Answer:</span>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              checked={q.correct_boolean === true}
                              onChange={() =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, correct_boolean: true } : item
                                  )
                                )
                              }
                            />
                            True
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              checked={q.correct_boolean === false}
                              onChange={() =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, correct_boolean: false } : item
                                  )
                                )
                              }
                            />
                            False
                          </label>
                        </div>
                      )}

                      {/* Numerical */}
                      {q.question_type === "numerical" && (
                        <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Exact Numerical Answer
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={q.numerical_answer ?? ""}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id
                                      ? { ...item, numerical_answer: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Tolerance (+/-)
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={q.numerical_tolerance ?? 0.01}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id
                                      ? { ...item, numerical_tolerance: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                      )}

                      {/* Coding Editor */}
                      {q.question_type === "code_editor" && (
                        <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">
                              Starter Code (Manual evaluation / isolated sandbox-ready)
                            </span>
                            <select
                              value={q.code_language || "python"}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id
                                      ? { ...item, code_language: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                            >
                              <option value="python">Python</option>
                              <option value="javascript">JavaScript</option>
                              <option value="cpp">C++</option>
                              <option value="java">Java</option>
                              <option value="r">R</option>
                              <option value="sql">SQL</option>
                            </select>
                          </div>
                          <textarea
                            rows={3}
                            value={q.starter_code || ""}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id
                                    ? { ...item, starter_code: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder="# Optional starter template..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs bg-white"
                          />
                        </div>
                      )}

                      {/* Metadata row */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">Marks</label>
                          <input
                            type="number"
                            min={0.5}
                            step="0.5"
                            value={q.marks}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, marks: Number(e.target.value) } : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">Neg. Marks</label>
                          <input
                            type="number"
                            min={0}
                            step="0.25"
                            value={q.negative_marks}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id
                                    ? { ...item, negative_marks: Number(e.target.value) }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">Topic Tag</label>
                          <input
                            value={q.topic_tag || ""}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, topic_tag: e.target.value } : item
                                )
                              )
                            }
                            placeholder="e.g., Statistics"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">Image URL (Opt)</label>
                          <input
                            value={q.image_url || ""}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, image_url: e.target.value } : item
                                )
                              )
                            }
                            placeholder="https://... or /uploads/..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">Explanation / Rubric</label>
                          <input
                            value={q.explanation || ""}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, explanation: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Shown after release"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* STEP 6: PREVIEW & PUBLISH */}
            {wizardStep === 6 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <h2 className="text-base font-bold text-slate-900">Step 6: Final Review & Immutable Publish</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Title</div>
                    <div className="font-bold text-slate-900 mt-0.5">{title || "Untitled Assessment"}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Type & Security</div>
                    <div className="font-bold text-slate-900 mt-0.5 capitalize">
                      {assessmentType} • {securityMode}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Structure</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {sections.length} Section(s) • {questions.length} Question(s) • {computedTotalMarks} Marks
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Duration & Attempts</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {durationMinutes} mins • Max {maxAttempts} attempt(s)
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Target Audience</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {audienceMode === "specific_candidates"
                        ? `${selectedStudentIds.length} Specific Candidate(s)`
                        : `Eligible Audience Criteria`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Result Release</div>
                    <div className="font-bold text-slate-900 mt-0.5">{resultReleaseMode}</div>
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
                  <strong>Immutability Guarantee:</strong> Publishing creates an immutable version snapshot and assigns the assessment to your selected/eligible registered STARSKY students with in-app notifications.
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={saving || publishing}
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving || publishing}
                    onClick={handlePublish}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs disabled:opacity-50"
                  >
                    {publishing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Publish Assessment
                  </button>
                </div>
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={wizardStep <= 1}
                onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Previous Step
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {saving ? "Saving..." : "Save Draft"}
                </button>
                {wizardStep < 6 && (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => Math.min(6, s + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Next Step <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: QUESTION BANK */}
        {activeTab === "bank" && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Reusable Question Bank</h2>
                <p className="text-xs text-slate-500">
                  Save questions while authoring assessments and import them into future exams.
                </p>
              </div>
              <input
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search question bank..."
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs w-64"
              />
            </div>
            {bankLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading question bank...</div>
            ) : bankItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Your question bank is empty. Click &quot;Save to Bank&quot; on any question in the Question Builder.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {bankItems.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-semibold">
                          {QUESTION_TYPE_LABELS[item.question_type]}
                        </span>
                        <span className="text-xs text-slate-500">{item.marks} Marks</span>
                        {item.topic_tag && (
                          <span className="text-xs text-slate-500">• {item.topic_tag}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-900 mt-1">{item.prompt}</p>
                    </div>
                    {authority?.canCreate && (
                      <button
                        onClick={async () => {
                          await fetch(`/api/assessments/question-bank?id=${item.id}`, {
                            method: "DELETE",
                          });
                          loadBank();
                        }}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: RESULTS & ANALYTICS */}
        {activeTab === "analytics" && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700">Select Assessment:</label>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white min-w-[260px]"
                >
                  <option value="">Choose a published assessment...</option>
                  {assessments
                    .filter((a) => a.status !== "draft")
                    .map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                </select>
              </div>
              {selectedAssessmentId && (
                <div className="flex items-center gap-2">
                  {authority?.canCreate && !analyticsData?.assessment?.results_released && (
                    <button
                      onClick={() => handleReleaseResults(selectedAssessmentId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      <Award className="w-3.5 h-3.5" /> Release Results
                    </button>
                  )}
                  <a
                    href={`/api/assessments/${selectedAssessmentId}/analytics?format=csv`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </a>
                </div>
              )}
            </div>

            {analyticsLoading ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                Loading analytics...
              </div>
            ) : !analyticsData ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                Select a published assessment to view performance analytics.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Assigned</div>
                    <div className="text-2xl font-bold mt-1">{analyticsData.summary.total_assigned}</div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Completed</div>
                    <div className="text-2xl font-bold text-blue-600 mt-1">
                      {analyticsData.summary.total_completed} ({analyticsData.summary.completion_rate}%)
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Average Score</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">
                      {analyticsData.summary.avg_score} ({analyticsData.summary.avg_percentage}%)
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Highest / Lowest</div>
                    <div className="text-2xl font-bold mt-1">
                      {analyticsData.summary.highest_score} / {analyticsData.summary.lowest_score}
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Pass Rate</div>
                    <div className="text-2xl font-bold text-indigo-600 mt-1">
                      {analyticsData.summary.pass_rate}%
                    </div>
                  </div>
                </div>

                {/* Candidate Results Table */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 font-bold text-sm">
                    Individual Candidate Reports
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                          <th className="p-3">Candidate</th>
                          <th className="p-3">University</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Score</th>
                          <th className="p-3">Result</th>
                          <th className="p-3">Integrity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(analyticsData.candidates || []).map((c: any) => (
                          <tr key={c.student_user_id}>
                            <td className="p-3">
                              <div className="font-semibold text-slate-900">{c.full_name}</div>
                              <div className="text-slate-500">{c.email}</div>
                            </td>
                            <td className="p-3">{c.college_university || "—"}</td>
                            <td className="p-3 capitalize">{c.status.replace(/_/g, " ")}</td>
                            <td className="p-3 font-semibold">
                              {c.obtained_marks !== null
                                ? `${c.obtained_marks} / ${c.total_marks} (${c.percentage}%)`
                                : "—"}
                            </td>
                            <td className="p-3">
                              {c.passed === null ? (
                                "—"
                              ) : c.passed ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                  Pass
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">
                                  Below Cutoff
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-slate-500">
                              {c.tab_switch_count > 0 ? `${c.tab_switch_count} tab switches` : "Clean"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 6: MANUAL EVALUATION */}
        {activeTab === "evaluate" && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-700">Select Assessment:</label>
              <select
                value={selectedAssessmentId}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white min-w-[260px]"
              >
                <option value="">Choose an assessment...</option>
                {assessments
                  .filter((a) => a.status !== "draft")
                  .map((a) => (
                    <option key={a.id} value={a.id}>{a.title}</option>
                  ))}
              </select>
            </div>

            {evalLoading ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                Loading candidate submissions...
              </div>
            ) : !evalData || (evalData.submissions || []).length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                No submitted attempts found for evaluation yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                    Submissions ({evalData.submissions.length})
                  </h3>
                  {evalData.submissions.map((sub: any) => (
                    <button
                      key={sub.attempt_id}
                      onClick={() => {
                        setActiveSubmissionId(sub.attempt_id);
                        initEvalDraft(sub);
                      }}
                      className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                        activeSubmissionId === sub.attempt_id
                          ? "border-blue-600 bg-blue-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-bold text-slate-900">{sub.student.full_name}</div>
                      <div className="text-slate-500">{sub.student.college_university || sub.student.email}</div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="capitalize text-slate-600">{sub.status.replace(/_/g, " ")}</span>
                        {sub.result && (
                          <span className="font-semibold text-blue-700">
                            {sub.result.obtained_marks}/{sub.result.total_marks}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  {activeSubmission ? (
                    <>
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="font-bold text-base text-slate-900">
                            {activeSubmission.student.full_name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            Submitted {activeSubmission.submitted_at ? new Date(activeSubmission.submitted_at).toLocaleString() : ""}
                          </p>
                        </div>
                        {activeSubmission.result && (
                          <div className="text-right">
                            <div className="text-lg font-bold text-blue-700">
                              {activeSubmission.result.obtained_marks} / {activeSubmission.result.total_marks}
                            </div>
                            <div className="text-xs text-slate-500">
                              {activeSubmission.result.evaluation_status}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-4">
                        {(activeSubmission.responses || []).map((r: any, idx: number) => (
                          <div key={r.question_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-800">
                                Q{idx + 1} ({QUESTION_TYPE_LABELS[r.question_type as AssessmentQuestionType] || r.question_type})
                              </span>
                              <span className="font-semibold text-slate-600">Max: {r.marks} marks</span>
                            </div>
                            <p className="text-sm text-slate-900">{r.prompt}</p>
                            <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                              <strong>Student Response: </strong>
                              {r.answer?.text_response ||
                                r.answer?.code_response ||
                                (r.answer?.selected_option_ids?.length
                                  ? r.options
                                      ?.filter((o: any) =>
                                        r.answer.selected_option_ids.includes(o.id)
                                      )
                                      .map((o: any) => `${o.label}. ${o.text}`)
                                      .join(", ")
                                  : r.answer?.boolean_answer !== null &&
                                    r.answer?.boolean_answer !== undefined
                                  ? String(r.answer.boolean_answer)
                                  : r.answer?.numerical_response !== null &&
                                    r.answer?.numerical_response !== undefined
                                  ? String(r.answer.numerical_response)
                                  : r.answer?.file_url ||
                                    r.answer?.video_url ||
                                    "(Unattempted)")}
                            </div>
                            {evalData.can_evaluate && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Awarded Marks (0 - {r.marks})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={r.marks}
                                    step="0.5"
                                    value={scoreDrafts[r.question_id]?.marks ?? 0}
                                    onChange={(e) =>
                                      setScoreDrafts((prev) => ({
                                        ...prev,
                                        [r.question_id]: {
                                          marks: Number(e.target.value),
                                          feedback: prev[r.question_id]?.feedback || "",
                                        },
                                      }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Question Feedback
                                  </label>
                                  <input
                                    value={scoreDrafts[r.question_id]?.feedback || ""}
                                    onChange={(e) =>
                                      setScoreDrafts((prev) => ({
                                        ...prev,
                                        [r.question_id]: {
                                          marks: prev[r.question_id]?.marks ?? 0,
                                          feedback: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Evaluator comment..."
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {evalData.can_evaluate && (
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Overall Evaluator Feedback
                            </label>
                            <textarea
                              rows={2}
                              value={overallFeedbackDraft}
                              onChange={(e) => setOverallFeedbackDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                              placeholder="Summary comments for the candidate..."
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              disabled={savingEval}
                              onClick={() => handleSaveEvaluation("save_draft")}
                              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Save Draft Review
                            </button>
                            <button
                              disabled={savingEval}
                              onClick={() => handleSaveEvaluation("finalize")}
                              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              {savingEval ? "Finalizing..." : "Finalize Evaluation"}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Question Bank Import Modal */}
      {showBankImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Import Question from Bank</h3>
              <button onClick={() => setShowBankImportModal(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {bankItems.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  No saved questions in your Question Bank yet.
                </p>
              ) : (
                bankItems.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-blue-700">
                        {QUESTION_TYPE_LABELS[item.question_type]} • {item.marks} Marks
                      </div>
                      <div className="text-sm text-slate-800">{item.prompt}</div>
                    </div>
                    <button
                      onClick={() => handleImportFromBank(item)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shrink-0"
                    >
                      Import
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
