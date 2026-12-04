"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  Loader2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { TagInput } from "@/components/TagInput";
import { FileUploadField } from "@/components/FileUploadField";
import { AcademicDomain, Specialization } from "@/types/database";
import { CascadingAcademicSelector } from "@/components/CascadingAcademicSelector";
import { InternationalPhoneInput, validateInternationalPhone } from "@/components/PhoneInput";
import { getAcademicInterestSuggestions } from "@/lib/academic-interests";

const FACULTY_STEPS = [
  {
    number: 1,
    shortLabel: "Institution",
    title: "Institutional Affiliation & Position",
    description: "Provide your institution, department, academic designation, and contact details.",
    icon: Building2,
  },
  {
    number: 2,
    shortLabel: "Research & Lab",
    title: "Research Domain & Laboratory",
    description: "Specify your academic domain, primary specialization, lab name, and research bio.",
    icon: FlaskConical,
  },
  {
    number: 3,
    shortLabel: "Interests & Links",
    title: "Research Interests & Profiles",
    description: "Add research thrusts, mentoring preferences, and academic profile links.",
    icon: Briefcase,
  },
  {
    number: 4,
    shortLabel: "Review & Publish",
    title: "Review Profile & Launch Dashboard",
    description: "Optionally create your first research internship and activate your faculty hiring account.",
    icon: Award,
  },
];

const FACULTY_DESIGNATIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Head of Department (HOD)",
  "Principal Investigator (PI)",
  "Research Director",
  "Dean / Director",
  "Visiting / Adjunct Professor",
];

const QUALIFICATIONS = [
  "Ph.D.",
  "Post-Doctoral Fellow",
  "D.Sc. / Doctor of Science",
  "M.D. / Ph.D.",
  "M.Tech / M.E.",
  "Other",
];

export default function FacultyOnboardingPage() {
  const router = useRouter();
  const { session, loading: authLoading, refreshSession } = useAuth();

  const [domains, setDomains] = useState<AcademicDomain[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1: Personal & Institutional
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("Prefer not to say");
  const [country, setCountry] = useState("India");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [universityInstitution, setUniversityInstitution] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("Professor");
  const [highestQualification, setHighestQualification] = useState("Ph.D.");

  // Step 2: Domain, Lab & Research
  const [domainId, setDomainId] = useState("");
  const [specializationId, setSpecializationId] = useState("");
  const [researchField, setResearchField] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [currentResearchTopic, setCurrentResearchTopic] = useState("");
  const [biography, setBiography] = useState("");
  const [labName, setLabName] = useState("");
  const [labWebsiteUrl, setLabWebsiteUrl] = useState("");

  // Step 3: Interests & Links
  const [researchInterests, setResearchInterests] = useState<string[]>([]);
  const [technicalSkills, setTechnicalSkills] = useState<string[]>([]);
  const [googleScholarUrl, setGoogleScholarUrl] = useState("");
  const [orcidId, setOrcidId] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [personalWebsiteUrl, setPersonalWebsiteUrl] = useState("");
  const [internshipAvailability, setInternshipAvailability] = useState(true);

  // Step 4: Optional Initial Internship
  const [createInitialInternship, setCreateInitialInternship] = useState(false);
  const [internshipTitle, setInternshipTitle] = useState("");
  const [internshipDescription, setInternshipDescription] = useState("");
  const [requiredStudentSkills, setRequiredStudentSkills] = useState<string[]>([]);
  const [internshipDuration, setInternshipDuration] = useState("8 Weeks");
  const [internshipPositions, setInternshipPositions] = useState(2);
  const [internshipMode, setInternshipMode] = useState<"Remote" | "On-site" | "Hybrid">("Hybrid");
  const [internshipStipend, setInternshipStipend] = useState("Academic Credit / Certificate");
  const [internshipDeadline, setInternshipDeadline] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );

  // Load initial data and existing draft
  useEffect(() => {
    async function loadData() {
      try {
        const [pubRes, facRes] = await Promise.all([
          fetch("/api/public?scope=taxonomy"),
          fetch("/api/onboarding/faculty"),
        ]);

        if (pubRes.ok) {
          const pubData = await pubRes.json();
          setDomains(pubData.domains || []);
          setSpecializations(pubData.specializations || []);
        }

        if (facRes.ok) {
          const facData = await facRes.json();
          const user = facData.user;
          const fac = facData.facultyProfile;

          if (user) {
            setFullName(user.full_name || "");
            setPhone(user.phone || "");
            setGender(user.gender || "Prefer not to say");
            setCountry(user.country || "India");
            setState(user.state || "");
            setCity(user.city || "");
            setAvatarUrl(user.avatar_url || "");
          }

          if (fac) {
            setUniversityInstitution(fac.university_institution || "");
            setDepartment(fac.department || "");
            setDesignation(fac.designation || "Professor");
            setHighestQualification(fac.highest_qualification || "Ph.D.");
            setDomainId(fac.domain_id || "");
            setSpecializationId(fac.specialization_id || "");
            setResearchField(fac.research_field || "");
            setSpecialization(fac.specialization || "");
            setCurrentResearchTopic(fac.current_research_topic || "");
            setBiography(fac.biography || "");
            setLabName(fac.lab_name || "");
            setLabWebsiteUrl(fac.lab_website_url || "");
            setResearchInterests(fac.research_interests || []);
            setTechnicalSkills(fac.technical_skills || []);
            setGoogleScholarUrl(fac.google_scholar_url || "");
            setOrcidId(fac.orcid_id || "");
            setLinkedinUrl(fac.linkedin_url || "");
            setPersonalWebsiteUrl(fac.personal_website_url || "");
            setInternshipAvailability(fac.internship_availability ?? true);
            if (fac.onboarding_step && fac.onboarding_step > 1 && fac.onboarding_step <= 4) {
              setCurrentStep(fac.onboarding_step);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load onboarding data:", err);
      } finally {
        setLoadingInitial(false);
      }
    }

    loadData();
  }, []);

  // Update domain name and spec name when IDs change
  const currentDomain = useMemo(
    () => domains.find((d) => d.id === domainId),
    [domains, domainId]
  );
  const currentSpec = useMemo(
    () => specializations.find((s) => s.id === specializationId),
    [specializations, specializationId]
  );

  useEffect(() => {
    if (currentDomain) setResearchField(currentDomain.name);
    if (currentSpec) setSpecialization(currentSpec.name);
  }, [currentDomain, currentSpec]);

  // Suggested research interests
  const suggestedInterests = useMemo(() => {
    return getAcademicInterestSuggestions(domainId, specializationId);
  }, [domainId, specializationId]);

  // Save Draft Handler
  const handleSaveDraft = async () => {
    setSavingDraft(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const payload = {
        is_draft: true,
        onboarding_step: currentStep,
        full_name: fullName,
        phone,
        gender,
        country,
        state,
        city,
        avatar_url: avatarUrl,
        university_institution: universityInstitution,
        department,
        designation,
        highest_qualification: highestQualification,
        domain_id: domainId,
        specialization_id: specializationId,
        research_field: researchField,
        specialization,
        current_research_topic: currentResearchTopic,
        biography,
        lab_name: labName,
        lab_website_url: labWebsiteUrl,
        research_interests: researchInterests,
        technical_skills: technicalSkills,
        google_scholar_url: googleScholarUrl,
        orcid_id: orcidId,
        linkedin_url: linkedinUrl,
        personal_website_url: personalWebsiteUrl,
        internship_availability: internshipAvailability,
      };

      const res = await fetch("/api/onboarding/faculty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to save draft.");
      } else {
        setSuccessMessage("Draft progress saved successfully.");
        setTimeout(() => setSuccessMessage(""), 4000);
      }
    } catch {
      setErrorMessage("Network error while saving draft.");
    } finally {
      setSavingDraft(false);
    }
  };

  // Step Validation
  const validateCurrentStep = (): boolean => {
    setErrorMessage("");
    if (currentStep === 1) {
      if (!fullName.trim()) {
        setErrorMessage("Please enter your full legal name.");
        return false;
      }
      const phoneVal = validateInternationalPhone(phone, country);
      if (!phoneVal.isValid) {
        setErrorMessage(phoneVal.error || "Please enter a valid phone number.");
        return false;
      }
      if (!universityInstitution.trim()) {
        setErrorMessage("University / Institution name is required.");
        return false;
      }
      if (!department.trim()) {
        setErrorMessage("Academic department is required.");
        return false;
      }
      if (!designation.trim()) {
        setErrorMessage("Faculty designation is required.");
        return false;
      }
      return true;
    }

    if (currentStep === 2) {
      if (!domainId || !specializationId) {
        setErrorMessage("Please select your primary academic domain and specialization.");
        return false;
      }
      if (!currentResearchTopic.trim() || currentResearchTopic.trim().length < 5) {
        setErrorMessage("Please describe your primary research focus / lab thrust area (min 5 characters).");
        return false;
      }
      if (!biography.trim() || biography.trim().length < 20) {
        setErrorMessage("Please provide a short academic biography (min 20 characters).");
        return false;
      }
      return true;
    }

    if (currentStep === 3) {
      if (researchInterests.length === 0) {
        setErrorMessage("Please add at least one research interest or keyword.");
        return false;
      }
      return true;
    }

    return true;
  };

  // Next / Prev Step Navigation
  const handleNext = () => {
    if (validateCurrentStep()) {
      handleSaveDraft();
      setCurrentStep((prev) => Math.min(prev + 1, FACULTY_STEPS.length));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    setErrorMessage("");
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Final Submit
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCurrentStep()) return;

    setSubmitting(true);
    setErrorMessage("");

    try {
      const payload = {
        full_name: fullName.trim(),
        phone: phone.trim(),
        gender,
        country: country.trim(),
        state: state.trim(),
        city: city.trim(),
        avatar_url: avatarUrl.trim(),
        university_institution: universityInstitution.trim(),
        department: department.trim(),
        designation: designation.trim(),
        highest_qualification: highestQualification,
        domain_id: domainId,
        specialization_id: specializationId,
        research_field: researchField || currentDomain?.name || "Engineering",
        specialization: specialization || currentSpec?.name || "",
        current_research_topic: currentResearchTopic.trim(),
        biography: biography.trim(),
        lab_name: labName.trim(),
        lab_website_url: labWebsiteUrl.trim(),
        research_interests: researchInterests,
        technical_skills: technicalSkills,
        google_scholar_url: googleScholarUrl.trim(),
        orcid_id: orcidId.trim(),
        linkedin_url: linkedinUrl.trim(),
        personal_website_url: personalWebsiteUrl.trim(),
        internship_availability: internshipAvailability,
        create_initial_internship: createInitialInternship,
        internship_title: createInitialInternship ? internshipTitle.trim() : undefined,
        internship_description: createInitialInternship ? internshipDescription.trim() : undefined,
        required_student_skills: createInitialInternship ? requiredStudentSkills : undefined,
        duration: createInitialInternship ? internshipDuration : undefined,
        available_positions: createInitialInternship ? internshipPositions : undefined,
        internship_mode: createInitialInternship ? internshipMode : undefined,
        stipend: createInitialInternship ? internshipStipend : undefined,
        application_deadline: createInitialInternship ? internshipDeadline : undefined,
      };

      const res = await fetch("/api/onboarding/faculty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to complete faculty profile onboarding.");
      } else {
        await refreshSession();
        window.location.href = data.redirectUrl || "/dashboard/faculty";
      }
    } catch {
      setErrorMessage("Network connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loadingInitial) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center bg-[#F7F8FA]">
        <Loader2 className="w-8 h-8 animate-spin text-[#F97316] mb-3" />
        <p className="text-sm font-semibold text-[#202124]">Loading Faculty Onboarding...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Onboarding Header Banner */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs p-6 sm:p-8 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-6 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-orange-100 text-[#F97316]">
                  Faculty Registration
                </span>
                <span className="text-xs text-[#666666]">Step {currentStep} of {FACULTY_STEPS.length}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#202124] tracking-tight">
                Professor & Faculty Profile Setup
              </h1>
              <p className="text-sm text-[#666666] mt-1">
                Establish your academic lab profile, publish student research opportunities, and build your research team.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingDraft}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#202124] hover:bg-[#F7F8FA] transition-colors disabled:opacity-50"
              >
                {savingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97316]" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-[#666666]" />
                )}
                <span>Save Draft</span>
              </button>
            </div>
          </div>

          {/* Stepper Progress Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {FACULTY_STEPS.map((step) => {
              const StepIcon = step.icon;
              const isDone = currentStep > step.number;
              const isCurrent = currentStep === step.number;
              return (
                <div
                  key={step.number}
                  className={`p-3 rounded-xl border transition-all flex items-center gap-3 ${
                    isCurrent
                      ? "border-[#F97316] bg-orange-50/40 ring-1 ring-[#F97316]"
                      : isDone
                      ? "border-green-200 bg-green-50/30"
                      : "border-[#E5E7EB] bg-[#F7F8FA] opacity-75"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                      isCurrent
                        ? "bg-[#F97316] text-white"
                        : isDone
                        ? "bg-green-600 text-white"
                        : "bg-white border border-[#E5E7EB] text-[#666666]"
                    }`}
                  >
                    {isDone ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                  </div>
                  <div className="overflow-hidden">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#666666] block">
                      Step {step.number}
                    </span>
                    <span
                      className={`text-xs font-bold truncate block ${
                        isCurrent ? "text-[#F97316]" : isDone ? "text-green-800" : "text-[#202124]"
                      }`}
                    >
                      {step.shortLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Feedback Notifications */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2 mb-6">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="p-4 rounded-xl bg-green-50 border border-green-200 text-xs text-green-800 font-semibold flex items-center gap-2 mb-6">
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Step Container */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs p-6 sm:p-8">
          {/* STEP 1: INSTITUTIONAL & POSITION */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#202124] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#F97316]" />
                  <span>Institutional Affiliation & Academic Designation</span>
                </h2>
                <p className="text-xs text-[#666666] mt-1">
                  Introduce your faculty profile and university appointment.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Full Legal / Academic Name <span className="text-[#F97316]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Prof. Rajesh Sharma"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Academic Designation <span className="text-[#F97316]">*</span>
                  </label>
                  <select
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] bg-white focus:outline-none focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]"
                  >
                    {FACULTY_DESIGNATIONS.map((des) => (
                      <option key={des} value={des}>
                        {des}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    University / Institution <span className="text-[#F97316]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={universityInstitution}
                    onChange={(e) => setUniversityInstitution(e.target.value)}
                    placeholder="Indian Institute of Technology Delhi (IITD)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Department / Faculty <span className="text-[#F97316]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Department of Computer Science & Engineering"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Highest Qualification
                  </label>
                  <select
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] bg-white focus:outline-none focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]"
                  >
                    {QUALIFICATIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Institutional / Mobile Phone <span className="text-[#F97316]">*</span>
                  </label>
                  <InternationalPhoneInput
                    value={phone}
                    countryPreference={country}
                    onChange={(val) => setPhone(val)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    State / Province
                  </label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Delhi"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="New Delhi"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                  Profile Photo URL (Optional)
                </label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                />
              </div>
            </div>
          )}

          {/* STEP 2: RESEARCH DOMAIN & LAB */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#202124] flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-[#F97316]" />
                  <span>Academic Domain, Specialization & Research Laboratory</span>
                </h2>
                <p className="text-xs text-[#666666] mt-1">
                  Choose your primary domain and specialization, and describe your research laboratory.
                </p>
              </div>

              {/* Cascading Selector for Domain and Specialization */}
              <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E5E7EB] space-y-4">
                <CascadingAcademicSelector
                  domains={domains}
                  specializations={specializations}
                  domainId={domainId}
                  specializationId={specializationId}
                  onChange={(res) => {
                    setDomainId(res.domainId);
                    setSpecializationId(res.specializationId);
                    setResearchField(res.domainName);
                    setSpecialization(res.specializationName);
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Research Laboratory / Group Name
                  </label>
                  <input
                    type="text"
                    value={labName}
                    onChange={(e) => setLabName(e.target.value)}
                    placeholder="Intelligent Systems & Robotics Lab"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Lab Website / Institutional URL
                  </label>
                  <input
                    type="url"
                    value={labWebsiteUrl}
                    onChange={(e) => setLabWebsiteUrl(e.target.value)}
                    placeholder="https://lab.institution.edu"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                  Current Research Focus / Lab Thrust Area <span className="text-[#F97316]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={currentResearchTopic}
                  onChange={(e) => setCurrentResearchTopic(e.target.value)}
                  placeholder="e.g. Autonomous Robotic Navigation in Unstructured Environments"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                  Academic Biography & Lab Mission <span className="text-[#F97316]">*</span>
                </label>
                <textarea
                  required
                  rows={5}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  placeholder="Describe your academic trajectory, recent funded projects, publications, and the research mission of your lab. Students will read this when exploring your research internships."
                  className="w-full p-3.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124] focus:outline-none focus:border-[#F97316]"
                />
                <span className="text-[11px] text-[#666666] block mt-1">
                  Minimum 20 characters ({biography.length} entered)
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: INTERESTS & LINKS */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#202124] flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-[#F97316]" />
                  <span>Research Interests, Skills & Profile Links</span>
                </h2>
                <p className="text-xs text-[#666666] mt-1">
                  Define research keywords that help interested students find your lab.
                </p>
              </div>

              <div>
                <TagInput
                  label="Primary Research Keywords & Interests"
                  values={researchInterests}
                  onChange={setResearchInterests}
                  placeholder="Type keyword and press Enter (e.g. Deep Learning, SLAM, Quantum Computing)"
                  suggestions={suggestedInterests}
                  required
                />
              </div>

              <div>
                <TagInput
                  label="Key Technologies & Tools Used in Lab"
                  values={technicalSkills}
                  onChange={setTechnicalSkills}
                  placeholder="e.g. Python, PyTorch, ROS, MATLAB, C++, Next.js"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Google Scholar Profile URL
                  </label>
                  <input
                    type="url"
                    value={googleScholarUrl}
                    onChange={(e) => setGoogleScholarUrl(e.target.value)}
                    placeholder="https://scholar.google.com/citations?user=..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    ORCID ID
                  </label>
                  <input
                    type="text"
                    value={orcidId}
                    onChange={(e) => setOrcidId(e.target.value)}
                    placeholder="0000-0002-1825-0097"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    LinkedIn Profile URL
                  </label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/professor"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#202124] mb-1.5">
                    Personal Website / Institutional Homepage
                  </label>
                  <input
                    type="url"
                    value={personalWebsiteUrl}
                    onChange={(e) => setPersonalWebsiteUrl(e.target.value)}
                    placeholder="https://faculty.institution.edu/~name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#202124]"
                  />
                </div>
              </div>

              {/* Student Internship Availability Toggle */}
              <div className="p-4 rounded-xl bg-orange-50/50 border border-orange-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[#202124] block">
                    Accepting Student Research Interns & Assistants
                  </span>
                  <span className="text-[11px] text-[#666666] block mt-0.5">
                    When active, your profile shows an &quot;Open for Interns&quot; badge in directory listings.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={internshipAvailability}
                  onChange={(e) => setInternshipAvailability(e.target.checked)}
                  className="w-5 h-5 rounded border-[#E5E7EB] text-[#F97316] focus:ring-[#F97316] accent-[#F97316]"
                />
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & (OPTIONAL) INITIAL INTERNSHIP */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#202124] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#F97316]" />
                  <span>Review Profile & (Optional) Post Initial Internship</span>
                </h2>
                <p className="text-xs text-[#666666] mt-1">
                  Review your information. You can optionally publish your first student research opening right away!
                </p>
              </div>

              {/* Summary Card */}
              <div className="p-5 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] space-y-3">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#202124]">{fullName}</h3>
                    <p className="text-xs text-[#666666]">
                      {designation} • {department}, {universityInstitution}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs font-bold text-[#F97316] hover:underline flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#202124]">
                  <div>
                    <span className="text-[#666666] block text-[10px] uppercase font-bold">Research Field</span>
                    <span>{researchField || currentDomain?.name} &gt; {specialization || currentSpec?.name}</span>
                  </div>
                  <div>
                    <span className="text-[#666666] block text-[10px] uppercase font-bold">Lab Name</span>
                    <span>{labName || "Not specified"}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[#666666] block text-[10px] uppercase font-bold">Research Keywords</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {researchInterests.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[10px] font-semibold text-[#202124]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Optional Initial Internship Accordion/Card */}
              <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      id="createInitial"
                      checked={createInitialInternship}
                      onChange={(e) => setCreateInitialInternship(e.target.checked)}
                      className="w-4 h-4 rounded border-[#E5E7EB] text-[#F97316] focus:ring-[#F97316] accent-[#F97316]"
                    />
                    <label htmlFor="createInitial" className="text-xs font-bold text-[#202124] cursor-pointer">
                      Post an Open Research Internship Right Now (Recommended)
                    </label>
                  </div>
                  <span className="text-[11px] font-bold text-[#F97316]">
                    {createInitialInternship ? "Active" : "Optional"}
                  </span>
                </div>

                {createInitialInternship && (
                  <div className="pt-3 border-t border-[#E5E7EB] space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202124] mb-1">
                        Internship Title <span className="text-[#F97316]">*</span>
                      </label>
                      <input
                        type="text"
                        value={internshipTitle}
                        onChange={(e) => setInternshipTitle(e.target.value)}
                        placeholder="e.g. Student Research Assistant in Autonomous Navigation"
                        className="w-full px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#202124] mb-1">
                        Project & Internship Description <span className="text-[#F97316]">*</span>
                      </label>
                      <textarea
                        rows={3}
                        value={internshipDescription}
                        onChange={(e) => setInternshipDescription(e.target.value)}
                        placeholder="Detail student responsibilities, learning outcomes, and mentorship support."
                        className="w-full p-3 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                      />
                    </div>

                    <div>
                      <TagInput
                        label="Required Student Skills"
                        values={requiredStudentSkills}
                        onChange={setRequiredStudentSkills}
                        placeholder="e.g. Python, Linear Algebra, Machine Learning"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#202124] mb-1">Mode</label>
                        <select
                          value={internshipMode}
                          onChange={(e) => setInternshipMode(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124] bg-white"
                        >
                          <option value="Hybrid">Hybrid</option>
                          <option value="Remote">Remote</option>
                          <option value="On-site">On-site</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#202124] mb-1">Duration</label>
                        <input
                          type="text"
                          value={internshipDuration}
                          onChange={(e) => setInternshipDuration(e.target.value)}
                          placeholder="8 Weeks / 3 Months"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#202124] mb-1">
                          Positions
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={internshipPositions}
                          onChange={(e) => setInternshipPositions(Number(e.target.value) || 1)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#202124]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-8 border-t border-[#E5E7EB] mt-8">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrev}
                className="px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-bold text-[#202124] hover:bg-[#F7F8FA] transition-colors inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous Step</span>
              </button>
            ) : (
              <div />
            )}

            {currentStep < FACULTY_STEPS.length ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-2.5 rounded-lg bg-[#202124] text-white text-xs font-bold hover:bg-[#111214] transition-colors inline-flex items-center gap-2 shadow-xs"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#F97316]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={submitting}
                className="px-6 py-2.5 rounded-lg bg-[#F97316] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors inline-flex items-center gap-2 disabled:opacity-60 shadow-xs"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Activating Faculty Account...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Complete Onboarding & Open Dashboard</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
