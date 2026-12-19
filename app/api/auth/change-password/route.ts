import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { changePasswordSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/password";
import { attachSessionCookie } from "@/lib/auth";
import { ApiError, errorResponse } from "@/lib/http";
import type { SessionPayload } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const input = changePasswordSchema.parse(await req.json());

    const user = await prisma.user.findUnique({ where: { id: session.sub } });
    if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new ApiError(400, "Your current password is incorrect.");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword), mustChangePassword: false },
    });

    const payload: SessionPayload = {
      sub: user.id,
      role: user.role as SessionPayload["role"],
      username: user.username,
      name: user.name,
      mustChangePassword: false,
    };

    return await attachSessionCookie(NextResponse.json({ ok: true }), payload);
  } catch (error) {
    return errorResponse(error);
  }
}
