import { prisma } from "@php-ex/db";
import { Check, Flame, Lock, Star } from "lucide-react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getRanking } from "@/lib/ranking";

export const dynamic = "force-dynamic";

type ModuleStatus = "solved" | "current" | "ahead";

interface ModuleView {
  slug: string;
  title: string;
  ord: number;
  total: number;
  solved: number;
  difficulty: number;
  status: ModuleStatus;
}

export default async function TrackPage() {
  const [modules, user] = await Promise.all([
    prisma.module.findMany({
      orderBy: { ord: "asc" },
      include: {
        tasks: {
          orderBy: { id: "asc" },
          select: { id: true, difficulty: true },
        },
      },
    }),
    getCurrentUser(),
  ]);

  const progress = user
    ? await prisma.taskProgress.findMany({
        where: { userId: user.id, status: "solved" },
        select: { taskId: true },
      })
    : [];
  const solvedIds = new Set(progress.map((item) => item.taskId));

  const views: ModuleView[] = modules
    .filter((module) => module.tasks.length > 0)
    .map((module) => {
      const solved = module.tasks.filter((task) => solvedIds.has(task.id)).length;
      return {
        slug: module.slug,
        title: module.title,
        ord: module.ord,
        total: module.tasks.length,
        solved,
        difficulty: Math.max(...module.tasks.map((task) => task.difficulty)),
        status: "ahead" as ModuleStatus,
      };
    });

  // Статусы: solved = все задачи модуля с AC; current = первый модуль с нерешёнными.
  let currentAssigned = false;
  for (const view of views) {
    if (view.solved === view.total) {
      view.status = "solved";
    } else if (!currentAssigned) {
      view.status = "current";
      currentAssigned = true;
    } else {
      view.status = "ahead";
    }
  }

  const totalSolved = views.reduce((sum, view) => sum + view.solved, 0);
  const ranking = await getRanking("all");
  const myPlace = ranking.me?.place ?? null;
  const myRating = user?.rating ?? 0;
  const myStreak = user?.streak ?? 0;

  return (
    <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="meta">Карта модулей · путь M0 → M7</div>
        <h1 style={{ fontSize: 28, marginBlock: "8px 6px" }}>Путь по модулям</h1>
        <p className="lead">
          Все задачи доступны сразу. Статус показывает прогресс, а не запрет доступа.
        </p>

        <ol className="track-path" aria-label="Модули по порядку">
          {views.map((view) => (
            <li key={view.slug} className={`track-node track-${view.status}`}>
              <Link
                href={`/tasks?module=${view.slug}`}
                className="track-link"
              >
                <span className="track-badge" aria-hidden="true">
                  {view.status === "solved" ? (
                    <Check />
                  ) : (
                    <span className="track-badge-inner">
                      {view.status === "ahead" ? <Lock className="track-lock" /> : null}
                      <span className="mono">{view.slug}</span>
                    </span>
                  )}
                </span>
                <span className="track-body">
                  <span className="track-title">
                    {view.slug} · {view.title}
                    {view.status === "current" ? <span className="track-label">текущий</span> : null}
                  </span>
                  <span className="track-meta">
                    <span className="mono">{view.solved}/{view.total}</span>
                    <span className="sep">·</span>
                    <span className="sr-only">решено {view.solved} из {view.total}</span>
                    <span className="stars-inline" aria-label={`Сложность до ${view.difficulty} из 5`}>
                      <Star aria-hidden="true" /><span className="mono">{view.difficulty}</span>
                    </span>
                    {view.status === "ahead" ? (
                      <><span className="sep">·</span><span>не пройден</span></>
                    ) : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <aside aria-label="Сводка прогресса">
        <div className="card card-pad">
          <div className="sidebar-title">Ваш прогресс</div>
          <ul className="sidebar-list">
            <li><span>Решено</span><span>{totalSolved}/40</span></li>
            <li><span>Рейтинг</span><span>{myRating > 0 ? `+${myRating}` : myRating}</span></li>
            <li>
              <span><Flame aria-hidden="true" className="streak-icon" /> Серия</span>
              <span>{myStreak}</span>
            </li>
            <li><span>Место</span><span>{myPlace ? `#${myPlace}` : "—"}</span></li>
          </ul>
          <Link className="btn btn-outline" href="/rating" style={{ marginBlockStart: 12, inlineSize: "100%" }}>
            Весь рейтинг
          </Link>
          {!user ? <p className="meta" style={{ marginBlockStart: 10 }}>Войдите, чтобы видеть свой прогресс.</p> : null}
        </div>
      </aside>
    </div>
  );
}
