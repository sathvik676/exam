import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { studentImportSchema, studentCreateSchema } from "@/lib/validation";
import { parseCsv, toCsv } from "@/lib/csv";
import { hashPassword, generateRandomPassword } from "@/lib/password";
import { ApiError, errorResponse } from "@/lib/http";

const { PrismaClientKnownRequestError } = Prisma;

export async function POST(req: NextRequest) {
  try {
    await requireRole("FACULTY");
    const { csv } = studentImportSchema.parse(await req.json());
    let rows;
    try {
      rows = parseCsv(csv);
    } catch (error) {
      throw new ApiError(400, (error as Error).message, "INVALID_CSV");
    }
    if (rows.length === 0) {
      throw new ApiError(400, "The CSV contains no student rows.", "INVALID_CSV");
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];
    const credentials: Array<Record<string, string>> = [];

    for (const [index, row] of rows.entries()) {
      const line = index + 2;
      const parsed = studentCreateSchema.safeParse({
        rollNumber: row.rollnumber,
        name: row.name,
        email: row.email,
        department: row.department,
        section: row.section,
        semester: row.semester,
      });

      if (!parsed.success) {
        skipped += 1;
        errors.push(`Line ${line}: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
        continue;
      }

      const data = parsed.data;
      const rollNumber = data.rollNumber.toUpperCase().trim();
      const email = data.email.toLowerCase().trim();

      try {
        const existing = await prisma.user.findFirst({
          where: { OR: [{ rollNumber }, { email }, { username: rollNumber }] },
          select: { id: true, role: true },
        });

        if (existing && existing.role !== "STUDENT") {
          skipped += 1;
          errors.push(`Line ${line}: ${rollNumber} belongs to a faculty account.`);
          continue;
        }

        const temporaryPassword = generateRandomPassword();

        await prisma.user.upsert({
          where: { rollNumber },
          create: {
            role: "STUDENT",
            rollNumber,
            username: rollNumber,
            email,
            name: data.name,
            department: data.department,
            section: data.section,
            semester: data.semester,
            passwordHash: await hashPassword(temporaryPassword),
            mustChangePassword: true,
          },
          update: {
            name: data.name,
            email,
            department: data.department,
            section: data.section,
            semester: data.semester,
          },
        });

        if (existing) {
          updated += 1;
        } else {
          created += 1;
          credentials.push({
            rollNumber,
            name: data.name,
            email,
            department: data.department,
            section: data.section,
            semester: data.semester,
            temporaryPassword,
          });
        }
      } catch (error) {
        skipped += 1;
        if (error instanceof PrismaClientKnownRequestError && error.code === "P2002") {
          errors.push(`Line ${line}: duplicate roll number or email.`);
        } else {
          errors.push(`Line ${line}: could not import this row.`);
        }
      }
    }

    return NextResponse.json({
      created,
      updated,
      skipped,
      errors,
      credentialsCsv: credentials.length ? toCsv(credentials) : "",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
