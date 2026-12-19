"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Upload,
  Search,
  KeyRound,
  Download,
  Inbox,
  FileSpreadsheet,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/client-api";
import { DEPARTMENTS, SECTIONS, SEMESTERS } from "@/lib/validation";
import { downloadFile, formatDate } from "@/lib/utils";

interface Student {
  id: string;
  rollNumber: string | null;
  username: string;
  name: string;
  email: string;
  department: string;
  section: string;
  semester: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  loginCount: number;
  createdAt: string;
}

const blankForm = {
  rollNumber: "",
  name: "",
  email: "",
  department: DEPARTMENTS[0] as string,
  section: SECTIONS[0] as string,
  semester: SEMESTERS[0] as string,
};

export default function StudentsPage() {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [form, setForm] = useState({ ...blankForm });
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [credentials, setCredentials] = useState<{ title: string; password: string; csv?: string } | null>(null);
  const [importResult, setImportResult] = useState<{
    created: number;
    updated: number;
    skipped: number;
    errors: string[];
    credentialsCsv: string;
  } | null>(null);
  const didMountRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function load(query = "", signal?: AbortSignal) {
    setLoading(true);
    apiFetch<{ students: Student[] }>(`/api/faculty/students?q=${encodeURIComponent(query)}`, { signal })
      .then((data) => setStudents(data.students))
      .catch((error) => {
        if ((error as Error).name !== "AbortError") toast.error((error as Error).message);
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    if (!didMountRef.current) {
      didMountRef.current = true;
      load(search, controller.signal);
      return () => controller.abort();
    }
    const timer = window.setTimeout(() => load(search, controller.signal), 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  async function addStudent(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await apiFetch<{ student: Student; temporaryPassword: string }>("/api/faculty/students", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Student added successfully.");
      setShowAdd(false);
      setForm({ ...blankForm });
      setCredentials({
        title: `${data.student.rollNumber} — ${data.student.name}`,
        password: data.temporaryPassword,
      });
      load(search);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function importStudents() {
    if (!csv.trim()) {
      toast.error("Paste or upload CSV data first.");
      return;
    }
    setBusy(true);
    try {
      const data = await apiFetch<{
        created: number;
        updated: number;
        skipped: number;
        errors: string[];
        credentialsCsv: string;
      }>("/api/faculty/students/import", {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      setImportResult(data);
      toast.success(`Imported: ${data.created} created, ${data.updated} updated.`);
      load(search);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(student: Student) {
    try {
      const data = await apiFetch<{ temporaryPassword: string }>(
        `/api/faculty/students/${student.id}/reset-password`,
        { method: "POST" },
      );
      setCredentials({ title: `${student.rollNumber} — ${student.name}`, password: data.temporaryPassword });
      toast.success("Password reset.");
      load(search);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  function closeImportModal() {
    setShowImport(false);
    setCsv("");
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function closeAddModal() {
    setShowAdd(false);
    setForm({ ...blankForm });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Student Management</h1>
          <p className="mt-1 text-sm text-ink-500">Add students individually or import them from CSV.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => setShowImport(true)}><Upload className="h-4 w-4" /> Bulk Import</button>
          <button type="button" className="btn-primary" onClick={() => setShowAdd(true)}><UserPlus className="h-4 w-4" /> Add Student</button>
        </div>
      </div>

      <Card>
        <CardHeader
          title={`Students (${students.length})`}
          description="Accounts across all departments and sections"
          action={
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
              <input className="input w-56 pl-9" placeholder="Search roll/name/email" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          }
        />
        {loading ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : students.length === 0 ? (
          <EmptyState icon={Inbox} title="No students found" description="Add or import students to see them here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Section</th>
                  <th className="px-5 py-3 font-semibold">Semester</th>
                  <th className="px-5 py-3 font-semibold">Logins</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink-900">{s.name}</p>
                      <p className="text-xs text-ink-500">{s.rollNumber} · {s.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-600">{s.department}</td>
                    <td className="px-5 py-3.5 text-ink-600">{s.section}</td>
                    <td className="px-5 py-3.5 text-ink-600">{s.semester}</td>
                    <td className="px-5 py-3.5 text-ink-600">
                      {s.loginCount}
                      <p className="text-xs text-ink-400">{s.lastLoginAt ? formatDate(s.lastLoginAt) : "Never"}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {s.mustChangePassword && <Badge variant="warning">Temp password</Badge>}
                        <button type="button" onClick={() => void resetPassword(s)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-ink-600 hover:bg-slate-50">
                          <KeyRound className="h-3.5 w-3.5" /> Reset
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add student */}
      <Modal
        open={showAdd}
        onClose={closeAddModal}
        title="Add a student"
        description="A secure temporary password will be generated."
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={closeAddModal}>Cancel</button>
            <button form="add-student-form" type="submit" className="btn-primary flex-1" disabled={busy}>{busy ? "Adding..." : "Add Student"}</button>
          </div>
        }
        size="lg"
      >
        <form id="add-student-form" onSubmit={addStudent} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Roll number</label><input className="input" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} placeholder="CSE101" required /></div>
          <div><label className="label">Full name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="sm:col-span-2"><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div><label className="label">Department</label><select className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div><label className="label">Section</label><select className="input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label className="label">Semester</label><select className="input" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>{SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select></div>
        </form>
      </Modal>

      {/* Bulk import */}
      <Modal
        open={showImport}
        onClose={closeImportModal}
        title="Bulk import students"
        description="CSV columns: rollNumber, name, email, department, section, semester"
        size="lg"
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={closeImportModal}>Close</button>
            <button type="button" className="btn-primary flex-1" onClick={() => void importStudents()} disabled={busy}>
              <Upload className="h-4 w-4" /> {busy ? "Importing..." : "Import Students"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-ink-500">
            <FileSpreadsheet className="mb-1 h-5 w-5 text-brand-600" />
            Duplicate roll numbers are updated automatically using upsert. New students receive a generated password.
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) file.text().then(setCsv);
            }}
          />
          <textarea
            className="input min-h-44 font-mono text-xs"
            placeholder="rollNumber,name,email,department,section,semester&#10;CSE101,John Doe,john@college.edu,CSE,A,3-2"
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
          />

          {importResult && (
            <div className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-emerald-50 p-3"><p className="text-xl font-bold text-emerald-700">{importResult.created}</p><p className="text-xs text-emerald-700">Created</p></div>
                <div className="rounded-lg bg-brand-50 p-3"><p className="text-xl font-bold text-brand-700">{importResult.updated}</p><p className="text-xs text-brand-700">Updated</p></div>
                <div className="rounded-lg bg-amber-50 p-3"><p className="text-xl font-bold text-amber-700">{importResult.skipped}</p><p className="text-xs text-amber-700">Skipped</p></div>
              </div>
              {importResult.errors.length > 0 && (
                <ul className="max-h-32 overflow-y-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">
                  {importResult.errors.map((error, i) => <li key={i}>{error}</li>)}
                </ul>
              )}
              {importResult.credentialsCsv && (
                <button
                  className="btn-secondary w-full"
                  onClick={() => downloadFile("student-credentials.csv", importResult.credentialsCsv)}
                >
                  <Download className="h-4 w-4" /> Download Generated Credentials CSV
                </button>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Credentials */}
      <Modal
        open={credentials !== null}
        onClose={() => setCredentials(null)}
        title="Generated credentials"
        description="Copy these now — the password will not be shown again."
        size="sm"
        footer={
          <div className="flex w-full gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setCredentials(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={() => {
                if (!credentials) return;
                navigator.clipboard
                  .writeText(`${credentials.title}\nPassword: ${credentials.password}`)
                  .then(
                    () => {
                      toast.success("Copied.");
                      setCredentials(null);
                    },
                    () => toast.error("Could not copy automatically. Please copy the password manually."),
                  );
              }}
            >
              Copy & Close
            </button>
          </div>
        }
      >
        {credentials && (
          <div className="space-y-3">
            <p className="font-semibold text-ink-900">{credentials.title}</p>
            <div className="rounded-lg bg-slate-100 p-4 text-center font-mono text-xl font-bold tracking-wide text-ink-900">{credentials.password}</div>
            <p className="text-xs text-ink-500">The student will be asked to change this password at first login.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
