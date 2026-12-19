import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { submitSchema } from "@/lib/validation";
import { gradeAnswer } from "@/lib/grading";
import { ApiError, errorResponse } from "@/lib/http";
import type { QuestionType, SubmissionStatus } from "@/lib/types";

function summaryOf(s: {
  id: string;
  totalMarks: number;
  maxMarks: number;
  correctCount: number;
  wrongCount: number;
  notAttemptedCount: number;
  status: SubmissionStatus;
  submittedAt: Date;
}) {
  return {
    submissionId: s.id,
    totalMarks: s.totalMarks,
    maxMarks: s.maxMarks,
    correctCount: s.correctCount,
    wrongCount: s.wrongCount,
    notAttemptedCount: s.notAttemptedCount,
    status: s.status,
    submittedAt: s.submittedAt.toISOString(),
  };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let composite: { examId: string; studentId: string } | null = null;

  try {
    const session = await requireRole("STUDENT");
    const { id: examId } = await params;
    if (!z.string().uuid().safeParse(examId).success) {
      throw new ApiError(400, "Invalid exam id.");
    }
    composite = { examId, studentId: session.sub };
    const input = submitSchema.parse(await req.json());

    // Fast idempotent path: double-click / network retry.
    const earlier = await prisma.examSubmission.findUnique({ where: { examId_studentId: composite } });
    if (earlier) {
      return NextResponse.json({ ok: true, alreadySubmitted: true, summary: summaryOf(earlier) });
    }

    const [exam, user] = await Promise.all([
      prisma.exam.findUnique({ where: { id: examId }, include: { questions: { orderBy: { orderIndex: "asc" } } } }),
      prisma.user.findUnique({ where: { id: session.sub }, select: { department: true, section: true } }),
    ]);

    if (!exam) throw new ApiError(404, "Exam not found.");
    if (!exam.isActive) throw new ApiError(403, "This exam is closed.", "EXAM_CLOSED");
    if (!user || exam.department !== user.department || exam.section !== user.section) {
      throw new ApiError(403, "This exam is not assigned to you.");
    }

    const answersById = new Map(input.answers.map((a) => [a.questionId, a.givenAnswer ?? ""]));

    let correctCount = 0;
    let wrongCount = 0;
    let notAttemptedCount = 0;
    let totalMarks = 0;
    let maxMarks = 0;
    let hasPending = false;

    const answerRows = exam.questions.map((question) => {
      maxMarks += question.marks;
      const givenAnswer = answersById.get(question.id) ?? "";
      const graded = gradeAnswer(
        question.type as QuestionType,
        question.correctAnswer,
        givenAnswer,
        question.marks,
      );

      if (!givenAnswer.trim()) {
        notAttemptedCount += 1;
      } else if (graded.isCorrect === true) {
        correctCount += 1;
      } else {
        // Pending manual review is not correct yet, so it counts as unresolved.
        wrongCount += 1;
      }
      if (graded.pending) hasPending = true;
      totalMarks += graded.marksAwarded;

      return {
        questionId: question.id,
        givenAnswer: givenAnswer.trim() ? givenAnswer : null,
        isCorrect: graded.isCorrect,
        marksAwarded: graded.marksAwarded,
      };
    });

    // Single atomic write: submission + all answers, or nothing at all.
    const submission = await prisma.$transaction(async (tx) => {
      const already = await tx.examSubmission.findUnique({ where: { examId_studentId: composite! } });
      if (already) return already;

      return tx.examSubmission.create({
        data: {
          examId,
          studentId: session.sub,
          correctCount,
          wrongCount,
          notAttemptedCount,
          totalMarks,
          maxMarks,
          tabSwitchCount: input.tabSwitchCount,
          status: hasPending ? "PENDING_REVIEW" : "GRADED",
          answers: { create: answerRows },
        },
      });
    });

    return NextResponse.json({
      ok: true,
      alreadySubmitted: false,
      summary: summaryOf(submission),
    });
  } catch (error) {
    // Concurrent duplicate request lost the race: return the winner's record.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && composite) {
      const existing = await prisma.examSubmission
        .findUnique({ where: { examId_studentId: composite } })
        .catch(() => null);
      if (existing) {
        return NextResponse.json({ ok: true, alreadySubmitted: true, summary: summaryOf(existing) });
      }
    }
    return errorResponse(error);
  }
}
