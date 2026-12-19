import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import { verifyPassword } from "@/lib/password";
import { attachSessionCookie } from "@/lib/auth";
import { ApiError, errorResponse, isTransientDbError } from "@/lib/http";
import type { SessionPayload } from "@/lib/types";

async function findLoginUser(identifier: string) {
  const query = {
    where: {
      OR: [
        { username: { equals: identifier, mode: "insensitive" as const } },
        { email: identifier.toLowerCase() },
      ],
    },
  };
  try {
    return await prisma.user.findFirst(query);
  } catch (error) {
    if (isTransientDbError(error)) {
      // Retry once in case Neon serverless DB is waking up from idle suspend.
      await new Promise((r) => setTimeout(r, 350));
      return await prisma.user.findFirst(query);
    }
    throw error;
  }
}

export async function POST(req: NextRequest) {
  try {
    const input = loginSchema.parse(await req.json());
    const identifier = input.identifier.trim();

    const user = await findLoginUser(identifier);

    if (
      !user ||
      user.role !== input.role ||
      !(await verifyPassword(input.password, user.passwordHash))
    ) {
      throw new ApiError(401, "Invalid credentials or wrong role. Please try again.");
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;
    const userAgent = req.headers.get("user-agent") || null;

    // Atomic: update counters + write audit row in one transaction.
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), loginCount: { increment: 1 } },
      }),
      prisma.loginAudit.create({
        data: { userId: user.id, ipAddress, userAgent },
      }),
    ]);

    const payload: SessionPayload = {
      sub: user.id,
      role: user.role as SessionPayload["role"],
      username: user.username,
      name: user.name,
      mustChangePassword: user.mustChangePassword,
    };

    const response = NextResponse.json({
      ok: true,
      role: payload.role,
      name: user.name,
      mustChangePassword: user.mustChangePassword,
    });
    return await attachSessionCookie(response, payload);
  } catch (error) {
    return errorResponse(error);
  }
}
