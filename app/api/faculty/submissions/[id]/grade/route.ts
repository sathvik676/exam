import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { gradeSchema } from "@/lib/validation";
import { ApiError, errorResponse, requireUuid } from "@/lib/http";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("FACULTY");
    const { id } = await params;
    requireUuid(id, "submission");
    const { grades } = gradeSchema.parse(await req.json());

    const updated = await prisma.$transaction(async (tx) => {
      const submission = await tx.examSubmission.findUnique({
        where: { id },
        include: { answers: { include: { question: { select: { marks: true } } } } },
      });
      if (!submission) throw new ApiError(404, "Submission not found.");

      const byId = new Map(grades.map((g) => [g.answerId, g]));
      let totalMarks = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let notAttemptedCount = 0;
      let hasPending = false;

      for (const answer of submission.answers) {
        const grade = byId.get(answer.id);
        let isCorrect = answer.isCorrect;
        let marksAwarded = answer.marksAwarded;

        if (grade) {
          isCorrect = grade.isCorrect;
          marksAwarded = Math.min(grade.marksAwarded, answer.question.marks);
          await tx.studentAnswer.update({
            where: { id: answer.id },
            data: { isCorrect, marksAwarded },
          });
        }

        totalMarks += marksAwarded;
        if (isCorrect === null) hasPending = true;
        else if (isCorrect) correctCount += 1;
        else if (answer.givenAnswer && answer.givenAnswer.trim()) wrongCount += 1;
        else notAttemptedCount += 1;
      }

      return tx.examSubmission.update({
        where: { id },
        data: {
          totalMarks,
          correctCount,
          wrongCount,
          notAttemptedCount,
          status: hasPending ? "PENDING_REVIEW" : "GRADED",
        },
      });
    });

    return NextResponse.json({ ok: true, totalMarks: updated.totalMarks, status: updated.status });
  } catch (error) {
    return errorResponse(error);
  }
}
