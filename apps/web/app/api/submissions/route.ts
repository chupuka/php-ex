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

function clientIpHash(request: Request): string {
  // Начало X-Forwarded-For контролируется клиентом: доверяем последнему хопу —
  // значению, дописанному нашим reverse-proxy. Фолбэки: x-real-ip → "local".
  const ip =
    request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  return createHash("sha256").update(ip).digest("hex");
}

/** Отклоняется, если promise не завершился за timeoutMs (например, Redis завис). */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`enqueue timed out after ${timeoutMs} ms`)), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}

const ENQUEUE_TIMEOUT_MS = 5_000;

/** Быстрый путь: одна незавершённая проверка на пользователя и задачу. Авторитетный recheck — в транзакции создания. */
async function hasPending(userId: number, taskId: number): Promise<boolean> {
  return (await prisma.submission.count({
    where: { userId, taskId, status: { in: ["queued", "running"] } },
  })) > 0;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  // Аудит-2: валидация тела до ensureGuest() — без неё каждый cookieless POST создаёт нового гостя (DB-spam).
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректное тело запроса" } }, { status: 400 });
  }
  const { task_id, code } = parsed.data;

  // Rate limit: по id для залогиненых, по hash XFF для анонимов (guest-id ротируется при удалении cookie).
  const limit = Number(process.env.SUBMISSION_RATE_LIMIT ?? 10);
  const rateLimitKey = user ? `u:${user.id}` : `ip:${clientIpHash(request)}`;
  if (!(await allow("submit", rateLimitKey, limit))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много отправок" } }, { status: 429 });
  }

  const actor = user ? { userId: user.id, isGuest: false } : await ensureGuest();
  const actorId = actor.userId;
  const isGuest = actor.isGuest;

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
  // Первая отправка создаёт progress (attempts=0) и растит started_count в одной транзакции;
  // attempts инкрементирует только judge при вердикте — иначе отправка учтётся дважды.
  // TOCTOU: count вне транзакции не защищает от параллельных отправок — advisory
  // xact lock по (пользователь, задача) сериализует recheck и create атомарно.
  const submission = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`submission:pending:${actorId}:${task_id}`}))::text`;
    const pending = (await tx.submission.count({
      where: { userId: actorId, taskId: task_id, status: { in: ["queued", "running"] } },
    })) > 0;
    if (pending) {
      return null;
    }
    const created = await tx.submission.create({
      data: { userId: actorId, taskId: task_id, code, codeHash, status: "queued" },
    });
    const progress = await tx.taskProgress.findUnique({
      where: { userId_taskId: { userId: actorId, taskId: task_id } },
    });
    if (!progress) {
      await tx.taskProgress.create({
        data: { userId: actorId, taskId: task_id, status: "in_progress", attempts: 0 },
      });
      await tx.task.update({ where: { id: task_id }, data: { startedCount: { increment: 1 } } });
    }
    return created;
  });

  if (submission === null) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "Проверка уже выполняется" } },
      { status: 409 },
    );
  }

  // Аудит: если add падает или виснет после коммита, строка остаётся queued и навсегда
  // закрывает hasPending (409). Короткий таймаут + компенсация в терминальный статус.
  try {
    await withTimeout(
      submissionsQueue.add(
        "judge",
        { submissionId: submission.id, cachedFrom: cached?.id ?? null },
        { attempts: 3, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: true },
      ),
      ENQUEUE_TIMEOUT_MS,
    );
  } catch (error) {
    console.error("ошибка постановки в очередь:", error);
    const compensated = await prisma.submission.updateMany({
      where: { id: submission.id, status: "queued" },
      data: {
        status: "done",
        verdict: "RE",
        message: "Очередь проверки недоступна",
        ratingDelta: 0,
        testResultsJson: [],
      },
    });
    if (compensated.count === 0) {
      // Строку уже взял judge (гонка с таймаутом) — проверка идёт, не сообщаем об ошибке.
      return NextResponse.json({ submission_id: submission.id, guest: isGuest }, { status: 202 });
    }
    return NextResponse.json(
      { error: { code: "ENQUEUE_FAILED", message: "Очередь проверки недоступна, попробуйте позже" } },
      { status: 503 },
    );
  }

  return NextResponse.json({
    submission_id: submission.id,
    cached: cached !== null,
    guest: isGuest,
    guestUsed: isGuest ? await guestAttemptedCount(actorId) : null,
    guestLimit: isGuest ? GUEST_FREE_LIMIT : null,
  }, { status: 202 });
}
