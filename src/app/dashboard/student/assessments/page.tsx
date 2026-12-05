"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  X,
} from "lucide-react";

type StudentAssessmentTab = "available" | "upcoming" | "ongoing" | "completed";

export default function StudentAssessmentsPage() {
  const [activeTab, setActiveTab] = useState<StudentAssessmentTab>("available");
  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [counts, setCounts] = useState({
    available: 0,
    upcoming: 0,
    ongoing: 0,
    completed: 0,
  });
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Result modal
  const [resultModalLoading, setResultModalLoading] = useState(false);
  const [resultDetail, setResultDetail] = useState<any>(null);
  const [addingPassport, setAddingPassport] = useState(false);

  // Report modal
  const [reportTarget, setReportTarget] = useState<{ id: string; title: string } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/assessments?mode=student");
      const data = await res.json();
      if (res.ok && data.success) {
        setAssessments(data.assessments || []);
        setCounts(
          data.counts || { available: 0, upcoming: 0, ongoing: 0, completed: 0 }
        );
      } else {
        setBanner({ type: "error", text: data.error || "Failed to load assessments." });
      }
    } catch {
      setBanner({ type: "error", text: "Network error loading assessments." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const openResultDetail = async (id: string) => {
    setResultModalLoading(true);
    setResultDetail({ loading: true });
    try {
      const res = await fetch(`/api/assessments/${id}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setResultDetail(data);
      } else {
        setResultDetail(null);
        setBanner({ type: "error", text: data.error || "Unable to load result details." });
      }
    } catch {
      setResultDetail(null);
    } finally {
      setResultModalLoading(false);
    }
  };

  const handleAddToPassport = async (assessmentId: string, resultId?: string) => {
    setAddingPassport(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/assessments/${assessmentId}/passport`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result_id: resultId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({
          type: "success",
          text: `Verified achievement added to your Research Passport (/passport/${data.passport_slug})!`,
        });
        await openResultDetail(assessmentId);
        await loadAssessments();
      } else {
        setBanner({ type: "error", text: data.error || "Could not add to Research Passport." });
      }
    } finally {
      setAddingPassport(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/assessments/${reportTarget.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({ type: "success", text: "Report submitted to STARSKY administrators." });
        setReportTarget(null);
        setReportReason("");
        setReportDetails("");
      } else {
        setBanner({ type: "error", text: data.error || "Failed to submit report." });
      }
    } finally {
      setSubmittingReport(false);
    }
  };

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (a.student_category !== activeTab) return false;
      if (search.trim()) {
        const hay = `${a.title} ${a.creator_name} ${a.category} ${a.domain_name || ""}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [assessments, activeTab, search]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/student"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Student Dashboard
            </Link>
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                <Sparkles className="w-3 h-3" /> STARSKY Assessment Center
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                My Examinations &amp; Assessments
              </h1>
            </div>
          </div>

          <button
            onClick={loadAssessments}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {/* 4 Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-slate-100">
          {(
            [
              { id: "available", label: "Available Tests", count: counts.available },
              { id: "ongoing", label: "Ongoing Tests", count: counts.ongoing },
              { id: "upcoming", label: "Upcoming Tests", count: counts.upcoming },
              { id: "completed", label: "Completed Tests", count: counts.completed },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  activeTab === t.id
                    ? "bg-blue-100 text-blue-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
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
            <button onClick={() => setBanner(null)}>
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your assigned assessments by title, professor, institution, or domain..."
            className="w-full text-sm outline-none"
          />
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading your assigned assessments...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">
              No {activeTab} assessments right now
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Assessments assigned to you by Professors, verified PhD Scholars, or Institutions will automatically appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filtered.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{a.title}</h2>
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-semibold">
                      {a.assessment_type}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium">
                      {a.difficulty}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-medium capitalize">
                      <Shield className="w-3 h-3" /> {a.security_mode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Conducted by <strong>{a.creator_name}</strong>
                    {a.creator_affiliation ? ` • ${a.creator_affiliation}` : ""}
                    {a.domain_name ? ` • ${a.domain_name}` : ""}
                  </p>
                  {a.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{a.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {a.duration_minutes} mins
                    </span>
                    <span>{a.question_count} Questions</span>
                    <span>{a.total_marks} Total Marks</span>
                    <span>
                      Attempts: {a.attempts_used}/{a.max_attempts}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(a.start_at).toLocaleDateString()} –{" "}
                      {new Date(a.end_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {a.student_category === "available" && (
                    <Link
                      href={`/assessments/${a.id}/take`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5" /> Start Assessment
                    </Link>
                  )}
                  {a.student_category === "ongoing" && (
                    <Link
                      href={`/assessments/${a.id}/take`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5" /> Resume Exam
                    </Link>
                  )}
                  {a.student_category === "upcoming" && (
                    <span className="px-3 py-2 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold">
                      Opens {new Date(a.start_at).toLocaleString()}
                    </span>
                  )}
                  {a.student_category === "completed" && (
                    <button
                      onClick={() => openResultDetail(a.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <Award className="w-3.5 h-3.5" /> View Result &amp; Feedback
                    </button>
                  )}
                  <button
                    onClick={() => setReportTarget({ id: a.id, title: a.title })}
                    title="Report an issue with this assessment"
                    className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Result & Feedback Modal */}
      {resultDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {resultDetail.assessment?.title || "Assessment Result"}
                </h3>
                <p className="text-xs text-slate-500">
                  {resultDetail.assessment?.creator_name}
                </p>
              </div>
              <button onClick={() => setResultDetail(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-5">
              {resultModalLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
                  Loading result details...
                </div>
              ) : (resultDetail.attempts || []).length === 0 ? (
                <p className="text-sm text-slate-600 text-center py-8">
                  You did not submit an attempt before the assessment window closed.
                </p>
              ) : (
                (resultDetail.attempts || []).map((att: any) => {
                  const res = att.result;
                  const released = Boolean(res?.is_released);
                  return (
                    <div key={att.id} className="space-y-4 border border-slate-200 rounded-xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          Attempt #{att.attempt_number} • Submitted{" "}
                          {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : "—"}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                          {att.status.replace(/_/g, " ")}
                        </span>
                      </div>

                      {!released ? (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                          <strong>Results Pending Release:</strong>{" "}
                          {res?.pending_manual_count > 0
                            ? `${res.pending_manual_count} subjective response(s) are currently being evaluated by the examiner.`
                            : "Your submission is recorded safely. Scores and feedback will appear once released by the examiner."}
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                            <div>
                              <div className="text-[11px] text-slate-500">Score</div>
                              <div className="text-xl font-extrabold text-slate-900">
                                {res.obtained_marks} / {res.total_marks}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500">Percentage</div>
                              <div className="text-xl font-extrabold text-blue-600">
                                {res.percentage}%
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500">Status</div>
                              <div
                                className={`text-sm font-bold mt-1 ${
                                  res.passed ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {res.passed ? "Qualified / Passed" : "Below Passing Cutoff"}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500">Accuracy</div>
                              <div className="text-xs font-semibold text-slate-700 mt-1">
                                {res.correct_count} Correct • {res.incorrect_count} Incorrect •{" "}
                                {res.unattempted_count} Skipped
                              </div>
                            </div>
                          </div>

                          {res.overall_feedback && (
                            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3.5 text-xs text-blue-950">
                              <strong>Evaluator Feedback:</strong> {res.overall_feedback}
                            </div>
                          )}

                          {/* Research Passport Credential Button */}
                          {resultDetail.assessment?.allow_passport_badge &&
                            res.pending_manual_count === 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 p-3.5 rounded-xl">
                                <div className="text-xs text-indigo-950">
                                  <strong>STARSKY Research Passport Credential:</strong> Showcase this verified academic assessment on your Research Passport.
                                </div>
                                {res.added_to_passport ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Added to Passport
                                  </span>
                                ) : (
                                  <button
                                    disabled={addingPassport}
                                    onClick={() =>
                                      handleAddToPassport(resultDetail.assessment.id, res.id)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                                  >
                                    {addingPassport ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Award className="w-3.5 h-3.5" />
                                    )}
                                    Add to Research Passport
                                  </button>
                                )}
                              </div>
                            )}

                          {/* Released Question Review */}
                          {Array.isArray(att.question_review) && att.question_review.length > 0 && (
                            <div className="space-y-3 pt-2">
                              <h4 className="text-xs font-bold uppercase text-slate-500">
                                Question-by-Question Review
                              </h4>
                              {att.question_review.map((qr: any, idx: number) => (
                                <div
                                  key={qr.question_id}
                                  className="p-3.5 rounded-lg border border-slate-200 text-xs space-y-1.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-900">Q{idx + 1}: {qr.prompt}</span>
                                    <span className="font-bold text-blue-700 shrink-0 ml-2">
                                      {qr.awarded_marks} / {qr.marks}
                                    </span>
                                  </div>
                                  {qr.explanation && (
                                    <p className="text-slate-600">
                                      <strong>Explanation:</strong> {qr.explanation}
                                    </p>
                                  )}
                                  {qr.evaluator_feedback && (
                                    <p className="text-indigo-700">
                                      <strong>Evaluator Comment:</strong> {qr.evaluator_feedback}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Report Assessment</h3>
              <button type="button" onClick={() => setReportTarget(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Reporting: <strong>{reportTarget.title}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason *</label>
              <input
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="e.g., Incorrect question, inappropriate content, technical issue"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Details</label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold"
              >
                {submittingReport ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
