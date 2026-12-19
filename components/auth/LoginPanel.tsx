"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  GraduationCap,
  ShieldCheck,
  BookOpenCheck,
  ClipboardList,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { DEPARTMENTS, SECTIONS, SEMESTERS } from "@/lib/validation";
import { ChangePasswordModal } from "./ChangePasswordModal";

type Role = "STUDENT" | "FACULTY";

export function LoginPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");

  const [role, setRole] = useState<Role>("STUDENT");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const [rollNumber, setRollNumber] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [section, setSection] = useState<string>(SECTIONS[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [formError, setFormError] = useState("");

  const destination = (r: Role) => {
    if (next && next.startsWith("/") && !next.startsWith("/api/")) {
      if (r === "FACULTY" && next.startsWith("/faculty")) return next;
      if (r === "STUDENT" && !next.startsWith("/faculty")) return next;
    }
    return r === "FACULTY" ? "/faculty/dashboard" : "/dashboard";
  };

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      const data = await apiFetch<{ mustChangePassword: boolean; role: Role }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ role, identifier, password }),
        },
      );
      if (data.mustChangePassword) {
        setShowChangePassword(true);
        return;
      }
      toast.success(`Welcome back${data.role === "FACULTY" ? ", Faculty" : ""}!`);
      router.push(destination(data.role));
      router.refresh();
    } catch (error) {
      const msg = (error as Error).message;
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          rollNumber,
          name,
          email,
          password: regPassword,
          department,
          section,
          semester,
        }),
      });
      toast.success("Account activated. Welcome!");
      router.push(destination("STUDENT"));
      router.refresh();
    } catch (error) {
      const msg = (error as Error).message;
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      {/* Branding panel */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-brand-400 px-8 py-10 text-white lg:w-[46%] lg:px-14 lg:py-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/10" />

        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight">ExamPort</p>
              <p className="text-xs text-brand-100">College Examination Portal</p>
            </div>
          </div>

          <h1 className="mt-14 max-w-md text-3xl font-bold leading-tight sm:text-4xl lg:mt-20">
            Semester assessments, made simple and secure.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-50/90">
            One trusted place for examinations, assignments and results — built for
            departments, sections and every student.
          </p>

          <div className="mt-10 space-y-3">
            {[
              { icon: ClipboardList, text: "Timed exams with instant, server-graded results" },
              { icon: BookOpenCheck, text: "Assignments & question banks in one place" },
              { icon: BarChart3, text: "Powerful marks analytics for faculty" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative mt-12 text-xs text-brand-100">
          © {new Date().getFullYear()} ExamPort · Institutional academic portal
        </p>
      </section>

      {/* Form panel */}
      <section className="flex flex-1 items-center justify-center bg-white px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-2 text-brand-600">
              <GraduationCap className="h-7 w-7" />
              <span className="text-xl font-bold text-ink-900">ExamPort</span>
            </div>
          </div>

          {mode === "login" ? (
            <>
              <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
                {(["STUDENT", "FACULTY"] as Role[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRole(r);
                      setFormError("");
                    }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                      role === r
                        ? "bg-white text-brand-700 shadow-sm"
                        : "text-ink-500 hover:text-ink-700"
                    }`}
                  >
                    {r === "STUDENT" ? <GraduationCap className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                    {r === "STUDENT" ? "Student Login" : "Faculty Login"}
                  </button>
                ))}
              </div>

              <h2 className="text-2xl font-bold text-ink-900">Welcome back</h2>
              <p className="mt-1 text-sm text-ink-500">
                {role === "STUDENT"
                  ? "Sign in with your roll number or college email."
                  : "Sign in with your faculty username or email."}
              </p>

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                {formError && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    {formError}
                  </div>
                )}
                <div>
                  <label className="label">
                    {role === "STUDENT" ? "Roll number or email" : "Faculty username or email"}
                  </label>
                  <input
                    className="input"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={role === "STUDENT" ? "e.g. CSE001" : "e.g. faculty_cse"}
                    autoComplete="username"
                    required
                  />
                </div>
                <div>
                  <label className="label">Password</label>
                  <input
                    className="input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <button className="btn-primary w-full" disabled={busy}>
                  {busy ? "Signing in..." : "Sign in"}
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              {role === "STUDENT" && (
                <p className="mt-6 text-center text-sm text-ink-500">
                  New student?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setFormError("");
                    }}
                    className="font-semibold text-brand-600 hover:underline"
                  >
                    Activate your account
                  </button>
                </p>
              )}
              {role === "FACULTY" && (
                <p className="mt-6 rounded-lg bg-slate-50 p-3 text-center text-xs text-ink-500">
                  Faculty accounts are pre-seeded by the administrator and cannot be
                  created through public signup.
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-ink-900">Activate your account</h2>
              <p className="mt-1 text-sm text-ink-500">
                Register with your roll number and college email.
              </p>

              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                {formError && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    {formError}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Roll number</label>
                    <input className="input" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="CSE001" required />
                  </div>
                  <div>
                    <label className="label">Full name</label>
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                </div>
                <div>
                  <label className="label">College email</label>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div>
                  <label className="label">Password</label>
                  <input className="input" type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} minLength={8} required />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="label">Department</label>
                    <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)}>
                      {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Section</label>
                    <select className="input" value={section} onChange={(e) => setSection(e.target.value)}>
                      {SECTIONS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Semester</label>
                    <select className="input" value={semester} onChange={(e) => setSemester(e.target.value)}>
                      {SEMESTERS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <button className="btn-primary w-full" disabled={busy}>
                  {busy ? "Creating account..." : "Create account"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setFormError("");
                  }}
                  className="w-full text-center text-sm text-ink-500 hover:text-brand-600"
                >
                  Already registered? Sign in
                </button>
              </form>
            </>
          )}
        </div>
      </section>

      <ChangePasswordModal
        open={showChangePassword}
        initialCurrentPassword={password}
        onSuccess={() => {
          setShowChangePassword(false);
          toast.success("Password updated. Taking you to your dashboard.");
          router.push(destination(role));
          router.refresh();
        }}
      />
    </main>
  );
}
