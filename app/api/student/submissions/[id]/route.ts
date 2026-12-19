import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { ApiError, errorResponse, requireUuid } from "@/lib/http";
import type { SubmissionDetail } from "@/lib/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("STUDENT");
    const { id } = await params;
    requireUuid(id, "submission");

    const s = await prisma.examSubmission.findUnique({
      where: { id },
      include: {
        exam: { select: { title: true } },
        student: { select: { name: true, rollNumber: true, department: true, section: true } },
        answers: {
          orderBy: { question: { orderIndex: "asc" } },
          select: {
            id: true,
            questionId: true,
            givenAnswer: true,
            isCorrect: true,
            marksAwarded: true,
            question: { select: { prompt: true, type: true, marks: true } },
          },
        },
      },
    });

    if (!s || s.studentId !== session.sub) {
      throw new ApiError(404, "Result not found.");
    }

    // Students never receive correctAnswer in their result payload.
    const detail: SubmissionDetail = {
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
      answers: s.answers.map((a) => ({
        id: a.id,
        questionId: a.questionId,
        prompt: a.question.prompt,
        type: a.question.type,
        givenAnswer: a.givenAnswer,
        isCorrect: a.isCorrect,
        marksAwarded: a.marksAwarded,
        maxMarks: a.question.marks,
      })),
    };

    return NextResponse.json({ submission: detail });
  } catch (error) {
    return errorResponse(error);
  }
}
