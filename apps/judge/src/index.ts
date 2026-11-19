import { prisma } from "@php-ex/db";
import { nextStreak } from "@php-ex/shared";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import { judge, type JudgeOutcome } from "./runner";

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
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

    const progress = await prisma.taskProgress.findUnique({
      where: { userId_taskId: { userId: submission.userId, taskId: submission.taskId } },
    });
    // Гость видит полный вердикт, но не получает рейтинг и не попадает в лидеры.
    const isGuest = submission.user.isGuest;
    const firstAc = outcome.verdict === "AC" && !progress?.firstAcAt;
    const delta = firstAc && !isGuest ? 10 * submission.task.difficulty : 0;

    const streak = firstAc && !isGuest
      ? nextStreak(submission.user.lastAcDate, submission.user.streak)
      : submission.user.streak;

    await prisma.$transaction(async (tx) => {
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
          firstAcAt: firstAc ? new Date() : undefined,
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
worker.on("failed", (job, error) => console.error(`job ${job?.id} ошибка:`, error));

console.log("Judge worker готов: очередь submissions, Redis", process.env.REDIS_URL ?? "redis://localhost:6379");
