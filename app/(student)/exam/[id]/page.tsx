"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Flag,
  Send,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { Modal } from "@/components/ui/Modal";
import { AccessGateModal } from "@/components/student/AccessGateModal";
import { apiFetch } from "@/lib/client-api";
import { cn, formatDuration } from "@/lib/utils";
import type { ExamQuestionsResponse, PublicQuestion } from "@/lib/types";

interface Progress {
  answers: Record<string, string>;
  marked: Record<string, boolean>;
  startedAt: number;
  tabSwitchCount: number;
}

type Phase = "loading" | "gate" | "ready";

export default function ExamPage() {
  const params = useParams<{ id: string }>();
  const examId = params.id;
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [exam, setExam] = useState<ExamQuestionsResponse["exam"] | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  // -1 means the countdown has not been initialised yet (prevents premature auto-submit).
  const [remaining, setRemaining] = useState(-1);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [restored, setRestored] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const progressKey = `exam_progress_${examId}`;
  const accessKey = `exam_access_${examId}`;

  const loadQuestions = useCallback(
    async (password: string) => {
      try {
        const data = await apiFetch<ExamQuestionsResponse>(`/api/exams/${examId}/questions`, {
          method: "POST",
          body: JSON.stringify({ accessPassword: password }),
        });
        setExam(data.exam);
        setQuestions(data.questions);

        let progress: Progress | null = null;
        try {
          const raw = localStorage.getItem(progressKey);
          if (raw) progress = JSON.parse(raw) as Progress;
        } catch {
          progress = null;
        }

        if (progress && progress.startedAt) {
          setAnswers(progress.answers || {});
          setMarked(progress.marked || {});
          setTabSwitchCount(progress.tabSwitchCount || 0);
          startedAtRef.current = progress.startedAt;
        } else {
          startedAtRef.current = Date.now();
          setAnswers({});
          setMarked({});
          setTabSwitchCount(0);
        }
        setRestored(true);
        setPhase("ready");
      } catch (error) {
        const code = (error as Error & { code?: string }).code;
        if (code === "ALREADY_SUBMITTED") {
          toast.error("You have already submitted this exam.");
          router.push("/results");
          return;
        }
        toast.error((error as Error).message);
        sessionStorage.removeItem(accessKey);
        setPhase("gate");
      }
    },
    [examId, progressKey, accessKey, router],
  );

  useEffect(() => {
    const password = sessionStorage.getItem(accessKey);
    if (password) void loadQuestions(password);
    else setPhase("gate");
  }, [accessKey, loadQuestions]);

  // Autosave answers locally on every change.
  useEffect(() => {
    if (!restored || phase !== "ready") return;
    const progress: Progress = {
      answers,
      marked,
      startedAt: startedAtRef.current,
      tabSwitchCount,
    };
    localStorage.setItem(progressKey, JSON.stringify(progress));
  }, [answers, marked, tabSwitchCount, restored, phase, progressKey]);

  // Countdown timer with auto-submit at zero.
  useEffect(() => {
    if (phase !== "ready" || !exam) return;
    const tick = () => {
      const end = startedAtRef.current + exam.durationMinutes * 60 * 1000;
      setRemaining(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [phase, exam]);

  // Basic anti-cheat: count tab switches.
  useEffect(() => {
    if (phase !== "ready") return;
    const onVisibility = () => {
      if (document.hidden) {
        setTabSwitchCount((c) => c + 1);
        toast.warning("Please stay on this exam tab. Tab switches are recorded.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [phase]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setShowConfirm(false);
    try {
      const result = await apiFetch<{ summary: { submissionId: string } }>(
        `/api/exams/${examId}/submit`,
        {
          method: "POST",
          body: JSON.stringify({
            answers: questions.map((q) => ({
              questionId: q.id,
              givenAnswer: answers[q.id] || null,
            })),
            tabSwitchCount,
          }),
        },
      );
      localStorage.removeItem(progressKey);
      sessionStorage.removeItem(accessKey);
      toast.success("Exam submitted. Your result is ready!");
      router.push(`/results/${result.summary.submissionId}`);
      router.refresh();
    } catch (error) {
      submittedRef.current = false;
      setSubmitting(false);
      toast.error((error as Error).message);
    }
  }, [examId, questions, answers, tabSwitchCount, progressKey, accessKey, router]);

  useEffect(() => {
    if (phase === "ready" && remaining === 0 && restored && !submitting && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void submit();
    }
  }, [remaining, phase, submitting, submit, restored]);

  if (phase === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (phase === "gate") {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-ink-900">Unlock your exam</h1>
          <p className="mt-2 text-sm text-ink-500">
            Enter the access password provided by your faculty to continue.
          </p>
        </CardContent>
        <AccessGateModal
          open
          onClose={() => router.push("/dashboard")}
          exam={{ id: examId, title: "Exam", durationMinutes: 0, questionCount: 0 }}
          onUnlocked={(password) => {
            sessionStorage.setItem(accessKey, password);
            void loadQuestions(password);
          }}
        />
      </Card>
    );
  }

  const current = questions[currentIndex];
  if (!current) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="py-12 text-center text-sm text-ink-500">
          This exam has no questions configured yet.
        </CardContent>
      </Card>
    );
  }
  const answeredCount = questions.filter((q) => (answers[q.id] || "").trim()).length;
  const unansweredCount = questions.length - answeredCount;
  const lowTime = remaining >= 0 && remaining <= 300;

  return (
    <div className="space-y-4">
      {/* Sticky exam header */}
      <div className="sticky top-16 z-20 -mx-4 rounded-b-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-ink-900 sm:text-lg">{exam?.title}</h1>
            <p className="text-xs text-ink-500">Secured exam session · Answers saved automatically</p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-lg font-bold tabular-nums",
                lowTime ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-700",
              )}
            >
              <Clock className="h-5 w-5" />
              {remaining < 0 ? "--:--" : formatDuration(remaining)}
            </div>
            <button type="button" className="btn-secondary inline-flex" onClick={() => setShowConfirm(true)} disabled={submitting}>
              <Send className="h-4 w-4" /> Submit
            </button>
          </div>
        </div>
      </div>

      {lowTime && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4" /> Less than 5 minutes remaining. The exam will auto-submit at 00:00.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_270px]">
        {/* Question area */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="info">Question {currentIndex + 1} of {questions.length}</Badge>
                  <span className="text-xs text-ink-500">{current?.marks} mark{current?.marks === 1 ? "" : "s"}</span>
                </div>
                <button
                  type="button"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                    marked[current?.id]
                      ? "border-amber-300 bg-amber-50 text-amber-700"
                      : "border-slate-200 text-ink-500 hover:bg-slate-50",
                  )}
                  onClick={() => setMarked((m) => ({ ...m, [current.id]: !m[current.id] }))}
                >
                  <Flag className="h-4 w-4" />
                  {marked[current?.id] ? "Marked for review" : "Mark for review"}
                </button>
              </div>

              <p className="whitespace-pre-wrap text-base font-medium leading-relaxed text-ink-900">
                {current?.prompt}
              </p>

              <div className="mt-6">
                {current?.type === "MCQ" && (
                  <div className="space-y-2">
                    {(current.options || []).map((option, i) => (
                      <label
                        key={i}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition",
                          answers[current.id] === option
                            ? "border-brand-500 bg-brand-50 text-brand-800"
                            : "border-slate-200 hover:border-brand-200 hover:bg-slate-50",
                        )}
                      >
                        <input
                          type="radio"
                          name={current.id}
                          checked={answers[current.id] === option}
                          onChange={() => setAnswers((a) => ({ ...a, [current.id]: option }))}
                          className="h-4 w-4 accent-brand-600"
                        />
                        <span className="text-sm">{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {current?.type === "FILL_IN_THE_BLANK" && (
                  <input
                    type="text"
                    className="input"
                    placeholder="Type your answer here..."
                    value={answers[current.id] || ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [current.id]: e.target.value }))}
                  />
                )}

                {current?.type === "SHORT_ANSWER" && (
                  <textarea
                    className="input min-h-36 resize-y"
                    placeholder="Write your answer here..."
                    value={answers[current.id] || ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [current.id]: e.target.value }))}
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className="btn-secondary"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            {currentIndex < questions.length - 1 ? (
              <button type="button" className="btn-primary" onClick={() => setCurrentIndex((i) => i + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={() => setShowConfirm(true)} disabled={submitting}>
                <Send className="h-4 w-4" /> Submit Exam
              </button>
            )}
          </div>
        </div>

        {/* Question palette */}
        <Card className="h-fit lg:sticky lg:top-36">
          <CardContent className="p-4">
            <h2 className="mb-3 text-sm font-bold text-ink-900">Question Palette</h2>
            <div className="grid grid-cols-6 gap-2 lg:grid-cols-5">
              {questions.map((q, i) => {
                const isAnswered = Boolean((answers[q.id] || "").trim());
                const isMarked = Boolean(marked[q.id]);
                return (
                  <button
                    type="button"
                    key={q.id}
                    onClick={() => setCurrentIndex(i)}
                    className={cn(
                      "h-9 rounded-lg text-sm font-semibold transition",
                      isMarked
                        ? "bg-amber-400 text-white"
                        : isAnswered
                          ? "bg-brand-600 text-white"
                          : "bg-slate-100 text-ink-600 hover:bg-slate-200",
                      currentIndex === i && "ring-2 ring-brand-400 ring-offset-2",
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-ink-500">
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-600" /> Answered ({answeredCount})</div>
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-slate-200" /> Not attempted ({unansweredCount})</div>
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-amber-400" /> Marked for review</div>
            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-ink-500">
              Tab switches detected: <span className="font-semibold text-ink-900">{tabSwitchCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        title="Submit exam?"
        description="Please review before final submission."
        size="sm"
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setShowConfirm(false)}>Keep working</button>
            <button type="button" className="btn-primary flex-1" onClick={() => void submit()} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Confirm submit
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="flex justify-between rounded-lg bg-brand-50 px-4 py-3">
            <span className="text-brand-800">Answered</span>
            <span className="font-bold text-brand-900">{answeredCount}</span>
          </div>
          <div className="flex justify-between rounded-lg bg-slate-100 px-4 py-3">
            <span className="text-ink-600">Unanswered</span>
            <span className="font-bold text-ink-900">{unansweredCount}</span>
          </div>
          <p className="text-ink-500">Once submitted, answers cannot be changed.</p>
        </div>
      </Modal>
    </div>
  );
}
