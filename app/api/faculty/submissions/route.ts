import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { errorResponse } from "@/lib/http";
import type { SubmissionSummary } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    await requireRole("FACULTY");
    const sp = req.nextUrl.searchParams;
    const department = sp.get("department");
    const section = sp.get("section");
    const examId = sp.get("examId");
    const q = sp.get("q")?.trim();

    const studentWhere: Prisma.UserWhereInput = { role: "STUDENT" };
    if (department) studentWhere.department = department;
    if (section) studentWhere.section = section;
    if (q) {
      studentWhere.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { rollNumber: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ];
    }

    const submissions = await prisma.examSubmission.findMany({
      where: { student: studentWhere, ...(examId ? { examId } : {}) },
      orderBy: { submittedAt: "desc" },
      include: {
        exam: { select: { title: true, department: true, section: true } },
        student: { select: { name: true, rollNumber: true, department: true, section: true } },
      },
    });

    const items: SubmissionSummary[] = submissions.map((s) => ({
      id: s.id,
      examId: s.examId,
      examTitle: s.exam.title,
      studentId: s.studentId,
      studentName: s.student.name,
      rollNumber: s.student.rollNumber,
      department: s.student.department,
      section: s.student.section,
      correctCount: s.correctCount,
      wrongCount: s.wrongCount,
      notAttemptedCount: s.notAttemptedCount,
      totalMarks: s.totalMarks,
      maxMarks: s.maxMarks,
      tabSwitchCount: s.tabSwitchCount,
      status: s.status,
      submittedAt: s.submittedAt.toISOString(),
    }));

    const percentages = items.map((s) => (s.maxMarks ? (s.totalMarks / s.maxMarks) * 100 : 0));
    const kpis = {
      totalSubmissions: items.length,
      classAverage: percentages.length
        ? Math.round((percentages.reduce((a, b) => a + b, 0) / percentages.length) * 10) / 10
        : 0,
      highestScore: items.length ? Math.max(...items.map((s) => s.totalMarks)) : 0,
      lowestScore: items.length ? Math.min(...items.map((s) => s.totalMarks)) : 0,
    };

    return NextResponse.json({ submissions: items, kpis });
  } catch (error) {
    return errorResponse(error);
  }
}
