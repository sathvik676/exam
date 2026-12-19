import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { gateSchema } from "@/lib/validation";
import { ApiError, errorResponse } from "@/lib/http";
import type { ExamQuestionsResponse } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("STUDENT");
    const { id: examId } = await params;
    if (!z.string().uuid().safeParse(examId).success) {
      throw new ApiError(400, "Invalid exam id.");
    }
    const { accessPassword } = gateSchema.parse(await req.json());

    const [exam, user] = await Promise.all([
      prisma.exam.findUnique({ where: { id: examId } }),
      prisma.user.findUnique({
        where: { id: session.sub },
        select: { department: true, section: true },
      }),
    ]);

    if (!exam) throw new ApiError(404, "Exam not found.");
    if (!exam.isActive) throw new ApiError(403, "This exam is closed.", "EXAM_CLOSED");
    if (!user || exam.department !== user.department || exam.section !== user.section) {
      throw new ApiError(403, "This exam is not assigned to your department and section.");
    }

    const existing = await prisma.examSubmission.findUnique({
      where: { examId_studentId: { examId, studentId: session.sub } },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "You have already submitted this exam.", "ALREADY_SUBMITTED");
    }

    if (exam.accessPassword !== accessPassword) {
      throw new ApiError(401, "Incorrect exam access password.");
    }

    const questions = await prisma.question.findMany({
      where: { examId },
      orderBy: { orderIndex: "asc" },
      select: { id: true, type: true, prompt: true, options: true, marks: true, orderIndex: true },
    });

    // correctAnswer is deliberately never selected — students cannot inspect it.
    const response: ExamQuestionsResponse = {
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
      },
      questions: questions.map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: Array.isArray(q.options) ? q.options.map(String) : null,
        marks: q.marks,
        orderIndex: q.orderIndex,
      })),
    };

    return NextResponse.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
