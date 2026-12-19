"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PlusCircle, Copy, Pencil, Trash2, ClipboardList, Inbox } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";

interface FacultyExam {
  id: string;
  title: string;
  description: string | null;
  semester: string;
  department: string;
  section: string;
  durationMinutes: number;
  accessPassword: string;
  isActive: boolean;
  createdAt: string;
  createdByName: string;
  questionCount: number;
  submissionCount: number;
}

export default function ExamsPage() {
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<FacultyExam[]>([]);
  const [toDelete, setToDelete] = useState<FacultyExam | null>(null);
  const [deleting, setDeleting] = useState(false);

  function load() {
    setLoading(true);
    apiFetch<{ exams: FacultyExam[] }>("/api/faculty/exams")
      .then((data) => setExams(data.exams))
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function toggle(exam: FacultyExam) {
    try {
      const res = await apiFetch<{ exam: { id: string; isActive: boolean } }>(
        `/api/faculty/exams/${exam.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !exam.isActive }),
        },
      );
      setExams((prev) =>
        prev.map((item) => (item.id === exam.id ? { ...item, isActive: res.exam.isActive } : item)),
      );
      toast.success(res.exam.isActive ? "Exam published." : "Exam closed.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/faculty/exams/${toDelete.id}`, { method: "DELETE" });
      toast.success("Exam deleted.");
      setToDelete(null);
      load();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text).then(
      () => toast.success("Copied to clipboard."),
      () => toast.error("Could not copy."),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Exams</h1>
          <p className="mt-1 text-sm text-ink-500">Manage all exams across departments and sections.</p>
        </div>
        <Link href="/faculty/exams/new" className="btn-primary"><PlusCircle className="h-4 w-4" /> Create Exam</Link>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : exams.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title="No exams created yet"
            description="Use the Exam Builder to create your first assessment."
            action={<Link href="/faculty/exams/new" className="btn-primary">Create Exam</Link>}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Exam</th>
                  <th className="px-5 py-3 font-semibold">Audience</th>
                  <th className="px-5 py-3 font-semibold">Access Password</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink-900">{exam.title}</p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {exam.questionCount} questions · {exam.submissionCount} submissions · {exam.durationMinutes} min
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-600">{exam.department} / {exam.section}<br /><span className="text-xs text-ink-400">Sem {exam.semester}</span></td>
                    <td className="px-5 py-3.5">
                      <button type="button" onClick={() => copy(exam.accessPassword)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs font-semibold text-ink-700 hover:bg-slate-200">
                        {exam.accessPassword} <Copy className="h-3.5 w-3.5" />
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <button type="button" onClick={() => void toggle(exam)} title="Click to toggle status">
                        <Badge variant={exam.isActive ? "success" : "neutral"}>{exam.isActive ? "Active" : "Closed"}</Badge>
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-500">{formatDate(exam.createdAt)}<br />{exam.createdByName}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Link href={`/faculty/exams/${exam.id}/edit`} className="rounded-lg p-2 text-brand-600 hover:bg-brand-50" title="Edit"><Pencil className="h-4 w-4" /></Link>
                        <button type="button" onClick={() => setToDelete(exam)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        title="Delete exam?"
        description="This will remove the exam, its questions and all student submissions."
        size="sm"
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setToDelete(null)}>Cancel</button>
            <button type="button" className="btn-primary flex-1 bg-red-600 hover:bg-red-700" onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete exam"}
            </button>
          </div>
        }
      >
        <p className="text-sm text-ink-600">This action cannot be undone.</p>
      </Modal>
    </div>
  );
}
