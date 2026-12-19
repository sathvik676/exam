"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LockKeyhole } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/client-api";

export function AccessGateModal({
  open,
  onClose,
  exam,
  onUnlocked,
}: {
  open: boolean;
  onClose: () => void;
  exam: { id: string; title: string; durationMinutes: number; questionCount: number } | null;
  onUnlocked: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword("");
      setError("");
    }
  }, [open, exam?.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!exam) return;
    setError("");
    setBusy(true);
    try {
      await apiFetch(`/api/exams/${exam.id}/questions`, {
        method: "POST",
        body: JSON.stringify({ accessPassword: password }),
      });
      toast.success("Access granted. Good luck!");
      onUnlocked(password);
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Exam access password"
      description="Enter the password shared by your faculty to begin."
      size="sm"
      footer={
        <div className="flex w-full gap-2">
          <button className="btn-secondary flex-1" onClick={onClose} type="button">
            Cancel
          </button>
          <button form="access-gate-form" className="btn-primary flex-1" disabled={busy} type="submit">
            {busy ? "Verifying..." : "Start exam"}
          </button>
        </div>
      }
    >
      {exam && (
        <div className="mb-5 rounded-lg bg-brand-50 p-3 text-sm">
          <p className="font-semibold text-brand-800">{exam.title}</p>
          {(exam.questionCount > 0 || exam.durationMinutes > 0) && (
            <p className="mt-1 text-brand-700">
              {exam.questionCount} {exam.questionCount === 1 ? "question" : "questions"} · {exam.durationMinutes} minutes
            </p>
          )}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <form id="access-gate-form" onSubmit={handleSubmit}>
        <label className="label">Access password</label>
        <div className="relative">
          <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-ink-400" />
          <input
            type="text"
            className="input pl-9"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter exam password"
            autoFocus
            required
          />
        </div>
      </form>
    </Modal>
  );
}
