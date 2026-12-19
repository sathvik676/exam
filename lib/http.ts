import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { Prisma } from "@prisma/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function requireUuid(id: string, label = "record"): string {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ApiError(400, `Invalid ${label} id.`, "INVALID_ID");
  }
  return id;
}

export function isTransientDbError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P1001" || error.code === "P1008" || error.code === "P1017";
  }
  return false;
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    const firstMessage = error.issues[0]?.message || "Please check the submitted information.";
    return NextResponse.json(
      { error: firstMessage, details: error.flatten() },
      { status: 400 },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NextResponse.json(
      { error: "A record with these details already exists.", code: "P2002" },
      { status: 409 },
    );
  }
  if (isTransientDbError(error)) {
    console.error("[DB CONNECTION ERROR]", error);
    return NextResponse.json(
      { error: "Database connection is waking up. Please try again in a moment." },
      { status: 503 },
    );
  }
  console.error("[API ERROR]", error);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
