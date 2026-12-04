"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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

export function RatingBoard() {
  const [period, setPeriod] = useState<"all" | "week">("all");
  const [payload, setPayload] = useState<Payload | null>(null);

  useEffect(() => {
    let active = true;
    let timer: number | null = null;
    const load = async () => {
      try {
        const response = await fetch(`/api/rating?period=${period}`, { cache: "no-store" });
        if (response.ok && active) setPayload((await response.json()) as Payload);
      } catch {
        // следующий опрос повторит запрос
      }
    };
    const start = () => {
      if (timer !== null) return;
      timer = window.setInterval(load, 15_000);
    };
    const stop = () => {
      if (timer === null) return;
      window.clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        void load();
        start();
      }
    };
    void load();
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);
    return () => {
      active = false;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
    };
  }, [period]);

  const renderRow = (row: Row, isMe: boolean) => (
    <tr key={row.nick} className={isMe ? "me-row" : undefined}>
      <td className="num">{row.place}</td>
      <td>{row.nick}{isMe ? <span className="meta"> · вы</span> : null}</td>
      <td className="num">{row.solved}/{payload?.totalTasks ?? 100}</td>
      <td className="num">{row.rating > 0 ? `+${row.rating}` : row.rating}</td>
      <td className="num">{dateText(row.lastAc)}</td>
    </tr>
  );

  return (
    <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="sheet">
          <div className="sheet-body">
            <h2>Рейтинг</h2>
            <p className="sheet-sub">Очки за первую AC и списания за подсказки. Место считается по всем участникам.</p>
            <div className="tab-row" role="tablist" aria-label="Период рейтинга">
              <button type="button" role="tab" aria-selected={period === "all"} className={period === "all" ? "tab active" : "tab"} onClick={() => setPeriod("all")}>За всё время</button>
              <button type="button" role="tab" aria-selected={period === "week"} className={period === "week" ? "tab active" : "tab"} onClick={() => setPeriod("week")}>За неделю</button>
            </div>

            {payload && payload.rows.length === 0 ? (
              <div className="empty-note" style={{ marginBlockStart: 16 }}>
                <p>Рейтинг пуст. Решите первую задачу.</p>
                <Link className="btn btn-primary" href="/tasks" style={{ marginBlockStart: 10 }}>К задачам</Link>
              </div>
            ) : (
              <div className="sheet" style={{ marginBlockStart: 16 }}>
                <div className="table-scroll" role="region" aria-label="Таблица рейтинга" tabIndex={0}>
                  <table className="task-table">
                    <caption className="sr-only">Таблица лидеров</caption>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: 64 }}>Место</th>
                        <th scope="col">Ник</th>
                        <th scope="col" style={{ width: 120 }}>Решено</th>
                        <th scope="col" style={{ width: 100 }}>Рейтинг</th>
                        <th scope="col" style={{ width: 140 }}>Последняя AC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload?.rows.map((row) => renderRow(row, row.nick === payload.me?.nick))}
                      {payload?.me && !payload.rows.some((row) => row.nick === payload.me?.nick)
                        ? renderRow({ ...payload.me, place: payload.me.place }, true)
                        : null}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <aside aria-label="Правила рейтинга">
        <div className="sheet">
          <div className="sheet-body">
            <h2>Правила</h2>
            <ul className="sidebar-list">
              <li><span>Первая AC</span><span>10 x сложность</span></li>
              <li><span>Повторная AC</span><span>0</span></li>
              <li><span>Подсказка 1</span><span>−5</span></li>
              <li><span>Подсказка 2</span><span>−15</span></li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
