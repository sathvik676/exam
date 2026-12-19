"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ClipboardList,
  FileCheck2,
  Users,
  TrendingUp,
  PlusCircle,
  ArrowRight,
  Inbox,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { SubmissionSummary } from "@/lib/types";

interface FacultyExam {
  id: string;
  title: string;
  department: string;
  section: string;
  isActive: boolean;
  questionCount: number;
  submissionCount: number;
  createdAt: string;
}

export default function FacultyDashboard() {
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<FacultyExam[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [kpis, setKpis] = useState({ totalSubmissions: 0, classAverage: 0, highestScore: 0, lowestScore: 0 });

  useEffect(() => {
    Promise.all([
      apiFetch<{ exams: FacultyExam[] }>("/api/faculty/exams"),
      apiFetch<{ submissions: SubmissionSummary[]; kpis: typeof kpis }>("/api/faculty/submissions"),
    ])
      .then(([e, s]) => {
        setExams(e.exams);
        setSubmissions(s.submissions);
        setKpis(s.kpis);
      })
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: "Total Exams", value: exams.length, icon: ClipboardList, color: "from-brand-500 to-brand-600" },
    { label: "Submissions", value: kpis.totalSubmissions, icon: FileCheck2, color: "from-emerald-500 to-emerald-600" },
    { label: "Class Average", value: `${kpis.classAverage}%`, icon: TrendingUp, color: "from-violet-500 to-violet-600" },
    { label: "Students Scored", value: exams.reduce((n, e) => n + e.submissionCount, 0), icon: Users, color: "from-amber-500 to-orange-500" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Faculty Dashboard</h1>
          <p className="mt-1 text-sm text-ink-500">Overview of exams, submissions and performance.</p>
        </div>
        <Link href="/faculty/exams/new" className="btn-primary">
          <PlusCircle className="h-4 w-4" /> Create Exam
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="overflow-hidden">
              <div className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm text-ink-500">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-ink-900">{value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent exams"
            description="Your latest created assessments"
            action={<Link href="/faculty/exams" className="text-sm font-semibold text-brand-600 hover:underline">View all</Link>}
          />
          {exams.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No exams yet" description="Create your first exam to get started." />
          ) : (
            <div className="divide-y divide-slate-100">
              {exams.slice(0, 5).map((exam) => (
                <div key={exam.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{exam.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {exam.department} · Section {exam.section} · {exam.questionCount} questions
                    </p>
                  </div>
                  <Badge variant={exam.isActive ? "success" : "neutral"}>
                    {exam.isActive ? "Active" : "Closed"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent submissions"
            description="Latest student activity"
            action={<Link href="/faculty/marks" className="text-sm font-semibold text-brand-600 hover:underline">View marks</Link>}
          />
          {submissions.length === 0 ? (
            <EmptyState icon={Inbox} title="No submissions yet" description="Student submissions will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.slice(0, 5).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{s.studentName}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {s.rollNumber} · {s.examTitle} · {formatDate(s.submittedAt)}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-brand-700">{s.totalMarks}/{s.maxMarks}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-ink-900">Ready to set an assessment?</p>
            <p className="mt-1 text-sm text-ink-500">Build a question paper, generate an access password and publish it to a section.</p>
          </div>
          <Link href="/faculty/exams/new" className="btn-secondary">
            Open Exam Builder <ArrowRight className="h-4 w-4" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
