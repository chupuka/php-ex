"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Filter, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { getCatalog, getMyProgress, type CatalogTask } from "@/lib/api";

type Status = "new" | "in_progress" | "solved";

interface Item extends CatalogTask {
  solved_percent: number;
  status: Status;
}

const MODULES = ["M0", "M1", "M2", "M3", "M4", "M5", "M6", "M7"];
const DIFFICULTIES = [1, 2, 3, 4, 5];
const STATUSES = [
  { value: "", label: "Любой", dot: "nx-dot-muted" },
  { value: "new", label: "Не начата", dot: "nx-dot-gray" },
  { value: "in_progress", label: "В процессе", dot: "nx-dot-mint" },
  { value: "solved", label: "Решена", dot: "nx-dot-green" },
];

function percentSolved(solved: number, started: number): number {
  return started > 0 ? Math.round((100 * solved) / started) : 0;
}

/** Однострочное описание с парсингом `...` в <code class="inline-code">. */
function renderInlineCode(text: string): ReactNode[] {
  const parts = (text ?? "").split(/(`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.length > 1 && part.startsWith("`") && part.endsWith("`")) {
      return <code key={index} className="inline-code">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function StarPips({ level }: { level: number }) {
  const clamped = Math.max(1, Math.min(5, Math.round(level)));
  return (
    <span className="nx-stars" role="img" aria-label={`Сложность ${clamped} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`nx-star ${i <= clamped ? "on" : ""}`} aria-hidden="true" />)}
    </span>
  );
}

export function NxTasks({ embedded = false }: { embedded?: boolean } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const module = searchParams.get("module") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  const status = searchParams.get("status") ?? "";
  // Параметры сортировки читаются напрямую из URL: прямой переход
  // /tasks?view=list&sort=difficulty должен сразу выстроить задачи по сложности,
  // а не в порядке по умолчанию (см. регрессионный тест в e2e/catalog.spec.ts).
  const sortParam = searchParams.get("sort");
  const sort = sortParam === "difficulty" || sortParam === "solved_percent" ? sortParam : "number";
  const order = searchParams.get("order") === "desc" ? "desc" : "asc";
  const search = searchParams.get("q") ?? "";

  useEffect(() => {
    let active = true;
    setError(false);

    setLoading(true);

    // Справочник (100 задач) из static-снимка: мгновенно, без БД.
    // Прогресс конкретного пользователя — отдельным лёгким запросом.
    const progress = getMyProgress().catch(() => ({ tasks: {} as Record<number, string>, theory: {} as Record<number, string>, anonymous: true }));
    const catalog = getCatalog();

    Promise.all([catalog, progress])
      .then(([data, personal]) => {
        if (!active || !Array.isArray(data.tasks)) return;
        const statusMap = personal.tasks ?? {};
        const merged: Item[] = data.tasks.map((task) => ({
          ...task,
          status: (statusMap[task.id] as Status) ?? "new",
          solved_percent:
            task.solved_percent ??
            percentSolved(task.solvedCount ?? 0, task.startedCount ?? 0),
        }));
        setItems(merged);
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [reload]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    let result = items.filter((item) => {
      if (module && item.module !== module) return false;
      if (difficulty && item.difficulty !== Number(difficulty)) return false;
      if (status && item.status !== status) return false;
      if (term && !(`${item.title} ${item.description}`.toLowerCase().includes(term))) return false;
      return true;
    });
    // Сортировка применяется каждый раз, когда меняются данные ИЛИ параметры
    // URL. Это гарантирует, что прямой переход по /tasks?sort=difficulty
    // отсортирует список сразу после загрузки справочника, без дополнительного
    // клика по кнопке порядка.
    const factor = order === "desc" ? -1 : 1;
    result = [...result].sort((a, b) => {
      if (sort === "difficulty") return (a.difficulty - b.difficulty || a.id - b.id) * factor;
      if (sort === "solved_percent") return (a.solved_percent - b.solved_percent || a.id - b.id) * factor;
      return (a.id - b.id) * factor;
    });
    return result;
  }, [items, module, difficulty, status, search, sort, order]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(key, value); else next.delete(key);
    const query = next.toString();
    router.replace(query ? `/tasks?${query}` : "/tasks", { scroll: false });
  };
  /**
   * Кнопка порядка: number → difficulty(asc) → difficulty(desc) → number.
   * Направление хранится в `order`, поэтому сортировка по сложности
   * действительно перестраивает список в обе стороны.
   */
  const toggleSort = () => {
    const next = new URLSearchParams(searchParams.toString());
    if (sort !== "difficulty") {
      next.set("sort", "difficulty");
      next.delete("order");
    } else if (order !== "desc") {
      next.set("sort", "difficulty");
      next.set("order", "desc");
    } else {
      next.delete("sort");
      next.delete("order");
    }
    const query = next.toString();
    router.replace(query ? `/tasks?${query}` : "/tasks", { scroll: false });
  };
  const clear = () => router.replace("/tasks", { scroll: false });

  const STATUS_LABEL: Record<Status, string> = { new: "Новая", in_progress: "В процессе", solved: "Решена" };

  const body = (
        <div className="nx-paper nx-tasks-paper nx-spotlight-card">
          <div className="nx-tasks-top">
            <div className="nx-tasks-head">
              <label className="nx-search">
                <Search size={14} />
                <input type="search" value={search} onChange={(e) => setParam("q", e.target.value)} placeholder="Название задачи…" aria-label="Поиск по названию" />
                {search ? <button type="button" aria-label="Сбросить поиск" onClick={() => setParam("q", "")}><X size={13} /></button> : null}
              </label>
              <div className="nx-filters">
                <select aria-label="Модуль" value={module} onChange={(e) => setParam("module", e.target.value)}>
                  <option value="">Все модули</option>
                  {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <select aria-label="Сложность" value={difficulty} onChange={(e) => setParam("difficulty", e.target.value)}>
                  <option value="">Любая</option>
                  {DIFFICULTIES.map((d) => <option key={d} value={d}>Сложность {d}</option>)}
                </select>
                <select aria-label="Статус" value={status} onChange={(e) => setParam("status", e.target.value)}>
                  {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <button type="button" className="nx-btn nx-icon-btn" aria-label="Переключить порядок" title={sort === "difficulty" ? (order === "desc" ? "Сложность: по убыванию" : "Сложность: по возрастанию") : "Сортировать по сложности"} onClick={toggleSort}>
                  {sort === "difficulty" && order === "desc" ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
                </button>
                {(module || difficulty || status) && (
                  <button type="button" className="nx-btn nx-icon-btn nx-danger" aria-label="Сбросить фильтры" onClick={clear}><Filter size={15} /></button>
                )}
              </div>
            </div>
            <div className="nx-paper-head nx-tasks-filter-head">
              <span className="nx-paper-head-label">Фильтры и поиск</span>
              <span className="nx-hint">Справочник из кэша · прогресс подгружается отдельно</span>
            </div>
          </div>

          {error ? (
            <div className="nx-empty">
              <Search size={18} />
              <p>Не удалось загрузить задачи.</p>
              <button type="button" className="nx-btn nx-btn-primary" onClick={() => setReload((k) => k + 1)}>Повторить</button>
            </div>
          ) : loading ? (
            <div className="nx-skeleton-grid" aria-hidden="true"><div /><div /><div /></div>
          ) : rows.length === 0 ? (
            <div className="nx-empty">
              <Search size={18} />
              <p>Ничего не найдено по вашим фильтрам.</p>
              <button type="button" className="nx-btn nx-btn-primary" onClick={clear}>Сбросить фильтры</button>
            </div>
          ) : (
            <div className="nx-table-scroll" role="region" aria-labelledby="nx-tasks-caption" tabIndex={0}>
              <table className="nx-table">
                <caption className="nx-sr-only" id="nx-tasks-caption">Каталог задач ({rows.length})</caption>
                <thead>
                  <tr>
                    <th className="nx-th-num">№</th>
                    <th className="nx-th">Задача</th>
                    <th className="nx-th-sm">Модуль</th>
                    <th className="nx-th-sm">Сложн.</th>
                    <th className="nx-th-sm">Решаемость</th>
                    <th className="nx-th-sm">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id} className={item.status === "solved" ? "nx-row-solved" : ""}>
                      <td className="nx-num">{item.id}</td>
                      <td className="nx-title">
                        <a href={`/tasks/${item.id}`} className="nx-link">{item.title}</a>
                        <span className="nx-row-desc">{renderInlineCode(item.description)}</span>
                      </td>
                      <td className="nx-num">{item.module}</td>
                      <td><StarPips level={item.difficulty} /></td>
                      <td className="nx-pct">{item.solved_percent}%</td>
                      <td className="nx-status">
                        <span className={`nx-status-pill nx-status-${item.status}`}>
                          <span className={`nx-dot ${item.status}`} aria-hidden="true" />
                          {item.status === "new" ? "Новая" : STATUS_LABEL[item.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="nx-tasks-foot">
            <p className="nx-count">Показано <b>{rows.length}</b> из <b>{items.length}</b></p>
            <div className="nx-legend">
              <span><i className="nx-dot new" />Не начата</span>
              <span><i className="nx-dot in_progress" />В процессе</span>
              <span><i className="nx-dot solved" />Решена</span>
            </div>
          </div>
        </div>
  );

  if (embedded) return body;

  return (
    <NxShell>
      <section className="nx-page nx-tasks-page" aria-label="Каталог задач">
        <header className="nx-page-head">
          <span className="nx-page-kicker">Курс PHP 8.6 · 8 модулей</span>
          <h1 className="nx-page-title">Каталог задач</h1>
          <p className="nx-page-lede">100 задач с мгновенной проверкой. Фильтруй по модулю и сложности — поиск и порядок сохраняются в адресе.</p>
        </header>
        {body}
      </section>
    </NxShell>
  );
}
