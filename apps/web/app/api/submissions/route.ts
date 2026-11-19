import { createHash } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { ensureGuest, GUEST_FREE_LIMIT, guestAttemptedCount } from "@/lib/guest";
import { submissionsQueue } from "@/lib/queue";
import { allow } from "@/lib/rate-limit";

const bodySchema = z.object({
  task_id: z.number().int().positive(),
  code: z.string().min(1).max(50_000),
});

/** Одна незавершённая проверка на пользователя и задачу: параллельные отправки запрещены. */
async function hasPending(userId: number, taskId: number): Promise<boolean> {
  return (await prisma.submission.count({
    where: { userId, taskId, status: { in: ["queued", "running"] } },
  })) > 0;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  const actor = user ? { userId: user.id, isGuest: false } : await ensureGuest();
  const actorId = actor.userId;
  const isGuest = actor.isGuest;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректное тело запроса" } }, { status: 400 });
  }
  const { task_id, code } = parsed.data;

  const limit = Number(process.env.SUBMISSION_RATE_LIMIT ?? 10);
  if (!(await allow("submit", String(actorId), limit))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много отправок" } }, { status: 429 });
  }

  const task = await prisma.task.findUnique({ where: { id: task_id }, select: { id: true } });
  if (!task) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Задача не найдена" } }, { status: 404 });

  if (isGuest) {
    const attempted = await guestAttemptedCount(actorId);
    const already = await prisma.submission.count({ where: { userId: actorId, taskId: task_id } });
    if (already === 0 && attempted >= GUEST_FREE_LIMIT) {
      return NextResponse.json({
        error: { code: "GUEST_LIMIT", message: "Решено 3 задачи бесплатно. Создайте аккаунт, чтобы сохранить прогресс и рейтинг." },
        guestLimit: GUEST_FREE_LIMIT,
      }, { status: 403 });
    }
  }

  if (await hasPending(actorId, task_id)) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "Проверка уже выполняется" } },
      { status: 409 },
    );
  }

  const codeHash = createHash("sha256").update(code).digest("hex");
  const cached = await prisma.submission.findFirst({
    where: { codeHash, taskId: task_id, status: "done" },
    orderBy: { createdAt: "desc" },
  });

  // Кэш экономит запуск judge, но не обходит начисление очков другому пользователю.
  // Первая отправка (attempts 0→1) и рост started_count идут в одной транзакции.
  const submission = await prisma.$transaction(async (tx) => {
    const created = await tx.submission.create({
      data: { userId: actorId, taskId: task_id, code, codeHash, status: "queued" },
    });
    const progress = await tx.taskProgress.findUnique({
      where: { userId_taskId: { userId: actorId, taskId: task_id } },
    });
    if (!progress) {
      await tx.taskProgress.create({
        data: { userId: actorId, taskId: task_id, status: "in_progress", attempts: 1 },
      });
      await tx.task.update({ where: { id: task_id }, data: { startedCount: { increment: 1 } } });
    }
    return created;
  });

  await submissionsQueue.add(
    "judge",
    { submissionId: submission.id, cachedFrom: cached?.id ?? null },
    { attempts: 3, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: true },
  );

  return NextResponse.json({
    submission_id: submission.id,
    cached: cached !== null,
    guest: isGuest,
    guestUsed: isGuest ? await guestAttemptedCount(actorId) : null,
    guestLimit: isGuest ? GUEST_FREE_LIMIT : null,
  }, { status: 202 });
}
