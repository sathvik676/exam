import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { examSchema, examStatusSchema } from "@/lib/validation";
import { ApiError, errorResponse, requireUuid } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    await requireRole("FACULTY");
    const { id } = await params;
    requireUuid(id, "exam");
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: { questions: { orderBy: { orderIndex: "asc" } }, _count: { select: { submissions: true } } },
    });
    if (!exam) throw new ApiError(404, "Exam not found.");

    return NextResponse.json({
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        semester: exam.semester,
        department: exam.department,
        section: exam.section,
        accessPassword: exam.accessPassword,
        durationMinutes: exam.durationMinutes,
        isActive: exam.isActive,
        submissionCount: exam._count.submissions,
        questions: exam.questions.map((q) => ({
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          options: Array.isArray(q.options) ? q.options.map(String) : null,
          correctAnswer: q.correctAnswer,
          marks: q.marks,
          orderIndex: q.orderIndex,
        })),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    await requireRole("FACULTY");
    const { id } = await params;
    requireUuid(id, "exam");
    const raw = await req.json();

    // Lightweight status toggle: { isActive: boolean }
    const status = examStatusSchema.safeParse(raw);
    if (status.success) {
      const exam = await prisma.exam.update({
        where: { id },
        data: { isActive: status.data.isActive },
      });
      return NextResponse.json({ exam: { id: exam.id, isActive: exam.isActive } });
    }

    const input = examSchema.parse(raw);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.question.findMany({ where: { examId: id }, select: { id: true } });
      const existingIds = new Set(existing.map((q) => q.id));
      const keptIds = input.questions
        .map((q) => q.id)
        .filter((qid): qid is string => Boolean(qid && existingIds.has(qid)));

      const removed = existing.filter((q) => !keptIds.includes(q.id)).map((q) => q.id);
      if (removed.length) {
        const answers = await tx.studentAnswer.count({ where: { questionId: { in: removed } } });
        if (answers > 0) {
          throw new ApiError(
            400,
            "Questions with student answers cannot be removed. Edit them instead.",
          );
        }
        await tx.question.deleteMany({ where: { id: { in: removed } } });
      }

      await tx.exam.update({
        where: { id },
        data: {
          title: input.title,
          description: input.description ?? null,
          semester: input.semester,
          department: input.department,
          section: input.section,
          accessPassword: input.accessPassword,
          durationMinutes: input.durationMinutes,
        },
      });

      for (const [i, q] of input.questions.entries()) {
        const data = {
          type: q.type,
          prompt: q.prompt,
          options: (q.options ?? null) as never,
          correctAnswer: q.correctAnswer,
          marks: q.marks,
          orderIndex: i,
        };
        if (q.id && keptIds.includes(q.id)) {
          await tx.question.update({ where: { id: q.id }, data });
        } else {
          await tx.question.create({ data: { ...data, examId: id } });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    await requireRole("FACULTY");
    const { id } = await params;
    requireUuid(id, "exam");
    await prisma.exam.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
