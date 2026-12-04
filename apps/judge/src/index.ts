import { prisma } from "@php-ex/db";
import { nextStreak } from "@php-ex/shared";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import { judge, type JudgeOutcome } from "./runner";

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

// Аудит-2 (MEDIUM): субмиты в "running" — при краше worker. При подъёме — помечаем done+RE.
await prisma.submission.updateMany({
  where: { status: "running" },
  data: { status: "done", verdict: "RE", message: "Judge перезапущен", ratingDelta: 0, testResultsJson: [] },
});

const worker = new Worker(
  "submissions",
  async (job) => {
    const submissionId = Number(job.data.submissionId);
    if (!Number.isInteger(submissionId)) return;

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        task: { include: { tests: { orderBy: { n: "asc" } } } },
        user: true,
      },
    });
    if (!submission || submission.status === "done") return;
    await prisma.submission.update({ where: { id: submissionId }, data: { status: "running" } });

    let outcome: JudgeOutcome | null = null;
    const cachedFrom = Number(job.data.cachedFrom ?? 0);
    if (cachedFrom) {
      const cached = await prisma.submission.findUnique({ where: { id: cachedFrom } });
      if (cached?.status === "done" && cached.verdict) {
        outcome = {
          verdict: cached.verdict as JudgeOutcome["verdict"],
          ms: cached.ms ?? 0,
          message: cached.message,
          tests: (cached.testResultsJson ?? []) as JudgeOutcome["tests"],
        };
      }
    }

    outcome ??= await judge({
      code: submission.code,
      entrypoint: submission.task.entrypoint,
      timeLimitMs: submission.task.timeLimitMs,
      memoryLimitMb: submission.task.memoryLimitMb,
      tests: submission.task.tests.map((test) => ({
        n: test.n,
        input: test.inputJson as unknown[],
        expected: test.expectedJson,
        is_open: test.isOpen,
      })),
    });

    // Аудит-2 (MEDIUM): double-AC race — progress перечитывается внутри транзакции;
    // для существующей строки — атомарный guard (updateMany c firstAcAt: null),
    // чтобы параллельные одновременные AC дали +rating и стрик только первому.
    // Гость видит полный вердикт, но не получает рейтинг и не попадает в лидеры.
    let firstAc = false;
    let delta = 0;
    let streak = submission.user.streak;
    await prisma.$transaction(async (tx) => {
      const isGuest = submission.user.isGuest;
      if (outcome.verdict === "AC") {
        const current = await tx.taskProgress.findUnique({
          where: { userId_taskId: { userId: submission.userId, taskId: submission.taskId } },
          select: { firstAcAt: true },
        });
        firstAc = !current?.firstAcAt;
        if (current) {
          firstAc = (await tx.taskProgress.updateMany({
            where: { userId: submission.userId, taskId: submission.taskId, firstAcAt: null },
            data: { firstAcAt: new Date() },
          })).count > 0;
        }
      }
      delta = firstAc && !isGuest ? 10 * submission.task.difficulty : 0;
      streak = firstAc && !isGuest
        ? nextStreak(submission.user.lastAcDate, submission.user.streak)
        : submission.user.streak;

      await tx.submission.update({
        where: { id: submissionId },
        data: {
          status: "done",
          verdict: outcome.verdict,
          ms: outcome.ms,
          ratingDelta: delta,
          message: outcome.message,
          testResultsJson: outcome.tests as never,
        },
      });
      await tx.user.update({
        where: { id: submission.userId },
        data: {
          rating: { increment: delta },
          streak,
          lastAcDate: firstAc ? new Date() : undefined,
        },
      });
      if (delta > 0) {
        await tx.ratingEvent.create({
          data: { userId: submission.userId, delta, reason: "ac", taskId: submission.taskId },
        });
      }
      await tx.taskProgress.upsert({
        where: { userId_taskId: { userId: submission.userId, taskId: submission.taskId } },
        create: {
          userId: submission.userId,
          taskId: submission.taskId,
          status: outcome.verdict === "AC" ? "solved" : "in_progress",
          attempts: 1,
          firstAcAt: firstAc ? new Date() : null,
        },
        update: {
          status: outcome.verdict === "AC" ? "solved" : "in_progress",
          attempts: { increment: 1 },
        },
      });
      if (firstAc) {
        await tx.task.update({
          where: { id: submission.taskId },
          data: { solvedCount: { increment: 1 } },
        });
      }
    });

    console.log(`submission ${submissionId}: ${outcome.verdict} (${outcome.ms} мс), rating +${delta}`);
  },
  { connection, concurrency: 2 },
);

worker.on("completed", (job) => console.log(`job ${job.id} завершён`));
worker.on("failed", async (job, error) => {
  console.error(`job ${job?.id} ошибка:`, error);
  if (!job) return;
  // Ретраит BullMQ (attempts в опциях задачи) — здесь ничего не пере-ставляем.
  // Не финальная попытка: не трогаем статус, чтобы не отменить будущий ретрай.
  if (job.attemptsStarted < (job.opts.attempts ?? 1)) return;
  const submissionId = Number(job.data.submissionId);
  if (!Number.isInteger(submissionId)) return;
  // Финальная попытка исчерпана: помечаем терминально, иначе строка навсегда
  // застревает в queued/running и блокирует повторные отправки (hasPending → 409).
  // Guard по статусу делает операцию идемпотентной и сохраняет уже готовые done-строки.
  try {
    await prisma.submission.updateMany({
      where: { id: submissionId, status: { in: ["queued", "running"] } },
      data: {
        status: "done",
        verdict: "RE",
        message: "Judge не смог обработать отправку",
        ratingDelta: 0,
        testResultsJson: [],
      },
    });
  } catch (markError) {
    console.error(`job ${job.id} не удалось пометить отправку ${submissionId} терминально:`, markError);
  }
});

console.log("Judge worker готов: очередь submissions, Redis", process.env.REDIS_URL ?? "redis://localhost:6379");
