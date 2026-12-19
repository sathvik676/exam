"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Download,
  Search,
  Eye,
  TrendingUp,
  Trophy,
  ArrowDownRight,
  ClipboardCheck,
  Inbox,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/client-api";
import { DEPARTMENTS, SECTIONS } from "@/lib/validation";
import { downloadFile, formatDate, percentage, cn } from "@/lib/utils";
import { toCsv } from "@/lib/csv";
import type { SubmissionSummary, SubmissionDetail } from "@/lib/types";

interface ExamOption { id: string; title: string; department: string; section: string }
interface Kpis { totalSubmissions: number; classAverage: number; highestScore: number; lowestScore: number }

export default function MarksPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<SubmissionSummary[]>([]);
  const [kpis, setKpis] = useState<Kpis>({ totalSubmissions: 0, classAverage: 0, highestScore: 0, lowestScore: 0 });
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [department, setDepartment] = useState("");
  const [section, setSection] = useState("");
  const [examId, setExamId] = useState("");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [gradeOpen, setGradeOpen] = useState(false);
  const [grades, setGrades] = useState<Record<string, { isCorrect: boolean; marksAwarded: number }>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ exams: ExamOption[] }>("/api/faculty/exams")
      .then((data) => setExams(data.exams))
      .catch(() => undefined);
  }, []);

  const load = useCallback(
    (signal?: AbortSignal) => {
      setLoading(true);
      const params = new URLSearchParams();
      if (department) params.set("department", department);
      if (section) params.set("section", section);
      if (examId) params.set("examId", examId);
      if (search) params.set("q", search);
      apiFetch<{ submissions: SubmissionSummary[]; kpis: Kpis }>(`/api/faculty/submissions?${params}`, {
        signal,
      })
        .then((data) => {
          setItems(data.submissions);
          setKpis(data.kpis);
        })
        .catch((error) => {
          if ((error as Error).name !== "AbortError") toast.error((error as Error).message);
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [department, section, examId, search],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => load(controller.signal), 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  async function openGrade(id: string) {
    try {
      const data = await apiFetch<{ submission: SubmissionDetail }>(`/api/faculty/submissions/${id}`);
      setDetail(data.submission);
      setGrades(
        Object.fromEntries(
          data.submission.answers.map((a) => [
            a.id,
            { isCorrect: a.isCorrect ?? false, marksAwarded: a.marksAwarded },
          ]),
        ),
      );
      setGradeOpen(true);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  async function saveGrades() {
    if (!detail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/faculty/submissions/${detail.id}/grade`, {
        method: "POST",
        body: JSON.stringify({
          grades: Object.entries(grades).map(([answerId, g]) => ({ answerId, ...g })),
        }),
      });
      toast.success("Marks updated and totals recalculated.");
      setGradeOpen(false);
      load();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    if (!items.length) {
      toast.error("No results to export.");
      return;
    }
    const rows = items.map((s) => ({
      "Exam": s.examTitle,
      "Roll Number": s.rollNumber || "",
      "Student Name": s.studentName,
      "Department": s.department,
      "Section": s.section,
      "Score": s.totalMarks,
      "Max Marks": s.maxMarks,
      "Percentage": percentage(s.totalMarks, s.maxMarks),
      "Correct": s.correctCount,
      "Wrong": s.wrongCount,
      "Not Attempted": s.notAttemptedCount,
      "Tab Switches": s.tabSwitchCount,
      "Status": s.status,
      "Submitted At": formatDate(s.submittedAt),
    }));
    downloadFile("exam-results.csv", toCsv(rows));
    toast.success("Results exported to CSV.");
  }

  const cards = [
    { label: "Total Submissions", value: kpis.totalSubmissions, icon: ClipboardCheck, color: "text-brand-600 bg-brand-50" },
    { label: "Class Average", value: `${kpis.classAverage}%`, icon: TrendingUp, color: "text-emerald-600 bg-emerald-50" },
    { label: "Highest Score", value: kpis.highestScore, icon: Trophy, color: "text-amber-600 bg-amber-50" },
    { label: "Lowest Score", value: kpis.lowestScore, icon: ArrowDownRight, color: "text-red-600 bg-red-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Marks & Analytics</h1>
          <p className="mt-1 text-sm text-ink-500">Review scores across departments, sections and exams.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={exportCsv}><Download className="h-4 w-4" /> Export Results CSV</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="flex items-center justify-between p-5">
              <div><p className="text-sm text-ink-500">{label}</p><p className="mt-1 text-2xl font-bold text-ink-900">{value}</p></div>
              <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", color)}><Icon className="h-6 w-6" /></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Submissions"
          description="Filter and inspect student answer sheets."
          action={
            (department || section || examId || search) ? (
              <button
                type="button"
                className="btn-secondary px-3 py-1.5 text-xs"
                onClick={() => {
                  setDepartment("");
                  setSection("");
                  setExamId("");
                  setSearch("");
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear filters
              </button>
            ) : undefined
          }
        />
        <CardContent className="border-b border-slate-100">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All departments</option>
              {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
            </select>
            <select className="input" value={section} onChange={(e) => setSection(e.target.value)}>
              <option value="">All sections</option>
              {SECTIONS.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="input" value={examId} onChange={(e) => setExamId(e.target.value)}>
              <option value="">All exams</option>
              {exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
              <input className="input pl-9" placeholder="Search roll number or name" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
        </CardContent>

        {loading ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Inbox} title="No submissions found" description="Try changing the filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Exam</th>
                  <th className="px-5 py-3 font-semibold">Score</th>
                  <th className="px-5 py-3 font-semibold">%</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5"><p className="font-semibold text-ink-900">{s.studentName}</p><p className="text-xs text-ink-500">{s.rollNumber} · {s.department}/{s.section}</p></td>
                    <td className="px-5 py-3.5 text-ink-600">{s.examTitle}</td>
                    <td className="px-5 py-3.5 font-semibold text-ink-900">{s.totalMarks} / {s.maxMarks}</td>
                    <td className="px-5 py-3.5 text-ink-600">{percentage(s.totalMarks, s.maxMarks)}%</td>
                    <td className="px-5 py-3.5"><Badge variant={s.status === "GRADED" ? "success" : "warning"}>{s.status === "GRADED" ? "Graded" : "Pending"}</Badge></td>
                    <td className="px-5 py-3.5 text-xs text-ink-500">{formatDate(s.submittedAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => void openGrade(s.id)}><Eye className="h-3.5 w-3.5" /> Answer sheet</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={gradeOpen}
        onClose={() => setGradeOpen(false)}
        title="Answer sheet & grading"
        description={detail ? `${detail.studentName} (${detail.rollNumber}) · ${detail.examTitle}` : ""}
        size="xl"
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setGradeOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary flex-1" onClick={() => void saveGrades()} disabled={saving}>{saving ? "Saving..." : "Save & Recalculate"}</button>
          </div>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 rounded-lg bg-slate-50 p-3 text-sm">
              <span>Score: <strong>{detail.totalMarks} / {detail.maxMarks}</strong></span>
              <span>Correct: <strong>{detail.correctCount}</strong></span>
              <span>Wrong: <strong>{detail.wrongCount}</strong></span>
              <span>Not attempted: <strong>{detail.notAttemptedCount}</strong></span>
              <span>Tab switches: <strong>{detail.tabSwitchCount}</strong></span>
            </div>

            {detail.answers.map((answer, index) => {
              const g = grades[answer.id] || { isCorrect: false, marksAwarded: 0 };
              return (
                <div key={answer.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="info">Q{index + 1}</Badge>
                      <span className="text-sm font-semibold text-ink-900">{answer.prompt}</span>
                    </div>
                    <span className="text-xs text-ink-500">Max {answer.maxMarks} marks</span>
                  </div>
                  <p className="text-sm text-ink-600">Student answer: <span className="font-medium text-ink-900">{answer.givenAnswer || "Not attempted"}</span></p>
                  <p className="mt-1 text-sm text-emerald-700">Reference: {answer.correctAnswer}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-ink-600">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-600"
                        checked={g.isCorrect}
                        onChange={(e) => setGrades((prev) => ({ ...prev, [answer.id]: { ...g, isCorrect: e.target.checked, marksAwarded: e.target.checked ? g.marksAwarded || answer.maxMarks : 0 } }))}
                      />
                      Correct
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink-600">
                      Marks
                      <input
                        type="number"
                        min={0}
                        max={answer.maxMarks}
                        step="0.5"
                        className="input w-20 py-1.5"
                        value={g.marksAwarded}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const val = Number.isNaN(raw) ? 0 : Math.min(answer.maxMarks, Math.max(0, raw));
                          setGrades((prev) => ({
                            ...prev,
                            [answer.id]: {
                              marksAwarded: val,
                              isCorrect: val === 0 ? false : val === answer.maxMarks ? true : g.marksAwarded === 0 ? true : g.isCorrect,
                            },
                          }));
                        }}
                      />
                    </label>
                    {answer.isCorrect === null && <Badge variant="warning">Needs review</Badge>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
