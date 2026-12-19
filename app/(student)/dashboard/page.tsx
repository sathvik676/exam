"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BookOpen,
  Clock,
  ClipboardCheck,
  Play,
  CheckCircle2,
  Inbox,
  UserRound,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { AccessGateModal } from "@/components/student/AccessGateModal";
import { apiFetch } from "@/lib/client-api";
import { formatDate, percentage } from "@/lib/utils";
import type { ExamListItem } from "@/lib/types";

interface Me {
  user: {
    id: string;
    name: string;
    rollNumber: string | null;
    department: string;
    section: string;
    semester: string;
  };
}

type GateExam = {
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
};

export default function StudentDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Me["user"] | null>(null);
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [gateExam, setGateExam] = useState<GateExam | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<Me>("/api/auth/me"),
      apiFetch<{ exams: ExamListItem[] }>("/api/student/exams"),
    ])
      .then(([meData, examsData]) => {
        setMe(meData.user);
        setExams(examsData.exams);
      })
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const active = exams.filter((e) => e.isActive && !e.submission);
  const completed = exams.filter((e) => e.submission);

  function startExam(exam: ExamListItem) {
    if (exam.submission) {
      router.push(`/results/${exam.submission.id}`);
      return;
    }
    setGateExam({
      id: exam.id,
      title: exam.title,
      durationMinutes: exam.durationMinutes,
      questionCount: exam.questionCount,
    });
  }

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-6 w-48" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 w-full" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Info banner */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-6 text-white shadow-card sm:px-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/20">
              <UserRound className="h-7 w-7" />
            </div>
            <div>
              <p className="text-sm text-brand-100">Student dashboard</p>
              <h1 className="text-2xl font-bold">Hello, {me?.name}</h1>
              <p className="mt-1 text-sm text-brand-50">
                {me?.rollNumber} · {me?.department} · Section {me?.section} · Semester {me?.semester}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleLogout} className="rounded-lg bg-white/15 px-3 py-2 text-sm font-medium hover:bg-white/25">
            Sign out
          </button>
        </div>
      </div>

      {/* Active exams */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink-900">Active Exams</h2>
            <p className="text-sm text-ink-500">Assigned to your department and section</p>
          </div>
          <Badge variant="info">{active.length} available</Badge>
        </div>

        {active.length === 0 ? (
          <Card>
            <EmptyState
              icon={Inbox}
              title="No active exams right now"
              description="Your faculty will publish exams for your department and section here."
            />
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {active.map((exam) => (
              <Card key={exam.id} className="flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
                <CardHeader
                  title={exam.title}
                  description={exam.description || "No description provided."}
                  action={<Badge variant="success">Active</Badge>}
                />
                <CardContent className="flex flex-1 flex-col">
                  <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-500">
                    <span className="flex items-center gap-1.5"><BookOpen className="h-4 w-4" />{exam.questionCount} questions</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{exam.durationMinutes} min</span>
                  </div>
                  <button type="button" className="btn-primary mt-auto w-full" onClick={() => startExam(exam)}>
                    <Play className="h-4 w-4" /> Start Exam
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Completed exams */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink-900">Completed Exams & Past Scores</h2>
            <p className="text-sm text-ink-500">Your submitted assessments and results</p>
          </div>
          <Badge variant="neutral">{completed.length} completed</Badge>
        </div>

        {completed.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardCheck}
              title="No results yet"
              description="Once you submit an exam, your score will appear here."
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Exam</th>
                    <th className="px-5 py-3 font-semibold">Score</th>
                    <th className="px-5 py-3 font-semibold">Percentage</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Submitted</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completed.map((exam) => (
                    <tr key={exam.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-medium text-ink-900">{exam.title}</td>
                      <td className="px-5 py-3.5 text-ink-600">
                        {exam.submission!.totalMarks} / {exam.submission!.maxMarks}
                      </td>
                      <td className="px-5 py-3.5 text-ink-600">
                        {percentage(exam.submission!.totalMarks, exam.submission!.maxMarks)}%
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={exam.submission!.status === "GRADED" ? "success" : "warning"}>
                          {exam.submission!.status === "GRADED" ? "Graded" : "Pending review"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-ink-500">{formatDate(exam.submission!.submittedAt)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          className="font-semibold text-brand-600 hover:underline"
                          onClick={() => router.push(`/results/${exam.submission!.id}`)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      <AccessGateModal
        open={gateExam !== null}
        onClose={() => setGateExam(null)}
        exam={gateExam}
        onUnlocked={(password) => {
          if (!gateExam) return;
          sessionStorage.setItem(`exam_access_${gateExam.id}`, password);
          setGateExam(null);
          router.push(`/exam/${gateExam.id}`);
        }}
      />
    </div>
  );
}
