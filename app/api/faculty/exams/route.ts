import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { examSchema } from "@/lib/validation";
import { errorResponse } from "@/lib/http";

export async function GET() {
  try {
    await requireRole("FACULTY");
    const exams = await prisma.exam.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { name: true } },
        _count: { select: { questions: true, submissions: true } },
      },
    });
    return NextResponse.json({
      exams: exams.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        semester: e.semester,
        department: e.department,
        section: e.section,
        durationMinutes: e.durationMinutes,
        accessPassword: e.accessPassword,
        isActive: e.isActive,
        createdAt: e.createdAt.toISOString(),
        createdByName: e.createdBy.name,
        questionCount: e._count.questions,
        submissionCount: e._count.submissions,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("FACULTY");
    const input = examSchema.parse(await req.json());

    const exam = await prisma.exam.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        semester: input.semester,
        department: input.department,
        section: input.section,
        accessPassword: input.accessPassword,
        durationMinutes: input.durationMinutes,
        isActive: true,
        createdById: session.sub,
        questions: {
          create: input.questions.map((q, i) => ({
            type: q.type,
            prompt: q.prompt,
            options: (q.options ?? null) as never,
            correctAnswer: q.correctAnswer,
            marks: q.marks,
            orderIndex: i,
          })),
        },
      },
    });

    return NextResponse.json({ exam: { id: exam.id } }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
