/**
 * lib/db/prisma.ts
 *
 * Canonical database client singleton for backend services.
 * Must NEVER be imported by client components or shared packages.
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// In non-production/test environments, bind to TEST_DATABASE_URL if explicitly provided
const testDatasourceUrl =
  process.env.NODE_ENV !== "production" && process.env.TEST_DATABASE_URL
    ? process.env.TEST_DATABASE_URL
    : undefined;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: testDatasourceUrl ? { db: { url: testDatasourceUrl } } : undefined,
    log:
      process.env.PRISMA_LOG_QUERIES === "true"
        ? ["query", "error", "warn"]
        : ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
