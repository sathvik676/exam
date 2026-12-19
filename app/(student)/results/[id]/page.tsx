"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Trophy, CheckCircle2, XCircle, CircleHelp, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiFetch } from "@/lib/client-api";
import { cn, formatDate, percentage } from "@/lib/utils";
import type { SubmissionDetail } from "@/lib/types";

export default function ResultDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<SubmissionDetail | null>(null);

  useEffect(() => {
    apiFetch<{ submission: SubmissionDetail }>(`/api/student/submissions/${id}`)
      .then((data) => setResult(data.submission))
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!result) {
    return <Card><CardContent className="py-16 text-center text-ink-500">Result not found.</CardContent></Card>;
  }

  const pct = percentage(result.totalMarks, result.maxMarks);

  return (
    <div className="space-y-6">
      <Link href="/results" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Back to results
      </Link>

      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-brand-100">Exam result</p>
              <h1 className="mt-1 text-2xl font-bold">{result.examTitle}</h1>
              <p className="mt-1 text-sm text-brand-50">
                {result.rollNumber} · Submitted {formatDate(result.submittedAt)}
              </p>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20 text-3xl font-bold">
              {pct}%
            </div>
          </div>
        </div>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total Score", value: `${result.totalMarks} / ${result.maxMarks}`, icon: Trophy, color: "text-brand-600 bg-brand-50" },
              { label: "Correct", value: result.correctCount, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
              { label: "Wrong", value: result.wrongCount, icon: XCircle, color: "text-red-600 bg-red-50" },
              { label: "Not Attempted", value: result.notAttemptedCount, icon: CircleHelp, color: "text-slate-600 bg-slate-100" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="rounded-xl border border-slate-200 p-4">
                <div className={cn("mb-3 inline-flex rounded-lg p-2", color)}><Icon className="h-5 w-5" /></div>
                <p className="text-xs text-ink-500">{label}</p>
                <p className="mt-0.5 text-lg font-bold text-ink-900">{value}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-medium text-ink-700">Score progress</span>
              <span className="font-bold text-ink-900">{pct}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <Badge variant={result.status === "GRADED" ? "success" : "warning"}>
              {result.status === "GRADED" ? "Graded" : "Pending faculty review"}
            </Badge>
            <span className="text-xs text-ink-500">Tab switches recorded: {result.tabSwitchCount}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Answer breakdown" description="Your responses and marks for each question." />
        <div className="divide-y divide-slate-100">
          {result.answers.map((answer, index) => (
            <div key={answer.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-xs font-bold text-ink-400">Q{index + 1}</span>
                  {answer.isCorrect === null ? (
                    <Badge variant="warning">Pending review</Badge>
                  ) : answer.isCorrect ? (
                    <Badge variant="success">Correct</Badge>
                  ) : (
                    <Badge variant="danger">Incorrect</Badge>
                  )}
                </div>
                <p className="text-sm font-medium text-ink-900">{answer.prompt}</p>
                <p className="mt-1 text-sm text-ink-500">
                  Your answer: <span className="font-medium text-ink-700">{answer.givenAnswer || "Not attempted"}</span>
                </p>
              </div>
              <div className="text-right text-sm">
                <p className="font-bold text-ink-900">{answer.marksAwarded} / {answer.maxMarks}</p>
                <p className="text-xs text-ink-500">marks</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {result.status === "PENDING_REVIEW" && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Some short answers are awaiting faculty review. Your final score may be updated.
        </div>
      )}
    </div>
  );
}
