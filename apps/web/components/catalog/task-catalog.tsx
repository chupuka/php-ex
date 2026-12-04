"use client";

import { Check, CircleDashed, Clock, Star } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface Item {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solved_percent: number;
  status: "new" | "in_progress" | "solved";
}

const MODULES = ["M0", "M1", "M2", "M3", "M4", "M5", "M6", "M7"];
const STATUS_ICON = {
  new: <CircleDashed aria-label="не начата" />,
  in_progress: <Clock aria-label="в процессе" />,
  solved: <Check aria-label="решена" />,
};

function ElephantSketch() {
  return (
    <svg viewBox="0 0 220 140" width="220" height="140" role="img" aria-label="Слон elePHPant в виде контура">
      <g fill="none" stroke="var(--pencil-soft)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 96 q-4 -42 40 -46 q26 -3 48 12 q18 12 38 6 q18 -5 24 10 q5 14 -10 20 q-10 4 -18 -4" />
        <path d="M78 50 q14 -18 34 -8 q10 5 12 16" />
        <path d="M58 96 l-6 24 q-1 8 8 8 q8 0 9 -8 l4 -20" />
        <path d="M96 100 l-2 22 q0 6 8 6 q7 0 8 -6 l2 -20" />
        <path d="M148 92 q14 -8 22 4 q5 8 -4 14 q-8 5 -16 -2" />
        <path d="M186 76 q10 -12 16 -2 q4 8 -6 14" />
      </g>
      <circle cx="166" cy="78" r="2" fill="var(--pencil-soft)" />
    </svg>
  );
}

export function TaskCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState<number | null>(null);

  const module = searchParams.get("module") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  const status = searchParams.get("status") ?? "";
  const sort = searchParams.get("sort") ?? "number";
  const order = searchParams.get("order") ?? "asc";

  useEffect(() => {
    let active = true;
    const load = async () => {
      const response = await fetch(`/api/tasks?${searchParams.toString()}`, { cache: "no-store" });
      if (!response.ok || !active) return;
      const body = (await response.json()) as { items: Item[]; total: number };
      setItems(body.items);
      setTotal(body.total);
    };
    void load();
    return () => { active = false; };
  }, [searchParams]);

  const setParam = useCallback((key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `/tasks?${query}` : "/tasks", { scroll: false });
  }, [router, searchParams]);

  const reset = () => router.replace("/tasks", { scroll: false });

  return (
    <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="sheet">
          <div className="sheet-body">
            <h2>Задачи</h2>
            <p className="sheet-sub">Нумерация стабильна. Фильтры и сортировка сохраняются в адресе.</p>
            <div className="sheet-meta" style={{ marginBlock: "6px 0" }}>
              Каталог · {total ?? items.length} задач
              <span className="legend" aria-label="Обозначения статусов">
                <span><CircleDashed aria-hidden="true" /> не начата</span>
                <span><Clock aria-hidden="true" /> в процессе</span>
                <span><Check aria-hidden="true" /> решена</span>
              </span>
            </div>

            <details className="filter-drawer">
              <summary className="btn btn-outline filter-toggle">Фильтры</summary>
              <div className="filters">
              <label>
                <span className="panel-title">Модуль</span>
                <select value={module} onChange={(event) => setParam("module", event.target.value)}>
                  <option value="">все</option>
                  {MODULES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span className="panel-title">Сложность</span>
                <select value={difficulty} onChange={(event) => setParam("difficulty", event.target.value)}>
                  <option value="">любая</option>
                  {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>
                <span className="panel-title">Статус</span>
                <select value={status} onChange={(event) => setParam("status", event.target.value)}>
                  <option value="">любой</option>
                  <option value="new">не начата</option>
                  <option value="in_progress">в процессе</option>
                  <option value="solved">решена</option>
                </select>
              </label>
              <label>
                <span className="panel-title">Сортировка</span>
                <select value={sort} onChange={(event) => setParam("sort", event.target.value)}>
                  <option value="number">номер</option>
                  <option value="difficulty">сложность</option>
                  <option value="solved_percent">решено %</option>
                </select>
              </label>
              <button type="button" className="btn btn-outline" onClick={() => setParam("order", order === "asc" ? "desc" : "asc")}>
                {order === "asc" ? "по возрастанию" : "по убыванию"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={reset}>Сбросить</button>
              </div>
            </details>

            {items.length === 0 ? (
              <div className="sheet-body empty-state" style={{ marginBlockStart: 16 }}>
                <ElephantSketch />
                <p>Ничего не найдено. Сбросьте фильтры.</p>
                <button type="button" className="btn btn-primary" onClick={reset}>Сбросить фильтры</button>
              </div>
            ) : (
              <div className="sheet" style={{ marginBlockStart: 16 }}>
                <div className="table-scroll" role="region" aria-label="Каталог задач" tabIndex={0}>
                  <table className="task-table">
                    <caption className="sr-only">Каталог задач</caption>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: 56 }}>№</th>
                        <th scope="col">Задача</th>
                        <th scope="col" style={{ width: 80 }}>Модуль</th>
                        <th scope="col" style={{ width: 96 }}>Сложн.</th>
                        <th scope="col" style={{ width: 96 }}>Решено</th>
                        <th scope="col" style={{ width: 110 }}>Статус</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="num">{item.id}</td>
                          <td><Link className="row-link" href={`/tasks/${item.id}`}>{item.title}</Link></td>
                          <td className="num">{item.module}</td>
                          <td>
                            <span className="stars-inline" aria-label={`Сложность ${item.difficulty} из 5`}>
                              <Star aria-hidden="true" /><span className="mono">{item.difficulty}</span>
                            </span>
                          </td>
                          <td className="pct">{item.solved_percent}%</td>
                          <td>
                            <span className={`status-icon status-${item.status}`}>
                              {STATUS_ICON[item.status]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
