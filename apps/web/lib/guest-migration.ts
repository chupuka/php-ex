import { prisma } from "@php-ex/db";

/**
 * Переносит гостевые AC в новый аккаунт: task_progress, submissions, drafts,
 * theory_progress. Начисляет рейтинг за первые AC (10 × сложность) с пометкой
 * migratedFromGuest. Идемпотентно: GuestMigration блокирует повторный перенос.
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

    for (const row of solved) {
      await tx.taskProgress.upsert({
        where: { userId_taskId: { userId: targetUserId, taskId: row.taskId } },
        create: {
          userId: targetUserId,
          taskId: row.taskId,
          status: "solved",
          attempts: row.attempts,
          firstAcAt: row.firstAcAt ?? new Date(),
        },
        update: { status: "solved", firstAcAt: row.firstAcAt ?? new Date() },
      });
    }
    await tx.submission.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });
    await tx.draft.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });
    await tx.theoryProgress.updateMany({ where: { userId: guestId }, data: { userId: targetUserId } });

    let credited = 0;
    for (const row of solved) {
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

    await tx.guestMigration.create({
      data: { guestUserId: guestId, targetUserId },
    });
    await tx.user.update({
      where: { id: guestId },
      data: { guestToken: null, nick: `merged_guest_${guestId}` },
    });

    return { migrated: true, credited, tasks: solved.length };
  });
}
