/**
 * Deduplication / data-integrity maintenance script.
 *
 * Finds duplicate users by rollNumber or email, keeps the most recently
 * created record, repoints dependent rows to the keeper, and deletes the rest.
 * Runs in DRY-RUN mode by default. Use --apply to actually mutate data.
 *
 *   npm run db:dedupe           # preview
 *   npm run db:dedupe -- --apply
 */
import { PrismaClient } from "@prisma/client";

// Maintenance uses the DIRECT (non-pooled) connection, like migrations.
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL } },
});
const APPLY = process.argv.includes("--apply");

type Field = "rollNumber" | "email";

async function dedupeBy(field: Field) {
  const groups = await prisma.user.groupBy({
    by: [field],
    where: { [field]: { not: null } } as never,
    having: { [field]: { _count: { gt: 1 } } } as never,
    _count: { _all: true },
  });

  for (const group of groups) {
    const value = group[field];
    if (!value) continue;

    const users = await prisma.user.findMany({
      where: { [field]: value } as never,
      orderBy: [{ createdAt: "desc" }, { updatedAt: "desc" }],
    });
    if (users.length < 2) continue;

    const keeper = users[0];
    const duplicates = users.slice(1);
    console.log(`\n[${field}] "${value}" -> ${users.length} records; keeping ${keeper.id} (${keeper.username})`);
    duplicates.forEach((d) => console.log(`   removing ${d.id} (${d.username}, created ${d.createdAt.toISOString()})`));

    if (!APPLY) continue;

    await prisma.$transaction(async (tx) => {
      for (const dup of duplicates) {
        const submissions = await tx.examSubmission.findMany({ where: { studentId: dup.id } });
        for (const sub of submissions) {
          const existing = await tx.examSubmission.findUnique({
            where: { examId_studentId: { examId: sub.examId, studentId: keeper.id } },
          });
          if (existing) {
            // The keeper already has a submission for this exam — drop the duplicate.
            await tx.examSubmission.delete({ where: { id: sub.id } });
          } else {
            await tx.examSubmission.update({
              where: { id: sub.id },
              data: { studentId: keeper.id },
            });
          }
        }

        await tx.loginAudit.updateMany({
          where: { userId: dup.id },
          data: { userId: keeper.id },
        });
        await tx.exam.updateMany({
          where: { createdById: dup.id },
          data: { createdById: keeper.id },
        });
        await tx.user.delete({ where: { id: dup.id } });
      }

      await tx.user.update({
        where: { id: keeper.id },
        data: { [field]: value } as never,
      });
    });
  }
}

async function verify() {
  const byRoll = await prisma.user.groupBy({
    by: ["rollNumber"],
    where: { rollNumber: { not: null } },
    having: { rollNumber: { _count: { gt: 1 } } },
  });
  const byEmail = await prisma.user.groupBy({
    by: ["email"],
    having: { email: { _count: { gt: 1 } } },
  });
  console.log(`\nRemaining duplicate rollNumber groups: ${byRoll.length}`);
  console.log(`Remaining duplicate email groups: ${byEmail.length}`);
}

async function main() {
  console.log(APPLY ? "Running in APPLY mode." : "Running in DRY-RUN mode (pass --apply to write changes).");
  await dedupeBy("rollNumber");
  await dedupeBy("email");
  await verify();
  console.log(APPLY ? "\nDeduplication finished." : "\nDry run finished — no changes were made.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
