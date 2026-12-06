"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { INDEX_LEADERS, INDEX_TASK_COUNT } from "@/lib/catalog-index";
import { safeFetch } from "@/lib/api";
import { withBase } from "@/lib/base-path";
import { useSlidingIndicator } from "@/hooks/use-sliding-indicator";

interface Row {
  place: number;
  nick: string;
  solved: number;
  rating: number;
  lastAc: string | null;
}

interface Payload {
  period: "all" | "week";
  rows: Row[];
  me: Row | null;
  total: number;
  totalTasks: number;
}

const dateText = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }) : "—";

export function NxRating({ initialPeriod = "all" }: { initialPeriod?: "all" | "week" }) {
  const [period, setPeriod] = useState<"all" | "week">(initialPeriod);
  const [payload, setPayload] = useState<Payload | null>(null);
  const { listRef: tabsRef, indicator: tabsIndicator } = useSlidingIndicator<HTMLDivElement>(period);

  /** Переключение периода: состояние + URL синхронно, данные добирает уже запущенный polling (без серверного перехода). */
  const selectPeriod = (next: "all" | "week") => {
    if (next === period) return;
    setPeriod(next);
    window.history.replaceState(null, "", withBase(next === "week" ? "/rating?period=week" : "/rating"));
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const initial = new URLSearchParams(window.location.search).get("period");
      if (initial === "week") setPeriod("week");
    }
  }, []);

  useEffect(() => {
    let active = true;
    let timer: number | null = null;
    const load = async () => {
      const fallback = (): Payload => ({
        period: "all" as const,
        rows: INDEX_LEADERS.map((row, index) => ({ ...row, place: index + 1, lastAc: null, solved: row.solved })),
        me: null,
        total: INDEX_LEADERS.length,
        totalTasks: INDEX_TASK_COUNT,
      });
      const data = await safeFetch<Payload>(`/api/rating?period=${period}`, fallback);
      if (active) setPayload(data.period === period ? data : { ...data, period });
    };
    const start = () => { if (timer !== null) return; timer = window.setInterval(load, 15_000); };
    const stop = () => { if (timer === null) return; window.clearInterval(timer); timer = null; };
    const onVisibility = () => { if (document.hidden) stop(); else { void load(); start(); } };
    void load();
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);
    return () => { active = false; stop(); document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("focus", onVisibility); };
  }, [period]);

  const renderRow = (row: Row, isMe: boolean, index: number) => (
    <tr key={row.nick} className={isMe ? "nx-me" : undefined}>
      <td className="nx-num"><span className={`nx-place ${row.place <= 3 ? `p${row.place}` : ""}`}>{row.place || index + 1}</span></td>
      <td className="nx-nick-cell">{row.nick}{isMe ? <span className="nx-me-tag">вы</span> : null}</td>
      <td className="nx-num nx-solved-cell">{row.solved}<span className="nx-of">/{payload?.totalTasks ?? 100}</span></td>
      <td className="nx-num nx-rating-val-cell"><span className={`nx-rating-val ${row.rating > 0 ? "pos" : row.rating < 0 ? "neg" : ""}`}>{row.rating > 0 ? `+${row.rating}` : row.rating}</span></td>
      <td className="nx-num nx-date-cell">{dateText(row.lastAc)}</td>
    </tr>
  );

  return (
    <NxShell>
      <section className="nx-page nx-rating-page" aria-label="Рейтинг">
        <header className="nx-page-head">
          <span className="nx-page-kicker">PHP-EX · таблица лидеров</span>
          <h1 className="nx-page-title">Рейтинг</h1>
          <p className="nx-page-lede">Очки за первую AC и списания за подсказки. Место считается по всем участникам — первые три на пьедестале.</p>
        </header>
        <div className="nx-page-grid">
        <div className="nx-paper">
          <div className="nx-paper-head">
            <h2>Таблица лидеров</h2>
            <div ref={tabsRef} className="nx-tabs nx-tablist--sliding" role="tablist" aria-label="Период рейтинга">
              <span className="nx-sliding-pill" aria-hidden="true" style={{ transform: `translateX(${tabsIndicator.left}px)`, width: tabsIndicator.width }} />
              <button type="button" role="tab" aria-selected={period === "all"} className={`nx-tab ${period === "all" ? "active" : ""}`} onClick={() => selectPeriod("all")}>За всё время</button>
              <button type="button" role="tab" aria-selected={period === "week"} className={`nx-tab ${period === "week" ? "active" : ""}`} onClick={() => selectPeriod("week")}>За неделю</button>
            </div>
          </div>
          {!payload ? (
            <div className="nx-empty" aria-busy="true"><p>Загружаем рейтинг…</p></div>
          ) : payload.period === period && payload.rows.length === 0 ? (
            <div className="nx-empty">
              <p>Рейтинг пуст. Решите первую задачу.</p>
              <Link className="nx-btn nx-btn-primary" href="/tasks">К задачам</Link>
            </div>
          ) : (
            <div className="nx-table-scroll" role="region" aria-label="Таблица рейтинга" tabIndex={0} aria-busy={payload.period !== period || undefined} style={payload.period !== period ? { opacity: 0.55 } : undefined}>
              <table className="nx-table nx-rating-table">
                <caption className="nx-sr-only">Таблица лидеров</caption>
                <thead>
                  <tr><th className="nx-th-sm">Место</th><th>Ник</th><th className="nx-th-sm">Решено</th><th className="nx-th-sm">Рейтинг</th><th className="nx-th-sm">Последняя AC</th></tr>
                </thead>
                <tbody>
                  {payload?.rows.map((row, index) => renderRow(row, row.nick === payload.me?.nick, index))}
                  {payload?.me && !payload.rows.some((row) => row.nick === payload.me?.nick)
                    ? renderRow({ ...payload.me, place: payload.me.place }, true, 0)
                    : null}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <aside className="nx-aside-card nx-card" aria-label="Правила рейтинга">
          <h2>Правила</h2>
          <div className="nx-aside-rule"><span>Первая AC</span><b>10 × сложность</b></div>
          <div className="nx-aside-rule"><span>Повторная AC</span><b>0</b></div>
          <div className="nx-aside-rule neg"><span>Подсказка 1</span><b>−5</b></div>
          <div className="nx-aside-rule neg"><span>Подсказка 2</span><b>−15</b></div>
        </aside>
        </div>
      </section>
    </NxShell>
  );
}
