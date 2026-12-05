import Link from "next/link";
import { ActivityHeatmap } from "@/components/magic/activity-heatmap";
import { HomeCta } from "@/components/magic/home-progress";
import { HomeTasks } from "@/components/magic/home-tasks";
import { HeroCodePreview } from "@/components/magic/hero-code-preview";
import { OFFLINE_LEADERS, OFFLINE_TASKS } from "@/lib/offline";

/**
 * Главная полностью статична: данные из локального снимка, без серверных
 * запросов. Клиентские компоненты пробуют /api/* и при недоступности
 * остаются на локальных данных.
 */

/** Статический экспорт без бэкенда / NEXT_PUBLIC_STATIC_EXPORT. */
const STATIC_MODE =
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ||
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

function percent(solved: number, started: number) {
  return started > 0 ? Math.round((100 * solved) / started) : 0;
}

export default function HomePage() {
  const top = OFFLINE_LEADERS.slice(0, 5);
  const testCount = OFFLINE_TASKS.length * 6;

  return (
    <div className="home-tui">
      <div className="home-tui__inner">
        <div className="home-tui__status home-tui__meta">
          <span>
            PHP 8.6 · {OFFLINE_TASKS.length} задач · {testCount} тестов
            {STATIC_MODE ? " · Локальная песочница" : ""}
          </span>
        </div>

        <section className="home-tui__hero" aria-label="Начать обучение">
          <div className="home-tui__lead">
            <h1>Учись PHP, решая задачи</h1>
            <p>{OFFLINE_TASKS.length} задач с автопроверкой: пишешь функцию и получаешь вердикт за 2 секунды.</p>
            <div className="home-tui__actions">
              <HomeCta />
              <Link className="home-tui__btn" href="/track">Карта модулей</Link>
            </div>
          </div>
          <HeroCodePreview />
        </section>

        <div className="home-tui__content">
          <div className="home-tui__main">
            <HomeTasks tasks={OFFLINE_TASKS} limit={12} />
          </div>

          <aside className="home-tui__sidebar" aria-label="Прогресс и рейтинг">
            <section className="home-tui__block home-tui__progress" aria-label="Ваш прогресс">
              <div className="home-tui__block-head"><h2>Ваш прогресс</h2></div>
              <p className="home-tui__progress-num"><b>0</b><span>/ {OFFLINE_TASKS.length} решено</span></p>
              <div className="home-tui__meter" aria-hidden="true"><i style={{ width: "0%" }} /></div>
              <div className="home-tui__kv"><span>Пройдено</span><b>0 / {OFFLINE_TASKS.length}</b></div>
              <div className="home-tui__kv"><span>Рейтинг</span><b>—</b></div>
              <div className="home-tui__kv"><span>Место</span><b>—</b></div>
              <div className="home-tui__kv"><span>Решают в среднем</span><b>{percent(OFFLINE_TASKS.reduce((s, r) => s + r.solvedCount, 0), OFFLINE_TASKS.reduce((s, r) => s + r.startedCount, 0))}%</b></div>
              <ActivityHeatmap />
              {STATIC_MODE ? (
                <Link href="/u/guest" className="home-tui__local-badge">
                  Локальный режим · браузер
                </Link>
              ) : (
                <>
                  <Link className="home-tui__btn home-tui__btn--primary" href="/auth/login">Войти и сохранить прогресс</Link>
                  <p className="home-tui__hint">В статической версии прогресс хранится локально в браузере.</p>
                </>
              )}
            </section>

            <section className="home-tui__block home-tui__leaders" aria-label="Лидеры рейтинга">
              <div className="home-tui__block-head"><h2>Лидеры рейтинга</h2><Link href="/rating">Весь рейтинг →</Link></div>
              <ol className="home-tui__leaderlist">
                {top.map((row) => (
                  <li key={row.nick}>
                    <span className="home-tui__leaderplace">{String(row.place).padStart(2, "0")}</span>
                    <Link href={`/u/${row.nick}`} className="home-tui__leadernick">{row.nick}</Link>
                    <span className="home-tui__leaderrating">{row.rating > 0 ? `+${row.rating}` : row.rating}</span>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
