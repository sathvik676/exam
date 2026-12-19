"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  GraduationCap,
  LayoutDashboard,
  ClipboardList,
  FileBarChart,
  Users,
  PlusCircle,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { cn, initials } from "@/lib/utils";

interface ShellUser {
  name: string;
  username: string;
  department: string;
  section: string;
  semester?: string;
}

const studentNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/results", label: "My Results", icon: FileBarChart },
];

const facultyNav = [
  { href: "/faculty/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/faculty/exams", label: "Exams", icon: ClipboardList },
  { href: "/faculty/exams/new", label: "Create Exam", icon: PlusCircle },
  { href: "/faculty/students", label: "Students", icon: Users },
  { href: "/faculty/marks", label: "Marks & Analytics", icon: FileBarChart },
];

export function AppShell({
  role,
  user,
  children,
}: {
  role: "STUDENT" | "FACULTY";
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const nav = role === "FACULTY" ? facultyNav : studentNav;

  async function logout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <p className="text-base font-bold leading-none text-ink-900">ExamPort</p>
          <p className="mt-1 text-[10px] uppercase tracking-wider text-ink-400">
            {role === "FACULTY" ? "Faculty Portal" : "Student Portal"}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-ink-400">
          Navigation
        </p>
        {nav.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href ||
            (href === "/faculty/exams"
              ? pathname.startsWith("/faculty/exams/") && pathname !== "/faculty/exams/new"
              : pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-ink-600 hover:bg-slate-50 hover:text-ink-900",
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
              {active && <ChevronRight className="ml-auto h-4 w-4" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-slate-50 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
            {initials(user.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
            <p className="truncate text-xs text-ink-500">{user.username}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
        >
          <LogOut className="h-[18px] w-[18px]" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 lg:block">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative h-full w-64 shadow-xl">
            <button
              type="button"
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-ink-500 hover:bg-slate-100"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-ink-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-ink-500 sm:block">
            <span className="font-medium text-ink-900">{user.department}</span>
            <span className="mx-2 text-slate-300">•</span>
            Section {user.section}
            {user.semester && (
              <>
                <span className="mx-2 text-slate-300">•</span>
                Semester {user.semester}
              </>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2 sm:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
              {initials(user.name)}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
