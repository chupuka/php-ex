import Link from "next/link";
import { HomeCta } from "@/components/magic/home-progress";
import { HomeTasks } from "@/components/magic/home-tasks";
import { HeroCodePreview } from "@/components/magic/hero-code-preview";
import { INDEX_TASKS } from "@/lib/catalog-index";

/**
 * Главная полностью статична: данные из локального снимка, без серверных
 * запросов. Клиентские компоненты пробуют /api/* и при недоступности
 * остаются на локальных данных.
 */

/** Статический экспорт без бэкенда / NEXT_PUBLIC_STATIC_EXPORT. */
const STATIC_MODE =
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ||
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

export default function HomePage() {
  const testCount = INDEX_TASKS.length * 6;

  return (
    <div className="home-tui">
      <div className="home-tui__inner">
        <div className="home-tui__status home-tui__meta">
          <span>
            PHP 8.6 · {INDEX_TASKS.length} задач · {testCount} тестов
            {STATIC_MODE ? " · Локальная песочница" : ""}
          </span>
        </div>

        <section className="home-tui__hero" aria-label="Начать обучение">
          <div className="home-tui__lead">
            <h1>Учись PHP, решая задачи</h1>
            <p>{INDEX_TASKS.length} задач с автопроверкой: пишешь функцию и получаешь вердикт за 2 секунды.</p>
            <div className="home-tui__actions">
              <HomeCta />
              <Link className="home-tui__btn" href="/tasks">Карта модулей</Link>
            </div>
          </div>
          <HeroCodePreview />
        </section>

        <div className="home-tui__content home-tui__content--wide">
          <div className="home-tui__main">
            <HomeTasks tasks={INDEX_TASKS} limit={12} />
          </div>
        </div>
      </div>
    </div>
  );
}
