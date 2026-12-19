import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { errorResponse } from "@/lib/http";
import type { SubmissionSummary } from "@/lib/types";

export async function GET() {
  try {
    const session = await requireRole("STUDENT");
    const submissions = await prisma.examSubmission.findMany({
      where: { studentId: session.sub },
      orderBy: { submittedAt: "desc" },
      include: {
        exam: { select: { title: true } },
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

    return NextResponse.json({ submissions: items });
  } catch (error) {
    return errorResponse(error);
  }
}
