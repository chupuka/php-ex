"use client";

import Link from "next/link";
import { Award, BookOpen, Check, Flame, Target, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { NxTable } from "@/components/nx/nx-table";
import { ActivityHeatmap } from "@/components/magic/activity-heatmap";
import { OFFLINE_TASKS } from "@/lib/offline";

interface HistoryItem {
  key: string;
  delta: number;
  reason: string;
  task: string;
  date: string;
}

interface Props {
  nick: string;
  rating: number;
  solved: number;
  streak: number;
  solvedTotal: number;
  mapCells: Array<{ id: number; title: string; solved: boolean }>;
  history: HistoryItem[];
}

const REASON_LABEL: Record<string, string> = { ac: "решено", hint: "подсказка", already_solved: "уже решено" };
const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" };

function RecentSolves() {
  const [items, setItems] = useState<Array<{ id: number; title: string; date: string }>>([]);

  useEffect(() => {
    const refresh = () => {
      try {
        const raw = window.localStorage.getItem("php-ex:offline:solved");
        const store = raw ? (JSON.parse(raw) as Record<string, string>) : {};
        const next = Object.entries(store)
          .map(([id, date]) => {
            const task = OFFLINE_TASKS.find((item) => item.id === Number(id));
            return task ? { id: task.id, title: task.title, date } : null;
          })
          .filter((item): item is { id: number; title: string; date: string } => item !== null)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5);
        setItems(next);
      } catch {
        setItems([]);
      }
    };
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("php-ex:auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  if (items.length === 0) {
    return <p className="nx-profile-side-text">Пока нет решённых задач в этом браузере.</p>;
  }

  return (
    <ul className="nx-recent-solves">
      {items.map((item) => (
        <li key={item.id}>
          <Check size={13} aria-hidden="true" />
          <span>{item.title}</span>
          <small>#{item.id}</small>
        </li>
      ))}
    </ul>
  );
}

export function NxProfile({ nick, rating, solved, streak, solvedTotal, mapCells, history }: Props) {
  const fmtDate = (value: string) => new Date(value).toLocaleDateString("ru-RU", DATE_FORMAT);
  const fmtDelta = (delta: number) => (delta > 0 ? `+${delta}` : String(delta));

  return (
    <NxShell>
      <section className="nx-page nx-profile-page" aria-label="Профиль пользователя">
        <header className="nx-page-head nx-profile-head">
          <span className="nx-page-kicker">Профиль разработчика</span>
          <h1 className="nx-page-title">{nick}</h1>
          <p className="nx-page-lede">Путь в PHP 8.6 — каждая решенная задача и каждый балл видны здесь.</p>
        </header>

        <div className="nx-profile-hero nx-paper">
          <div className="nx-profile-hero-main">
            <span className="nx-profile-avatar" aria-hidden="true">{nick.slice(0, 1).toUpperCase()}</span>
            <div>
              <h2 className="nx-profile-nick">{nick}</h2>
              <span className="nx-profile-sub">Участник курса · PHP 8.6</span>
            </div>
          </div>
          <div className="nx-profile-stats">
            <div className="nx-profile-stat"><TrendingUp size={15} /><b className={rating > 0 ? "nx-rating-val pos" : ""}>{rating > 0 ? `+${rating}` : rating}</b><span>рейтинг</span></div>
            <div className="nx-profile-stat"><Target size={15} /><b>{solved}<small>/{solvedTotal}</small></b><span>решено</span></div>
            <div className="nx-profile-stat"><Flame size={15} /><b>{streak}</b><span>серия</span></div>
            <div className="nx-profile-stat"><Award size={15} /><b>{solvedTotal ? Math.round((100 * solved) / solvedTotal) : 0}%</b><span>прогресс</span></div>
          </div>
        </div>

        <div className="nx-page-grid nx-profile-grid">
        <div className="nx-paper nx-profile-map-paper">
          <div className="nx-paper-head"><h2><BookOpen size={16} /> Карта решённого</h2><span className="nx-hint">{solved} из {mapCells.length} задач</span></div>
          <div className="nx-map-grid" aria-label="Карта решённых задач">
            {mapCells.map((cell) => (
              <Link key={cell.id} href={`/tasks/${cell.id}`} className={`nx-map-cell ${cell.solved ? "nx-map-solved" : ""}`} title={`${cell.id} · ${cell.title}`}>
                <span className="nx-map-num">{cell.id}</span>
              </Link>
            ))}
          </div>
          <div className="nx-map-legend"><span><i className="nx-map-swatch solved" />Решено</span><span><i className="nx-map-swatch" />Не решено</span></div>

          <div className="nx-paper-head nx-history-head"><h2>История рейтинга</h2><span className="nx-hint">{history.length} событий</span></div>
          {history.length === 0 ? (
            <div className="nx-empty"><p>Нет событий рейтинга. Решите первую задачу — здесь появится история.</p><Link className="nx-btn nx-btn-primary" href="/tasks">К задачам</Link></div>
          ) : (
            <NxTable
              head={["Дельта", "Причина", "Задача", "Дата"]}
              cols={["nx-num", "nx-reason", "nx-wide", "nx-date"]}
              rows={history.map((item) => [
                <span key={item.key} className={`nx-num ${item.delta < 0 ? "nx-neg" : item.delta > 0 ? "nx-pos" : ""}`}>{fmtDelta(item.delta)}</span>,
                <span key={item.key + "r"}>{REASON_LABEL[item.reason] ?? item.reason}</span>,
                <span key={item.key + "t"}>{item.task}</span>,
                <span key={item.key + "d"} className="nx-num">{fmtDate(item.date)}</span>,
              ])}
              scroll={false}
              regionLabel="История изменений рейтинга"
            />
          )}
        </div>
        <aside className="nx-aside-card nx-card nx-profile-side" aria-label="Действия">
          <h2>Продолжить путь</h2>
          <p className="nx-profile-side-text">Следующая задача ждёт — реши её и забери баллы.</p>
          <Link className="nx-btn nx-btn-primary nx-profile-cta" href="/tasks">Открыть каталог →</Link>
          <div className="nx-aside-rule"><span>Пройдено</span><b>{solved}</b></div>
          <div className="nx-aside-rule"><span>Рейтинг</span><b>{rating > 0 ? `+${rating}` : rating}</b></div>
          <div className="nx-aside-rule"><span>Место</span><b>—</b></div>

          <div className="nx-profile-heat">
            <h2>Активность</h2>
            <ActivityHeatmap compact />
          </div>

          <div className="nx-profile-recent">
            <h2>Последние решённые</h2>
            <RecentSolves />
          </div>
        </aside>
        </div>
      </section>
    </NxShell>
  );
}
