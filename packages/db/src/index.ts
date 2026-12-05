export { Prisma, PrismaClient } from "@prisma/client";
export type * from "@prisma/client";

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * В dev без запущенной БД Prisma ждёт ~5 с на connect_timeout по умолчанию.
 * Сжимаем до 1 с, чтобы API-роуты и getRanking быстро отдавали fallback.
 */
function devDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "production" || !raw) return undefined;
  const url = new URL(raw);
  if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "1");
  return url.toString();
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(devDatabaseUrl() ? { datasources: { db: { url: devDatabaseUrl()! } } } : {}),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
