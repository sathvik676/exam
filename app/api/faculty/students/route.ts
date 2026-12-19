import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { studentCreateSchema } from "@/lib/validation";
import { hashPassword, generateRandomPassword } from "@/lib/password";
import { ApiError, errorResponse } from "@/lib/http";

const { PrismaClientKnownRequestError } = Prisma;

export async function GET(req: NextRequest) {
  try {
    await requireRole("FACULTY");
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";
    const students = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { rollNumber: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ department: "asc" }, { section: "asc" }, { rollNumber: "asc" }],
      select: {
        id: true,
        rollNumber: true,
        username: true,
        name: true,
        email: true,
        department: true,
        section: true,
        semester: true,
        mustChangePassword: true,
        lastLoginAt: true,
        loginCount: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ students });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole("FACULTY");
    const input = studentCreateSchema.parse(await req.json());
    const rollNumber = input.rollNumber.toUpperCase().trim();
    const email = input.email.toLowerCase().trim();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ rollNumber }, { email }, { username: rollNumber }] },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "A student with that roll number or email already exists.", "DUPLICATE");
    }

    const temporaryPassword = generateRandomPassword();
    let student;
    try {
      student = await prisma.user.create({
        data: {
          role: "STUDENT",
          rollNumber,
          username: rollNumber,
          email,
          name: input.name,
          department: input.department,
          section: input.section,
          semester: input.semester,
          passwordHash: await hashPassword(temporaryPassword),
          mustChangePassword: true,
        },
      });
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ApiError(409, "A student with that roll number or email already exists.", "DUPLICATE");
      }
      throw error;
    }

    return NextResponse.json(
      {
        student: {
          id: student.id,
          rollNumber: student.rollNumber,
          name: student.name,
          email: student.email,
          department: student.department,
          section: student.section,
          semester: student.semester,
        },
        temporaryPassword,
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
