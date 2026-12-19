"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Copy,
  RefreshCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  ClipboardList,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiFetch } from "@/lib/client-api";
import { DEPARTMENTS, SECTIONS, SEMESTERS } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { QuestionType } from "@/lib/types";

export interface BuilderQuestion {
  id?: string;
  clientKey?: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  correctIndex?: number;
  marks: number;
  orderIndex: number;
}

export interface ExamDetail {
  id: string;
  title: string;
  description: string | null;
  semester: string;
  department: string;
  section: string;
  accessPassword: string;
  durationMinutes: number;
  isActive: boolean;
  submissionCount: number;
  questions: BuilderQuestion[];
}

const emptyQuestion = (index: number, type: QuestionType = "MCQ", clientKey = `q-init-${index}`): BuilderQuestion => ({
  clientKey,
  type,
  prompt: "",
  options: type === "MCQ" ? ["", "", "", ""] : [],
  correctAnswer: "",
  correctIndex: -1,
  marks: 1,
  orderIndex: index,
});

function generateAccessPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function QuestionEditor({
  question,
  index,
  total,
  onChange,
  onRemove,
  onMove,
}: {
  question: BuilderQuestion;
  index: number;
  total: number;
  onChange: (patch: Partial<BuilderQuestion>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const selectedIndex =
    typeof question.correctIndex === "number"
      ? question.correctIndex
      : question.correctAnswer
        ? question.options.indexOf(question.correctAnswer)
        : -1;
  const radioName = `correct-${question.clientKey || question.id || index}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">Question {index + 1}</Badge>
          <select
            className="input w-auto py-1.5 text-xs"
            value={question.type}
            onChange={(e) => {
              const type = e.target.value as QuestionType;
              if (type === "MCQ") {
                const options = question.options.length ? question.options : ["", "", "", ""];
                const idx = selectedIndex >= 0 && selectedIndex < options.length ? selectedIndex : -1;
                onChange({
                  type,
                  options,
                  correctIndex: idx,
                  correctAnswer: idx >= 0 ? options[idx] : "",
                });
              } else {
                onChange({
                  type,
                  options: [],
                  correctIndex: -1,
                  correctAnswer: "",
                });
              }
            }}
          >
            <option value="MCQ">Multiple Choice</option>
            <option value="FILL_IN_THE_BLANK">Fill in the Blank</option>
            <option value="SHORT_ANSWER">Short Answer</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs text-ink-500">
            Marks
            <input
              type="number"
              min={1}
              max={100}
              className="input w-16 px-2 py-1.5 text-xs"
              value={question.marks}
              onChange={(e) => onChange({ marks: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="rounded-lg p-1.5 text-ink-500 hover:bg-white disabled:opacity-30" title="Move up"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} className="rounded-lg p-1.5 text-ink-500 hover:bg-white disabled:opacity-30" title="Move down"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={onRemove} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <label className="label">Question prompt</label>
      <textarea
        className="input min-h-20 resize-y"
        placeholder="Enter your question..."
        value={question.prompt}
        onChange={(e) => onChange({ prompt: e.target.value })}
      />

      {question.type === "MCQ" && (
        <div className="mt-4">
          <p className="label">Options (select the correct one)</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={radioName}
                  checked={selectedIndex === i}
                  onChange={() => onChange({ correctIndex: i, correctAnswer: option })}
                  className="h-4 w-4 accent-brand-600"
                  title="Mark as correct"
                />
                <input
                  className="input"
                  placeholder={`Option ${i + 1}`}
                  value={option}
                  onChange={(e) => {
                    const options = [...question.options];
                    options[i] = e.target.value;
                    onChange({
                      options,
                      correctAnswer: selectedIndex === i ? e.target.value : question.correctAnswer,
                    });
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {question.type === "FILL_IN_THE_BLANK" && (
        <div className="mt-4">
          <label className="label">Correct answer (case-insensitive, trimmed)</label>
          <input className="input" value={question.correctAnswer} onChange={(e) => onChange({ correctAnswer: e.target.value })} placeholder="Expected answer" />
        </div>
      )}

      {question.type === "SHORT_ANSWER" && (
        <div className="mt-4">
          <label className="label">Reference answer or comma-separated keywords</label>
          <textarea
            className="input min-h-16 resize-y"
            value={question.correctAnswer}
            onChange={(e) => onChange({ correctAnswer: e.target.value })}
            placeholder="e.g. address space, shared memory, lightweight"
          />
          <p className="mt-1 text-xs text-ink-500">Comma-separated keywords are auto-graded; a single reference answer is sent for manual review.</p>
        </div>
      )}
    </div>
  );
}

export function ExamBuilder({ initial }: { initial?: ExamDetail | null }) {
  const router = useRouter();
  const nextKeyIdRef = useRef(1);
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [semester, setSemester] = useState(initial?.semester || SEMESTERS[0]);
  const [department, setDepartment] = useState(initial?.department || DEPARTMENTS[0]);
  const [section, setSection] = useState(initial?.section || SECTIONS[0]);
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes || 30);
  const [accessPassword, setAccessPassword] = useState(initial?.accessPassword || "");
  const [questions, setQuestions] = useState<BuilderQuestion[]>(
    initial?.questions?.length
      ? initial.questions.map((q, i) => {
          const opts = q.options || [];
          return {
            ...q,
            clientKey: q.id || `q-init-${i}`,
            options: opts,
            correctIndex: q.type === "MCQ" ? opts.indexOf(q.correctAnswer) : -1,
            orderIndex: i,
          };
        })
      : [emptyQuestion(0)],
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initial && !accessPassword) {
      setAccessPassword(generateAccessPassword());
    }
    // Only generate an initial random password once on mount for new exams.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(index: number, patch: Partial<BuilderQuestion>) {
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function move(index: number, direction: -1 | 1) {
    setQuestions((qs) => {
      const target = index + direction;
      if (target < 0 || target >= qs.length) return qs;
      const copy = [...qs];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy.map((q, i) => ({ ...q, orderIndex: i }));
    });
  }

  async function save() {
    if (title.trim().length < 2) {
      toast.error("Enter an exam title (at least 2 characters).");
      return;
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
      toast.error("Duration must be between 1 and 600 minutes.");
      return;
    }
    if (accessPassword.trim().length < 4) {
      toast.error("Access password must be at least 4 characters.");
      return;
    }
    if (questions.length === 0) {
      toast.error("Add at least one question.");
      return;
    }

    for (const [i, q] of questions.entries()) {
      if (!q.prompt.trim()) {
        toast.error(`Question ${i + 1} needs a prompt.`);
        return;
      }
      if (!Number.isInteger(Number(q.marks)) || Number(q.marks) < 1 || Number(q.marks) > 100) {
        toast.error(`Question ${i + 1} marks must be between 1 and 100.`);
        return;
      }
      if (q.type === "MCQ") {
        const options = q.options.map((o) => o.trim()).filter(Boolean);
        if (options.length < 2) {
          toast.error(`Question ${i + 1} needs at least 2 filled options.`);
          return;
        }
        const idx = typeof q.correctIndex === "number" ? q.correctIndex : q.options.indexOf(q.correctAnswer);
        const chosen = idx >= 0 ? (q.options[idx] ?? "").trim() : q.correctAnswer.trim();
        if (!chosen || !options.includes(chosen)) {
          toast.error(`Select a filled correct option for question ${i + 1}.`);
          return;
        }
      } else if (!q.correctAnswer.trim()) {
        toast.error(`Question ${i + 1} needs a correct answer.`);
        return;
      }
    }

    const payload = {
      title,
      description: description || null,
      semester,
      department,
      section,
      durationMinutes,
      accessPassword,
      questions: questions.map((q, i) => ({
        ...(q.id ? { id: q.id } : {}),
        type: q.type,
        prompt: q.prompt.trim(),
        options: q.type === "MCQ" ? q.options.map((o) => o.trim()).filter(Boolean) : null,
        correctAnswer: q.correctAnswer.trim(),
        marks: Number(q.marks),
        orderIndex: i,
      })),
    };

    setBusy(true);
    try {
      if (initial) {
        await apiFetch(`/api/faculty/exams/${initial.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success("Exam updated successfully.");
      } else {
        await apiFetch("/api/faculty/exams", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Exam created and published.");
      }
      router.push("/faculty/exams");
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">{initial ? "Edit Exam" : "Create Exam"}</h1>
          <p className="mt-1 text-sm text-ink-500">Configure the paper, questions and access password.</p>
        </div>
        <Badge variant="info">
          {questions.length} {questions.length === 1 ? "question" : "questions"} · {totalMarks}{" "}
          {totalMarks === 1 ? "mark" : "marks"}
        </Badge>
      </div>

      <Card>
        <CardHeader title="Exam details" description="Basic information and target audience." />
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="label">Exam title</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Midterm — Data Structures" />
            </div>
            <div className="md:col-span-2">
              <label className="label">Description (optional)</label>
              <textarea className="input min-h-16 resize-y" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Instructions for students" />
            </div>
            <div>
              <label className="label">Department</label>
              <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select>
            </div>
            <div>
              <label className="label">Section</label>
              <select className="input" value={section} onChange={(e) => setSection(e.target.value)}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div>
              <label className="label">Semester</label>
              <select className="input" value={semester} onChange={(e) => setSemester(e.target.value)}>{SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div>
              <label className="label">Duration (minutes)</label>
              <input type="number" min={1} max={600} className="input" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <p className="mb-2 text-sm font-semibold text-brand-800">Exam access password</p>
            <div className="flex flex-wrap gap-2">
              <input className="input flex-1 font-mono tracking-wider" value={accessPassword} onChange={(e) => setAccessPassword(e.target.value)} />
              <button type="button" className="btn-secondary" onClick={() => setAccessPassword(generateAccessPassword())}>
                <RefreshCw className="h-4 w-4" /> Generate
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigator.clipboard.writeText(accessPassword).then(() => toast.success("Password copied."), () => toast.error("Could not copy."))}
              >
                <Copy className="h-4 w-4" /> Copy
              </button>
            </div>
            <p className="mt-2 text-xs text-brand-700">Share this password with students. They must enter it to unlock the exam.</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink-900">Questions</h2>
          <p className="text-sm text-ink-500">Add, edit, reorder and remove questions.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["MCQ", "FILL_IN_THE_BLANK", "SHORT_ANSWER"] as QuestionType[]).map((type) => (
            <button
              key={type}
              type="button"
              className="btn-secondary"
              onClick={() => {
                const key = `q-added-${nextKeyIdRef.current++}`;
                setQuestions((qs) => [...qs, emptyQuestion(qs.length, type, key)]);
              }}
            >
              <Plus className="h-4 w-4" />
              {type === "MCQ" ? "MCQ" : type === "FILL_IN_THE_BLANK" ? "Fill Blank" : "Short Answer"}
            </button>
          ))}
        </div>
      </div>

      {questions.length === 0 ? (
        <Card><EmptyState icon={ClipboardList} title="No questions yet" description="Add a question to continue." /></Card>
      ) : (
        <div className="space-y-4">
          {questions.map((question, index) => (
            <QuestionEditor
              key={question.clientKey || question.id || `q-${index}`}
              question={question}
              index={index}
              total={questions.length}
              onChange={(patch) => update(index, patch)}
              onRemove={() => setQuestions((qs) => qs.filter((_, i) => i !== index))}
              onMove={(direction) => move(index, direction)}
            />
          ))}
        </div>
      )}

      <div className="sticky bottom-4 flex justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-card backdrop-blur">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              router.back();
            } else {
              router.push("/faculty/exams");
            }
          }}
        >
          Cancel
        </button>
        <button type="button" className="btn-primary" onClick={() => void save()} disabled={busy}>
          <Save className="h-4 w-4" /> {busy ? "Saving..." : initial ? "Save Changes" : "Create & Publish Exam"}
        </button>
      </div>
    </div>
  );
}
