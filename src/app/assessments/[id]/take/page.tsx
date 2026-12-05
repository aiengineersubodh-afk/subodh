"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  Loader2,
  Maximize2,
  Send,
  Shield,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";

interface LocalAnswerState {
  question_id: string;
  selected_option_ids: string[];
  boolean_answer: boolean | null;
  numerical_response: string;
  text_response: string;
  code_response: string;
  code_language: string;
  file_url: string;
  video_url: string;
  marked_for_review: boolean;
  time_spent_seconds: number;
  client_updated_at: string;
  dirty?: boolean;
}

function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function hasAnswerValue(qType: string, a?: LocalAnswerState): boolean {
  if (!a) return false;
  if (qType === "mcq_single" || qType === "mcq_multi") return a.selected_option_ids.length > 0;
  if (qType === "true_false") return typeof a.boolean_answer === "boolean";
  if (qType === "numerical") return a.numerical_response.trim() !== "";
  if (qType === "code_editor") return a.code_response.trim() !== "";
  if (qType === "file_upload") return a.file_url.trim() !== "";
  if (qType === "video_response") return a.video_url.trim() !== "";
  return a.text_response.trim() !== "";
}

export default function ExamTakePage() {
  const params = useParams();
  const router = useRouter();
  const assessmentId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<any>(null);
  const [attempt, setAttempt] = useState<any>(null);
  const [sections, setSections] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LocalAnswerState>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [online, setOnline] = useState<boolean>(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "queued" | "error">("saved");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedPayload, setSubmittedPayload] = useState<any>(null);
  const [tabWarnings, setTabWarnings] = useState(0);
  const [paletteOpenMobile, setPaletteOpenMobile] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingQueueRef = useRef<Record<string, LocalAnswerState>>({});
  const autoSubmitTriggeredRef = useRef(false);

  const storageKey = attempt?.id ? `starsky_exam_queue_${attempt.id}` : null;

  // Flush queued / dirty answers to server
  const flushAnswers = useCallback(
    async (
      explicitAnswers?: LocalAnswerState[],
      telemetry?: { tab_switch_delta?: number; fullscreen_exit_delta?: number; offline_sync?: boolean }
    ) => {
      if (!attempt?.id || submittedPayload) return;
      const list = explicitAnswers || Object.values(pendingQueueRef.current);
      if (list.length === 0 && !telemetry) return;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setOnline(false);
        setSaveState("queued");
        if (storageKey) {
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(pendingQueueRef.current));
          } catch {}
        }
        return;
      }

      setSaveState("saving");
      try {
        const res = await fetch(`/api/assessments/${assessmentId}/answers`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attempt_id: attempt.id,
            answers: list.map((a) => ({
              question_id: a.question_id,
              selected_option_ids: a.selected_option_ids,
              boolean_answer: a.boolean_answer,
              numerical_response:
                a.numerical_response.trim() === "" ? null : Number(a.numerical_response),
              text_response: a.text_response,
              code_response: a.code_response,
              code_language: a.code_language,
              file_url: a.file_url,
              video_url: a.video_url,
              marked_for_review: a.marked_for_review,
              time_spent_seconds: a.time_spent_seconds,
              client_updated_at: a.client_updated_at,
            })),
            ...telemetry,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          for (const a of list) {
            delete pendingQueueRef.current[a.question_id];
          }
          if (storageKey) {
            try {
              if (Object.keys(pendingQueueRef.current).length === 0) {
                sessionStorage.removeItem(storageKey);
              } else {
                sessionStorage.setItem(storageKey, JSON.stringify(pendingQueueRef.current));
              }
            } catch {}
          }
          if (typeof data.remaining_seconds === "number") {
            setRemainingSeconds(data.remaining_seconds);
          }
          setSaveState(Object.keys(pendingQueueRef.current).length > 0 ? "queued" : "saved");
        } else if (data.code === "ATTEMPT_EXPIRED") {
          handleSubmitExam(true);
        } else {
          setSaveState("error");
        }
      } catch {
        setOnline(false);
        setSaveState("queued");
        if (storageKey) {
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(pendingQueueRef.current));
          } catch {}
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assessmentId, attempt?.id, storageKey, submittedPayload]
  );

  // Start or resume attempt on mount
  useEffect(() => {
    let active = true;
    async function initExam() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/assessments/${assessmentId}/start`, {
          method: "POST",
        });
        const data = await res.json();
        if (!active) return;

        if (!res.ok || !data.success) {
          setError(data.error || "Unable to start this assessment.");
          setLoading(false);
          return;
        }

        setAssessment(data.assessment);
        setAttempt(data.attempt);
        setSections(data.sections || []);
        setQuestions(data.questions || []);
        setRemainingSeconds(data.remaining_seconds ?? 0);

        // Reconstruct saved answers from server
        const map: Record<string, LocalAnswerState> = {};
        for (const q of data.questions || []) {
          map[q.id] = {
            question_id: q.id,
            selected_option_ids: [],
            boolean_answer: null,
            numerical_response: "",
            text_response: "",
            code_response: q.starter_code || "",
            code_language: q.code_language || "python",
            file_url: "",
            video_url: "",
            marked_for_review: false,
            time_spent_seconds: 0,
            client_updated_at: new Date(0).toISOString(),
          };
        }

        for (const sa of data.saved_answers || []) {
          map[sa.question_id] = {
            question_id: sa.question_id,
            selected_option_ids: sa.selected_option_ids || [],
            boolean_answer: typeof sa.boolean_answer === "boolean" ? sa.boolean_answer : null,
            numerical_response:
              sa.numerical_response !== null && sa.numerical_response !== undefined
                ? String(sa.numerical_response)
                : "",
            text_response: sa.text_response || "",
            code_response: sa.code_response || map[sa.question_id]?.code_response || "",
            code_language: sa.code_language || map[sa.question_id]?.code_language || "python",
            file_url: sa.file_url || "",
            video_url: sa.video_url || "",
            marked_for_review: Boolean(sa.marked_for_review),
            time_spent_seconds: sa.time_spent_seconds || 0,
            client_updated_at: sa.updated_at || new Date().toISOString(),
          };
        }

        // Merge any locally queued offline answers from sessionStorage if newer
        const key = `starsky_exam_queue_${data.attempt.id}`;
        try {
          const cached = sessionStorage.getItem(key);
          if (cached) {
            const parsed = JSON.parse(cached) as Record<string, LocalAnswerState>;
            for (const [qId, queuedAns] of Object.entries(parsed)) {
              if (
                map[qId] &&
                new Date(queuedAns.client_updated_at).getTime() >
                  new Date(map[qId].client_updated_at).getTime()
              ) {
                map[qId] = queuedAns;
                pendingQueueRef.current[qId] = queuedAns;
              }
            }
          }
        } catch {}

        setAnswers(map);
      } catch {
        if (active) setError("Network error while initializing examination session.");
      } finally {
        if (active) setLoading(false);
      }
    }
    initExam();
    return () => {
      active = false;
    };
  }, [assessmentId]);

  // Network online/offline listeners + auto-reconnect flush
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      if (Object.keys(pendingQueueRef.current).length > 0) {
        flushAnswers(undefined, { offline_sync: true });
      }
    };
    const onOffline = () => {
      setOnline(false);
      setSaveState("queued");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [flushAnswers]);

  // Verified / Proctored mode visibility & fullscreen monitoring
  useEffect(() => {
    if (!assessment || !attempt?.id || submittedPayload) return;
    if (assessment.security_mode === "standard") return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        setTabWarnings((c) => c + 1);
        flushAnswers([], { tab_switch_delta: 1 });
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && assessment.security_mode === "proctored") {
        flushAnswers([], { fullscreen_exit_delta: 1 });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [assessment, attempt?.id, submittedPayload, flushAnswers]);

  // Server-authoritative countdown ticker
  useEffect(() => {
    if (!attempt?.id || submittedPayload || loading) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!autoSubmitTriggeredRef.current) {
            autoSubmitTriggeredRef.current = true;
            handleSubmitExam(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.id, submittedPayload, loading]);

  const updateCurrentAnswer = (
    questionId: string,
    updater: (prev: LocalAnswerState) => LocalAnswerState
  ) => {
    setAnswers((prev) => {
      const current = prev[questionId];
      if (!current) return prev;
      const next: LocalAnswerState = {
        ...updater(current),
        client_updated_at: new Date().toISOString(),
        dirty: true,
      };
      pendingQueueRef.current[questionId] = next;
      if (storageKey) {
        try {
          sessionStorage.setItem(storageKey, JSON.stringify(pendingQueueRef.current));
        } catch {}
      }
      setSaveState(online ? "saving" : "queued");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        flushAnswers();
      }, 600);
      return { ...prev, [questionId]: next };
    });
  };

  const handleSubmitExam = async (autoSubmit = false) => {
    if (submitting || submittedPayload || !attempt?.id) return;
    setSubmitting(true);
    setConfirmOpen(false);
    try {
      const allPending = Object.values(pendingQueueRef.current);
      const res = await fetch(`/api/assessments/${assessmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attempt_id: attempt.id,
          auto_submit: autoSubmit,
          answers: allPending.map((a) => ({
            question_id: a.question_id,
            selected_option_ids: a.selected_option_ids,
            boolean_answer: a.boolean_answer,
            numerical_response:
              a.numerical_response.trim() === "" ? null : Number(a.numerical_response),
            text_response: a.text_response,
            code_response: a.code_response,
            file_url: a.file_url,
            video_url: a.video_url,
            marked_for_review: a.marked_for_review,
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        pendingQueueRef.current = {};
        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
          } catch {}
        }
        setSubmittedPayload(data);
      } else if (data.code === "ALREADY_SUBMITTED") {
        setSubmittedPayload({ alreadySubmitted: true });
      } else {
        setError(data.error || "Failed to submit exam. Please retry.");
      }
    } catch {
      setError("Network error during submission. Your answers remain queued locally — please retry when online.");
    } finally {
      setSubmitting(false);
    }
  };

  const currentQuestion = questions[currentIdx];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;

  const summaryCounts = useMemo(() => {
    let answered = 0;
    let marked = 0;
    for (const q of questions) {
      const a = answers[q.id];
      if (hasAnswerValue(q.question_type, a)) answered += 1;
      if (a?.marked_for_review) marked += 1;
    }
    return { answered, marked, unanswered: Math.max(0, questions.length - answered) };
  }, [questions, answers]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-9 h-9 animate-spin text-blue-400" />
          <p className="text-sm font-medium text-slate-300">
            Initializing secure STARSKY Examination Session...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-7 text-center space-y-4 shadow-sm">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Unable to Open Assessment</h1>
          <p className="text-sm text-slate-600">{error}</p>
          <Link
            href="/dashboard/student/assessments"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold"
          >
            Return to My Assessments
          </Link>
        </div>
      </div>
    );
  }

  if (submittedPayload) {
    const res = submittedPayload.result;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-5 shadow-md">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Assessment Submitted</h1>
            <p className="text-sm text-slate-600 mt-1">{assessment?.title}</p>
          </div>
          {res?.is_released ? (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-semibold uppercase text-slate-500">Immediate Result</div>
              <div className="text-3xl font-extrabold text-blue-700">
                {res.obtained_marks} / {res.total_marks} ({res.percentage}%)
              </div>
              <div className={`text-sm font-bold ${res.passed ? "text-emerald-700" : "text-rose-700"}`}>
                {res.passed ? "Qualified / Passed" : "Below Passing Cutoff"}
              </div>
            </div>
          ) : (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-900">
              {res?.message ||
                "Your responses have been safely recorded on the STARSKY server. You will be notified as soon as results are released."}
            </div>
          )}
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => router.push("/dashboard/student/assessments")}
              className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Go to My Assessments
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLowTime = remainingSeconds <= 300;
  const isCriticalTime = remainingSeconds <= 60;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* TOP DISTRACTION-FREE EXAM BAR */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-extrabold text-sm shrink-0">
            S
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold truncate">{assessment?.title}</h1>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span>{assessment?.creator_name}</span>
              <span>•</span>
              <span className="capitalize">{assessment?.security_mode} mode</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Save & Network Status */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              !online
                ? "bg-rose-500/20 text-rose-200 border border-rose-400/30"
                : saveState === "saving"
                ? "bg-blue-500/20 text-blue-200"
                : saveState === "queued"
                ? "bg-amber-500/20 text-amber-200"
                : "bg-emerald-500/20 text-emerald-200"
            }`}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>
              {!online
                ? "Offline (Queued)"
                : saveState === "saving"
                ? "Saving..."
                : saveState === "queued"
                ? "Sync Pending"
                : "Saved"}
            </span>
          </div>

          {/* Fullscreen toggle for proctored mode */}
          {assessment?.security_mode === "proctored" && (
            <button
              type="button"
              onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
            </button>
          )}

          {/* Server-Authoritative Countdown */}
          <div
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-mono text-sm font-bold ${
              isCriticalTime
                ? "bg-rose-600 text-white animate-pulse"
                : isLowTime
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-white border border-slate-700"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatCountdown(remainingSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            Submit Test
          </button>
        </div>
      </header>

      {/* Offline / Integrity Banners */}
      {!online && (
        <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-xs text-amber-950 flex items-center justify-center gap-2">
          <CloudOff className="w-4 h-4 shrink-0" />
          <span>
            Connection interrupted. Your answers are safely queued locally and will automatically sync with the server upon reconnection.
          </span>
        </div>
      )}
      {tabWarnings > 0 && assessment?.security_mode !== "standard" && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 flex items-center justify-center gap-2">
          <Shield className="w-4 h-4 shrink-0" />
          <span>
            Integrity Notice: {tabWarnings} tab switch event(s) logged for this {assessment.security_mode} session.
          </span>
        </div>
      )}

      {/* MAIN EXAM WORKSPACE */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT PANEL: QUESTION PALETTE */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase text-slate-500">Question Palette</h2>
              <button
                type="button"
                onClick={() => setPaletteOpenMobile((v) => !v)}
                className="lg:hidden text-xs font-semibold text-blue-600"
              >
                {paletteOpenMobile ? "Hide" : "Show"} ({summaryCounts.answered}/{questions.length})
              </button>
            </div>

            <div className={`${paletteOpenMobile ? "block" : "hidden"} lg:block space-y-4`}>
              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const isAns = hasAnswerValue(q.question_type, ans);
                  const isMarked = Boolean(ans?.marked_for_review);
                  const isCurr = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      disabled={!assessment?.allow_navigation && idx !== currentIdx}
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-9 rounded-lg text-xs font-bold transition-all ${
                        isCurr ? "ring-2 ring-blue-600 ring-offset-1" : ""
                      } ${
                        isMarked
                          ? "bg-amber-400 text-slate-950"
                          : isAns
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
                  Answered ({summaryCounts.answered})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400 inline-block" />
                  Review ({summaryCounts.marked})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-200 inline-block" />
                  Unanswered ({summaryCounts.unanswered})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded border-2 border-blue-600 inline-block" />
                  Current
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN QUESTION PANEL */}
        <main className="lg:col-span-9 flex flex-col justify-between bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {currentQuestion && currentAnswer ? (
            <>
              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">
                      Question {currentIdx + 1} of {questions.length}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {sections.find((s) => s.id === currentQuestion.section_id)?.title || "Section"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 font-semibold">
                      +{currentQuestion.marks} Marks
                    </span>
                    {assessment?.negative_marking_enabled && currentQuestion.negative_marks > 0 && (
                      <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 font-semibold">
                        -{currentQuestion.negative_marks} Negative
                      </span>
                    )}
                  </div>
                </div>

                {currentQuestion.context_passage && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {currentQuestion.context_passage}
                  </div>
                )}

                <div className="text-base font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {currentQuestion.prompt}
                </div>

                {currentQuestion.image_url && (
                  <img
                    src={currentQuestion.image_url}
                    alt="Question diagram"
                    className="max-h-72 rounded-xl border border-slate-200 object-contain"
                  />
                )}

                {/* INPUT RENDERER FOR ALL 13 QUESTION TYPES */}
                {(currentQuestion.question_type === "mcq_single" ||
                  currentQuestion.question_type === "mcq_multi") && (
                  <div className="space-y-2.5 pt-1">
                    {currentQuestion.options.map((opt: any) => {
                      const selected = currentAnswer.selected_option_ids.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateCurrentAnswer(currentQuestion.id, (prev) => ({
                              ...prev,
                              selected_option_ids:
                                currentQuestion.question_type === "mcq_single"
                                  ? [opt.id]
                                  : selected
                                  ? prev.selected_option_ids.filter((id) => id !== opt.id)
                                  : [...prev.selected_option_ids, opt.id],
                            }))
                          }
                          className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition-colors ${
                            selected
                              ? "border-blue-600 bg-blue-50 text-blue-950 font-medium"
                              : "border-slate-200 hover:bg-slate-50 text-slate-800"
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              selected
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {opt.label}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQuestion.question_type === "true_false" && (
                  <div className="grid grid-cols-2 gap-3 max-w-sm">
                    {[true, false].map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() =>
                          updateCurrentAnswer(currentQuestion.id, (prev) => ({
                            ...prev,
                            boolean_answer: val,
                          }))
                        }
                        className={`p-4 rounded-xl border text-sm font-bold ${
                          currentAnswer.boolean_answer === val
                            ? "border-blue-600 bg-blue-50 text-blue-800"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {val ? "True" : "False"}
                      </button>
                    ))}
                  </div>
                )}

                {currentQuestion.question_type === "numerical" && (
                  <div className="max-w-xs">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Enter Numerical Value
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={currentAnswer.numerical_response}
                      onChange={(e) =>
                        updateCurrentAnswer(currentQuestion.id, (prev) => ({
                          ...prev,
                          numerical_response: e.target.value,
                        }))
                      }
                      placeholder="e.g., 42.5"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono"
                    />
                  </div>
                )}

                {currentQuestion.question_type === "code_editor" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Language: <strong>{currentQuestion.code_language || "python"}</strong></span>
                      <span>Code is stored safely for evaluator review (sandboxed execution not run on web server).</span>
                    </div>
                    <textarea
                      rows={12}
                      value={currentAnswer.code_response}
                      onChange={(e) =>
                        updateCurrentAnswer(currentQuestion.id, (prev) => ({
                          ...prev,
                          code_response: e.target.value,
                        }))
                      }
                      placeholder="// Write your algorithmic solution here..."
                      className="w-full p-4 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed border border-slate-800"
                    />
                  </div>
                )}

                {currentQuestion.question_type === "file_upload" && (
                  <div className="space-y-2 max-w-lg">
                    <label className="block text-xs font-semibold text-slate-600">
                      Submission Document URL or Upload Link
                    </label>
                    <input
                      value={currentAnswer.file_url}
                      onChange={(e) =>
                        updateCurrentAnswer(currentQuestion.id, (prev) => ({
                          ...prev,
                          file_url: e.target.value,
                        }))
                      }
                      placeholder="Paste uploaded document URL (/uploads/... or https://...)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {currentQuestion.question_type === "video_response" && (
                  <div className="space-y-2 max-w-lg">
                    <label className="block text-xs font-semibold text-slate-600">
                      Video / Presentation Response URL
                    </label>
                    <input
                      value={currentAnswer.video_url}
                      onChange={(e) =>
                        updateCurrentAnswer(currentQuestion.id, (prev) => ({
                          ...prev,
                          video_url: e.target.value,
                        }))
                      }
                      placeholder="Paste unlisted video/presentation link (https://...)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {[
                  "short_answer",
                  "long_descriptive",
                  "case_study",
                  "research_analysis",
                  "data_interpretation",
                  "essay",
                ].includes(currentQuestion.question_type) && (
                  <div className="space-y-1.5">
                    <textarea
                      rows={currentQuestion.question_type === "short_answer" ? 4 : 9}
                      value={currentAnswer.text_response}
                      onChange={(e) =>
                        updateCurrentAnswer(currentQuestion.id, (prev) => ({
                          ...prev,
                          text_response: e.target.value,
                        }))
                      }
                      placeholder="Type your response clearly..."
                      className="w-full p-4 rounded-xl border border-slate-300 text-sm leading-relaxed"
                    />
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>
                        Word count:{" "}
                        {currentAnswer.text_response.trim()
                          ? currentAnswer.text_response.trim().split(/\s+/).length
                          : 0}
                      </span>
                      {currentQuestion.word_limit && (
                        <span>Recommended limit: {currentQuestion.word_limit} words</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* BOTTOM ACTION BAR */}
              <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0 || !assessment?.allow_navigation}
                    onClick={() => {
                      flushAnswers();
                      setCurrentIdx((i) => Math.max(0, i - 1));
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentAnswer(currentQuestion.id, (prev) => ({
                        ...prev,
                        marked_for_review: !prev.marked_for_review,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                      currentAnswer.marked_for_review
                        ? "border-amber-500 bg-amber-100 text-amber-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {currentAnswer.marked_for_review ? "Marked for Review" : "Mark for Review"}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        flushAnswers();
                        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                      }}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      Save &amp; Next <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        flushAnswers();
                        setConfirmOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" /> Review &amp; Submit
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </main>
      </div>

      {/* Submit Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Confirm Final Submission</h3>
              <button onClick={() => setConfirmOpen(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Once submitted, your attempt will be locked and cannot be edited.
            </p>
            <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
              <div>
                <div className="text-lg font-bold text-emerald-700">{summaryCounts.answered}</div>
                <div className="text-slate-500">Answered</div>
              </div>
              <div>
                <div className="text-lg font-bold text-amber-600">{summaryCounts.marked}</div>
                <div className="text-slate-500">Marked</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-700">{summaryCounts.unanswered}</div>
                <div className="text-slate-500">Unanswered</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitExam(false)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
