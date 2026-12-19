import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { hashPassword, generateRandomPassword } from "@/lib/password";
import { ApiError, errorResponse, requireUuid } from "@/lib/http";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("FACULTY");
    const { id } = await params;
    requireUuid(id, "student");
    const student = await prisma.user.findUnique({ where: { id } });
    if (!student || student.role !== "STUDENT") {
      throw new ApiError(404, "Student not found.");
    }

    const temporaryPassword = generateRandomPassword();
    await prisma.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true },
    });

    return NextResponse.json({
      ok: true,
      rollNumber: student.rollNumber,
      temporaryPassword,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
