import { prisma } from "@php-ex/db";

/**
 * Переносит гостевые AC в новый аккаунт: task_progress, submissions, drafts,
 * theory_progress. Начисляет рейтинг только за задачи, которых у таргета ещё
 * не было (10 × сложность), с пометкой migratedFromGuest. Существующий
 * firstAcAt таргета не перезаписывается и не сбрасывается. Идемпотентно:
 * GuestMigration блокирует повторный перенос.
 */
export async function migrateGuest(guestId: number, targetUserId: number) {
  if (guestId === targetUserId) return { migrated: false, credited: 0, tasks: 0 };

  const already = await prisma.guestMigration.findUnique({ where: { guestUserId: guestId } });
  if (already) return { migrated: false, credited: 0, tasks: 0 };

  const guest = await prisma.user.findUnique({
    where: { id: guestId },
    select: { isGuest: true, guestToken: true },
  });
  if (!guest?.isGuest) return { migrated: false, credited: 0, tasks: 0 };

  const solved = await prisma.taskProgress.findMany({
    where: { userId: guestId, status: "solved" },
    include: { task: { select: { difficulty: true } } },
  });

  return prisma.$transaction(async (tx) => {
    // Повторная проверка внутри транзакции защищает от гонки двух логинов.
    const race = await tx.guestMigration.findUnique({ where: { guestUserId: guestId } });
    if (race) return { migrated: false, credited: 0, tasks: 0 };

    // MIGR-01: firstAcAt != null у таргета — тот же маркер первого AC, что и в
    // judge-воркере. Такие задачи уже засчитаны: без рейтинга и без перезаписи.
    const targetProgress = await tx.taskProgress.findMany({
      where: { userId: targetUserId, taskId: { in: solved.map((row) => row.taskId) } },
      select: { taskId: true, firstAcAt: true },
    });
    const alreadyAc = new Set(
      targetProgress.filter((row) => row.firstAcAt !== null).map((row) => row.taskId),
    );

    let credited = 0;
    const migrated = new Set<number>();
    for (const row of solved) {
      // Защита от двойного начисления одной задачи внутри переноса.
      if (migrated.has(row.taskId)) continue;
      migrated.add(row.taskId);

      await tx.taskProgress.upsert({
        where: { userId_taskId: { userId: targetUserId, taskId: row.taskId } },
        create: {
          userId: targetUserId,
          taskId: row.taskId,
          status: "solved",
          attempts: row.attempts,
          firstAcAt: row.firstAcAt ?? new Date(),
        },
        update: alreadyAc.has(row.taskId)
          ? { status: "solved" }
          : { status: "solved", firstAcAt: row.firstAcAt ?? new Date() },
      });

      if (alreadyAc.has(row.taskId)) continue;
      const delta = 10 * row.task.difficulty;
      await tx.ratingEvent.create({
        data: {
          userId: targetUserId,
          delta,
          reason: "ac",
          taskId: row.taskId,
          migratedFromGuest: true,
        },
      });
      credited += delta;
    }
    if (credited > 0) {
      await tx.user.update({ where: { id: targetUserId }, data: { rating: { increment: credited } } });
    }

    await tx.submission.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });
    await tx.draft.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });
    await tx.theoryProgress.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });

    await tx.guestMigration.create({
      data: { guestUserId: guestId, targetUserId },
    });
    await tx.user.update({
      where: { id: guestId },
      data: { guestToken: null, nick: `merged_guest_${guestId}` },
    });

    return { migrated: true, credited, tasks: migrated.size };
  });
}
