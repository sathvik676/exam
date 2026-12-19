import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Accept both this app's naming (DATABASE_URL = pooled) and the raw Neon
// dashboard naming (DATABASE_URL_POOLED) so a pasted Neon env block just works.
const databaseUrl = process.env.DATABASE_URL || process.env.DATABASE_URL_POOLED;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
