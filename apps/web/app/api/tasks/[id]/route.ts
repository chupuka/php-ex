import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withDbDeadline } from "@/lib/db-guard";
import { serializeTestsForClient } from "@/lib/serialize-task";

export const dynamic = "force-dynamic";

/**
 * GET /api/tasks/:id — задача без скрытых тестов (только open + `n`/`is_open` у скрытых), черновик, купленные подсказки.
 * Доступна аутентифицированным/гостям — полный REST-маршрут (PRD §9).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const taskId = Number((await params).id);
  if (!Number.isInteger(taskId) || taskId < 1) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ID" } }, { status: 400 });
  }

  const task = await withDbDeadline(
    () => prisma.task.findUnique({
      where: { id: taskId },
      include: { module: true, tests: { orderBy: { n: "asc" } }, hints: { orderBy: { level: "asc" } } },
    }),
    () => null,
  );
  if (!task) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Задача не найдена" } }, { status: 404 });
  }

  const user = await getCurrentUser();
  const draft = user
    ? await withDbDeadline(
        () => prisma.draft.findUnique({ where: { userId_taskId: { userId: user.id, taskId } }, select: { code: true } }),
        () => null,
      )
    : null;
  const purchasedHints = user
    ? new Set(
        (await withDbDeadline(
          () => prisma.hintPurchase.findMany({ where: { userId: user.id, hintId: { in: task.hints.map((h) => h.id) } } }),
          () => [] as { hintId: number }[],
        )).map((p) => p.hintId),
      )
    : new Set<number>();
  const progress = user
    ? await withDbDeadline(
        () => prisma.taskProgress.findUnique({ where: { userId_taskId: { userId: user.id, taskId } } }),
        () => null,
      )
    : null;

  return NextResponse.json({
    id: task.id,
    title: task.title,
    module: task.module.slug,
    difficulty: task.difficulty,
    timeLimitMs: task.timeLimitMs,
    memoryLimitMb: task.memoryLimitMb,
    startedCount: task.startedCount,
    solvedCount: task.solvedCount,
    signature: task.signature,
    template: task.template,
    entrypoint: task.entrypoint,
    // Скрытые тесты не уходят: у них только `n`/`is_open`; открытые несут `input`+`expected`.
    tests: serializeTestsForClient(task.tests),
    hints: task.hints.map((h) => ({ level: h.level, cost: h.cost, purchased: user ? purchasedHints.has(h.id) : false })),
    draft: draft?.code ?? null,
    solved: progress?.firstAcAt != null,
  });
}
