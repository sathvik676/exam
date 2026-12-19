import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/password";
import { attachSessionCookie } from "@/lib/auth";
import { ApiError, errorResponse } from "@/lib/http";
import type { SessionPayload } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const input = registerSchema.parse(await req.json());
    const rollNumber = input.rollNumber.toUpperCase().trim();
    const email = input.email.toLowerCase().trim();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ rollNumber }, { email }, { username: rollNumber }],
      },
      select: { rollNumber: true, email: true },
    });

    if (existing) {
      const field = existing.rollNumber === rollNumber ? "roll number" : "email address";
      throw new ApiError(
        409,
        `That ${field} is already registered. Please log in or contact your faculty.`,
        "DUPLICATE",
      );
    }

    let user;
    try {
      user = await prisma.user.create({
        data: {
          role: "STUDENT",
          rollNumber,
          username: rollNumber,
          email,
          name: input.name,
          passwordHash: await hashPassword(input.password),
          // Self-registration uses a password chosen by the student.
          mustChangePassword: false,
          department: input.department,
          section: input.section,
          semester: input.semester,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ApiError(409, "That roll number or email is already registered.", "DUPLICATE");
      }
      throw error;
    }

    const payload: SessionPayload = {
      sub: user.id,
      role: "STUDENT",
      username: user.username,
      name: user.name,
      mustChangePassword: false,
    };

    const response = NextResponse.json({ ok: true, role: "STUDENT" });
    return await attachSessionCookie(response, payload);
  } catch (error) {
    return errorResponse(error);
  }
}
