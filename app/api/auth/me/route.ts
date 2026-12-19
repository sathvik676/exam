import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { clearSessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/http";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: {
        id: true,
        role: true,
        username: true,
        name: true,
        email: true,
        rollNumber: true,
        department: true,
        section: true,
        semester: true,
        mustChangePassword: true,
        lastLoginAt: true,
        loginCount: true,
      },
    });

    if (!user) {
      return clearSessionCookie(
        NextResponse.json({ authenticated: false }, { status: 401 }),
      );
    }

    return NextResponse.json({ authenticated: true, user });
  } catch (error) {
    return errorResponse(error);
  }
}
