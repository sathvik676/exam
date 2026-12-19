import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { errorResponse } from "@/lib/http";
import type { ExamListItem } from "@/lib/types";

export async function GET() {
  try {
    const session = await requireRole("STUDENT");
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { department: true, section: true },
    });
    if (!user) throw new Error("Student record not found.");

    const exams = await prisma.exam.findMany({
      where: { department: user.department, section: user.section },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        description: true,
        semester: true,
        department: true,
        section: true,
        durationMinutes: true,
        isActive: true,
        createdAt: true,
        _count: { select: { questions: true } },
        submissions: {
          where: { studentId: session.sub },
          select: { id: true, totalMarks: true, maxMarks: true, status: true, submittedAt: true },
        },
      },
    });

    const items: ExamListItem[] = exams.map((exam) => ({
      id: exam.id,
      title: exam.title,
      description: exam.description,
      semester: exam.semester,
      department: exam.department,
      section: exam.section,
      durationMinutes: exam.durationMinutes,
      isActive: exam.isActive,
      questionCount: exam._count.questions,
      createdAt: exam.createdAt.toISOString(),
      submission: exam.submissions[0]
        ? {
            id: exam.submissions[0].id,
            totalMarks: exam.submissions[0].totalMarks,
            maxMarks: exam.submissions[0].maxMarks,
            status: exam.submissions[0].status,
            submittedAt: exam.submissions[0].submittedAt.toISOString(),
          }
        : null,
    }));

    return NextResponse.json({ exams: items });
  } catch (error) {
    return errorResponse(error);
  }
}
