"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/Skeleton";
import { ExamBuilder, type ExamDetail } from "@/components/faculty/ExamBuilder";
import { apiFetch } from "@/lib/client-api";

export default function EditExamPage() {
  const { id } = useParams<{ id: string }>();
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ exam: ExamDetail }>(`/api/faculty/exams/${id}`)
      .then((data) => setExam(data.exam))
      .catch((error) => toast.error((error as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!exam) return <p className="text-sm text-ink-500">Exam not found.</p>;

  return <ExamBuilder initial={exam} />;
}
