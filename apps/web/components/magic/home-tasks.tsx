"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { IndexTask } from "@/lib/catalog-index";

/** Быстрые фильтры по сложности. Базовые — уровень 1, средние — 3, продвинутые — 4–5. */
type FilterId = "all" | "basic" | "medium" | "advanced";

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: "all", label: "Все" },
  { id: "basic", label: "Базовые" },
  { id: "medium", label: "Средние" },
  { id: "advanced", label: "Продвинутые" },
];

function matchesFilter(difficulty: number, filter: FilterId): boolean {
  // «Базовые» должны отличаться от «Все»: первые 12 задач каталога имеют
  // сложность 1–2, поэтому фильтр <=2 давал тот же список. Берём уровень 1.
  if (filter === "basic") return difficulty === 1;
  if (filter === "medium") return difficulty === 3;
  if (filter === "advanced") return difficulty >= 4;
  return true;
}

function percent(solved: number, started: number) {
  return started > 0 ? Math.round((100 * solved) / started) : 0;
}

/** Компактные точки сложности: ●○○○○ + aria-label, без повторяющегося текста. */
function DifficultyDots({ level }: { level: number }) {
  const clamped = Math.max(1, Math.min(5, Math.round(level)));
  return (
    <span
      className="home-tui__difficulty home-tui__dots"
      role="img"
      aria-label={`Сложность ${clamped} из 5`}
      title={`Сложность ${clamped} из 5`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span className={`home-tui__pip${i < clamped ? " is-on" : ""}`} key={i} aria-hidden="true" />
      ))}
    </span>
  );
}

export function HomeTasks({ tasks, limit = 12 }: { tasks: readonly IndexTask[]; limit?: number }) {
  const [filter, setFilter] = useState<FilterId>("all");

  const rows = useMemo(() => {
    return tasks.filter((row) => matchesFilter(row.difficulty, filter)).slice(0, limit);
  }, [tasks, filter, limit]);

  return (
    <section className="home-tui__block home-tui__tasks" aria-label="Первые задачи">
      <div className="home-tui__block-head">
        <h2>Первые задачи</h2>
        <Link href="/tasks">Все задачи</Link>
      </div>

      <div className="home-tui__filters" role="tablist" aria-label="Фильтр по сложности">
        {FILTERS.map((item) => {
          const selected = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`home-tui__filter${selected ? " is-active" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="home-tui__table-wrap" role="region" aria-label="Первые задачи курса" tabIndex={0}>
        <table className="home-tui__table">
          <caption className="nx-sr-only">Первые задачи курса PHP</caption>
          <thead>
            <tr>
              <th scope="col">№</th>
              <th scope="col">Задача</th>
              <th scope="col">Модуль</th>
              <th scope="col">Сложн.</th>
              <th scope="col" className="home-tui__right">Решаемость</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const solved = percent(row.solvedCount, row.startedCount);
              return (
                <tr key={row.id}>
                  <td className="home-tui__num" data-label="№">{String(row.id).padStart(2, "0")}</td>
                  <td className="home-tui__title" data-label="Задача"><Link href={`/tasks/${row.id}`}>{row.title}</Link></td>
                  <td className="home-tui__mono" data-label="Модуль">{row.module}</td>
                  <td data-label="Сложн."><DifficultyDots level={row.difficulty} /></td>
                  <td className="home-tui__mono home-tui__right home-tui__pct" data-label="Решаемость" data-high={solved >= 70} data-zero={solved === 0}>
                    <span className="home-tui__pbar" aria-hidden="true"><i style={{ width: `${solved}%` }} /></span>{solved}%
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="home-tui__empty">Нет задач в этой категории.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
