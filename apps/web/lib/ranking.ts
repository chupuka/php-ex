import { prisma } from "@php-ex/db";
import { getCurrentUser } from "./auth";
import { OFFLINE_LEADERS, OFFLINE_TASKS } from "./static-store";
import { withDbDeadline } from "./db-guard";

export const RATING_PERIODS = ["all", "week"] as const;
export type RatingPeriod = (typeof RATING_PERIODS)[number];

export interface RankRow {
  place: number;
  userId: number;
  nick: string;
  solved: number;
  rating: number;
  lastAc: string | null;
}

/**
 * Единый расчёт рейтинга: используется /api/rating. place присваивается после
 * сортировки; top-50 отрезается только на выводе API. Если БД недоступна —
 * быстрый фоллбэк из локального снимка вместо 5-секундного ожидания таймаута.
 */
function offlineRanking(period: RatingPeriod) {
  const rows: RankRow[] = OFFLINE_LEADERS.map((row, index) => ({
    place: index + 1,
    userId: 0,
    nick: row.nick,
    solved: row.solved,
    rating: row.rating,
    lastAc: null,
  }));
  return { period, rows, me: null, total: rows.length, totalTasks: OFFLINE_TASKS.length };
}

export async function getRanking(period: RatingPeriod = "all") {
  return withDbDeadline(() => loadRanking(period), () => offlineRanking(period));
}

async function loadRanking(period: RatingPeriod) {
  const user = await getCurrentUser();
  const weekStart = Date.now() - 7 * 86_400_000;

  const users = await prisma.user.findMany({
    where: { isGuest: false },
    select: {
      id: true,
      nick: true,
      rating: true,
      lastAcDate: true,
      progress: { select: { status: true } },
      ratingEvents: { select: { delta: true, createdAt: true } },
    },
  });

  const rows: RankRow[] = users
    .map((entry) => ({
      place: 0,
      userId: entry.id,
      nick: entry.nick,
      solved: entry.progress.filter((item) => item.status === "solved").length,
      rating:
        period === "week"
          ? entry.ratingEvents
              .filter((event) => event.createdAt.getTime() >= weekStart)
              .reduce((sum, event) => sum + event.delta, 0)
          : entry.rating,
      lastAc: entry.lastAcDate?.toISOString() ?? null,
    }))
    .filter((row) => (period === "week" ? row.rating !== 0 : row.rating !== 0 || row.solved > 0))
    .sort((a, b) => b.rating - a.rating || a.nick.localeCompare(b.nick))
    .map((row, index) => ({ ...row, place: index + 1 }));

  const taskCount = await prisma.task.count();
  const me = user ? rows.find((row) => row.userId === user.id) ?? null : null;
  return { period, rows, me, total: rows.length, totalTasks: taskCount };
}
