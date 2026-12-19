import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/layout/AppShell";
import { PasswordChangeGate } from "@/components/auth/PasswordChangeGate";

export default async function FacultyLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "FACULTY") redirect("/dashboard");

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { name: true, username: true, department: true, section: true, mustChangePassword: true },
  });
  if (!user) redirect("/login");

  return (
    <AppShell
      role="FACULTY"
      user={{
        name: user.name,
        username: user.username,
        department: user.department,
        section: user.section,
      }}
    >
      {user.mustChangePassword ? <PasswordChangeGate forced /> : children}
    </AppShell>
  );
}
