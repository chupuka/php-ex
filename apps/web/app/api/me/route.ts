import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withDbDeadline } from "@/lib/db-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  // Выключенная БД в dev: быстрый 401 вместо 5-секундного ожидания Prisma.
  const user = await withDbDeadline(() => getCurrentUser(), () => null);
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });

  const [progress, events, repeatSubmissions] = await Promise.all([
    prisma.taskProgress.findMany({ where: { userId: user.id }, include: { task: { select: { id: true, moduleId: true } } } }),
    prisma.ratingEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { task: { select: { title: true } } } }),
    prisma.submission.findMany({
      where: { userId: user.id, verdict: "AC" },
      orderBy: { createdAt: "desc" },
      include: { task: { select: { title: true } } },
    }),
  ]);

  const repeatsByTask = new Map<number, number>();
  const repeatHistory = repeatSubmissions
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .flatMap((submission) => {
      const seen = repeatsByTask.get(submission.taskId) ?? 0;
      repeatsByTask.set(submission.taskId, seen + 1);
      return seen === 0
        ? []
        : [{
            delta: 0,
            reason: "already_solved",
            task: submission.task.title,
            date: submission.createdAt.toISOString(),
          }];
    });

  const history = [
    ...events.map((event) => ({
      delta: event.delta,
      reason: event.reason,
      migrated: event.migratedFromGuest,
      task: event.task?.title ?? null,
      date: event.createdAt.toISOString(),
    })),
    ...repeatHistory,
  ].sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({
    nick: user.nick,
    rating: user.rating,
    streak: user.streak,
    lastAc: user.lastAcDate?.toISOString() ?? null,
    solved: progress.filter((item) => item.status === "solved").length,
    progress: progress.map((item) => ({ id: item.task.id, moduleId: item.task.moduleId, status: item.status })),
    history,
  });
}
