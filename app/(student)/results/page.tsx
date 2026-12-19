"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileBarChart, Inbox } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiFetch } from "@/lib/client-api";
import { formatDate, percentage } from "@/lib/utils";
import type { SubmissionSummary } from "@/lib/types";

export default function ResultsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<SubmissionSummary[]>([]);

  useEffect(() => {
    apiFetch<{ submissions: SubmissionSummary[] }>("/api/student/submissions")
      .then((data) => setItems(data.submissions))
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">My Results</h1>
        <p className="mt-1 text-sm text-ink-500">All your submitted assessments and scores.</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon={Inbox} title="No results yet" description="Submit an exam to see your score here." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader title="Submission history" description={`${items.length} result${items.length === 1 ? "" : "s"}`} />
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
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-medium text-ink-900">{s.examTitle}</td>
                    <td className="px-5 py-3.5 text-ink-600">{s.totalMarks} / {s.maxMarks}</td>
                    <td className="px-5 py-3.5 text-ink-600">{percentage(s.totalMarks, s.maxMarks)}%</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={s.status === "GRADED" ? "success" : "warning"}>
                        {s.status === "GRADED" ? "Graded" : "Pending review"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-ink-500">{formatDate(s.submittedAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => router.push(`/results/${s.id}`)}>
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
    </div>
  );
}
