import { NextResponse } from "next/server";
import { prisma } from "@php-ex/db";
import { getCurrentUser } from "@/lib/auth";
import { withDbDeadline } from "@/lib/db-guard";

/**
 * Только прогресс конкретного пользователя — один лёгкий запрос к БД.
 * Справочник задач/модулей клиент берёт из static-снимка и не трогает БД.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await withDbDeadline(() => getCurrentUser(), () => null);
  if (!user) return NextResponse.json({ tasks: {}, theory: {}, anonymous: true });

  const [taskProgress, theoryProgress] = await Promise.all([
    prisma.taskProgress.findMany({
      where: { userId: user.id },
      select: { taskId: true, status: true },
    }),
    prisma.theoryProgress.findMany({
      where: { userId: user.id, solvedAt: { not: null } },
      select: { screenId: true, code: true },
    }),
  ]);

  const tasks: Record<number, string> = {};
  for (const row of taskProgress) tasks[row.taskId] = row.status;

  const theory: Record<number, string> = {};
  for (const row of theoryProgress) {
    if (row.code) theory[row.screenId] = row.code;
  }

  return NextResponse.json(
    { tasks, theory, anonymous: false },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
