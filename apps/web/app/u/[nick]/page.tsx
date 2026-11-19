import { prisma } from "@php-ex/db";
import { Flame } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const REASON_LABEL: Record<string, string> = {
  ac: "решено",
  hint: "подсказка",
  already_solved: "уже решено",
};

export default async function ProfilePage({ params }: { params: Promise<{ nick: string }> }) {
  const { nick } = await params;
  const user = await prisma.user.findUnique({ where: { nick }, include: { progress: true } });
  if (!user) notFound();

  const [tasks, events, acSubmissions] = await Promise.all([
    prisma.task.findMany({ orderBy: { id: "asc" }, include: { module: { select: { slug: true } } } }),
    prisma.ratingEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { task: { select: { title: true } } },
    }),
    prisma.submission.findMany({
      where: { userId: user.id, verdict: "AC" },
      orderBy: { createdAt: "asc" },
      include: { task: { select: { title: true } } },
    }),
  ]);

  const progress = new Map(user.progress.map((item) => [item.taskId, item.status]));
  const repeatIds = new Set<number>();
  const seen = new Set<number>();
  for (const submission of acSubmissions) {
    if (seen.has(submission.taskId)) repeatIds.add(submission.taskId);
    seen.add(submission.taskId);
  }

  const history = [
    ...events.map((event) => ({
      key: `event-${event.id}`,
      delta: event.delta,
      reason: REASON_LABEL[event.reason] ?? event.reason,
      task: event.task?.title ?? "—",
      date: event.createdAt.toISOString(),
    })),
    ...acSubmissions
      .filter((submission) => repeatIds.has(submission.taskId))
      .map((submission) => ({
        key: `repeat-${submission.id}`,
        delta: 0,
        reason: REASON_LABEL.already_solved,
        task: submission.task.title,
        date: submission.createdAt.toISOString(),
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const solvedCount = tasks.filter((task) => progress.get(task.id) === "solved").length;

  return (
    <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="meta">Профиль</div>
        <h1 style={{ fontSize: 28, marginBlock: "8px 6px" }}>{user.nick}</h1>
        <p className="meta">
          рейтинг {user.rating > 0 ? `+${user.rating}` : user.rating} · решено {solvedCount}/40
          <span className="sep">·</span>
          <span className="streak"><Flame aria-hidden="true" /> {user.streak} дней подряд</span>
        </p>

        <div className="panel-title" style={{ marginBlockStart: 22 }}>Карта решённого</div>
        <div className="map-grid" style={{ marginBlockStart: 10 }}>
          {tasks.map((task) => {
            const status = progress.get(task.id) ?? "new";
            return (
              <Link
                key={task.id}
                href={`/tasks/${task.id}`}
                className={`map-cell map-${status}`}
                title={`${task.id} · ${task.title} · ${status}`}
                aria-label={`Задача ${task.id}: ${task.title}, ${status}`}
              >
                <span className="mono">{task.id}</span>
              </Link>
            );
          })}
        </div>

        <div className="panel-title" style={{ marginBlockStart: 24 }}>История рейтинга</div>
        <div className="table-panel" style={{ marginBlockStart: 10 }}>
          <div className="table-scroll" role="region" aria-label="История рейтинга" tabIndex={0}>
            <table className="task-table">
              <caption className="sr-only">История изменений рейтинга</caption>
              <thead>
                <tr>
                  <th scope="col" style={{ width: 90 }}>Дельта</th>
                  <th scope="col" style={{ width: 130 }}>Причина</th>
                  <th scope="col">Задача</th>
                  <th scope="col" style={{ width: 130 }}>Дата</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr><td colSpan={4}>История пуста.</td></tr>
                ) : history.map((item) => (
                  <tr key={item.key}>
                    <td className={`num ${item.delta < 0 ? "negative" : item.delta > 0 ? "positive" : ""}`}>
                      {item.delta > 0 ? `+${item.delta}` : item.delta}
                    </td>
                    <td>{item.reason}</td>
                    <td>{item.task}</td>
                    <td className="num">{new Date(item.date).toLocaleDateString("ru-RU", { timeZone: "UTC" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <aside aria-label="Сводка профиля">
        <div className="card card-pad">
          <div className="sidebar-title">Прогресс</div>
          <ul className="sidebar-list">
            <li><span>Решено</span><span>{solvedCount}/40</span></li>
            <li><span>Рейтинг</span><span>{user.rating}</span></li>
            <li><span>Серия</span><span>{user.streak}</span></li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
