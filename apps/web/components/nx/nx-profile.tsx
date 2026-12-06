"use client";

import Link from "next/link";
import { Award, BookOpen, Check, Flame, Target, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { NxTable } from "@/components/nx/nx-table";
import { ActivityHeatmap } from "@/components/magic/activity-heatmap";
import { LocalProfileSettings, readNick } from "@/components/auth/local-profile-settings";
import { INDEX_TASKS } from "@/lib/catalog-index";
import { KEY_TASKS } from "@/lib/local-progress";

/** Читаем локальный прогресс строго после маунта: SSR и первый клиентский
 *  рендер обязаны совпадать, иначе React падает с hydration mismatch. */
function readOfflineStore(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(KEY_TASKS);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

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
            const task = INDEX_TASKS.find((item) => item.id === Number(id));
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

/**
 * v2.0 (5): чистый профиль в 3 секции.
 * 1) Шапка с 4 метриками. 2) Сетка 100 задач + тултипы. 3) 12-недельный heatmap + лента событий рейтинга.
 * Дубль «Продолжить путь» удалён.
 */
export function NxProfile({ nick, rating, solved, streak, solvedTotal, mapCells, history }: Props) {
  const fmtDate = (value: string) => new Date(value).toLocaleDateString("ru-RU", DATE_FORMAT);
  const fmtDelta = (delta: number) => (delta > 0 ? `+${delta}` : String(delta));

  // Стартовые значения приходят с сервера и одинаковы в SSR/HTML. Реальный
  // localStorage подключаем в useEffect — это убирает hydration mismatch и
  // заодно заставляет карту/метрики обновляться сразу после решения задачи.
  const [profile, setProfile] = useState({ nick, solved, solvedCells: mapCells });

  useEffect(() => {
    const refresh = () => {
      const store = readOfflineStore();
      const ids = new Set(Object.keys(store).map(Number).filter((id) => Number.isInteger(id) && id > 0));
      const localNick = readNick();
      setProfile({
        nick: localNick || nick,
        solved: ids.size,
        solvedCells: mapCells.map((cell) => ({ ...cell, solved: ids.has(cell.id) })),
      });
    };
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("php-ex:auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [nick, mapCells]);

  const viewNick = profile.nick;
  const viewSolved = profile.solved;
  const viewCells = profile.solvedCells;
  const viewProgress = solvedTotal ? Math.round((100 * viewSolved) / solvedTotal) : 0;

  return (
    <NxShell>
      <section className="nx-page nx-profile-page" aria-label="Профиль пользователя">
        {/* Секция 1: шапка профиля + 4 метрики */}
        <header className="nx-profile-section nx-profile-header nx-paper" aria-label="Шапка профиля">
          <div className="nx-profile-hero-main">
            <span className="nx-profile-avatar" aria-hidden="true">{viewNick.slice(0, 1).toUpperCase()}</span>
            <div>
              <h1 className="nx-profile-nick">{viewNick}</h1>
              <span className="nx-profile-sub">Участник курса · PHP 8.6</span>
            </div>
          </div>
          <div className="nx-profile-stats" aria-label="Метрики">
            <div className="nx-profile-stat"><TrendingUp size={15} /><b className={rating > 0 ? "nx-rating-val pos" : ""}>{rating > 0 ? `+${rating}` : rating}</b><span>рейтинг</span></div>
            <div className="nx-profile-stat"><Target size={15} /><b>{viewSolved}<small>/{solvedTotal}</small></b><span>решено</span></div>
            <div className="nx-profile-stat"><Flame size={15} /><b>{streak}</b><span>серия</span></div>
            <div className="nx-profile-stat"><Award size={15} /><b>{viewProgress}%</b><span>прогресс</span></div>
          </div>
        </header>

        {/* Секция 2: сетка 100 задач + тултипы названий */}
        <section className="nx-profile-section nx-paper nx-profile-map-paper" aria-label="Карта решённого">
          <div className="nx-paper-head"><h2><BookOpen size={16} /> Карта решённого</h2><span className="nx-hint">{viewSolved} из {viewCells.length} задач</span></div>
          <div className="nx-map-grid" aria-label="Карта решённых задач">
            {viewCells.map((cell) => (
              <Link key={cell.id} href={`/tasks/${cell.id}`} className={`nx-map-cell ${cell.solved ? "nx-map-solved" : ""}`} title={`${cell.id} · ${cell.title}`}>
                <span className="nx-map-num">{cell.id}</span>
                <span className="nx-map-tip" role="tooltip">{cell.id} · {cell.title}</span>
              </Link>
            ))}
          </div>
          <div className="nx-map-legend"><span><i className="nx-map-swatch solved" />Решено</span><span><i className="nx-map-swatch" />Не решено</span></div>
        </section>

        {/* Настройки локального профиля: раньше были только на /auth/register */}
        {nick === "guest" ? (
          <section className="nx-profile-section" aria-label="Настройки локального профиля">
            <div className="nx-paper-head"><h2>Локальный профиль</h2><span className="nx-hint">Никнейм и прогресс хранятся в этом браузере</span></div>
            <LocalProfileSettings compact />
          </section>
        ) : null}

        {/* Секция 3: двухколоночный блок — heatmap 12 недель + лента событий рейтинга */}
        <section className="nx-profile-section nx-profile-bottom" aria-label="Активность и рейтинг">
          <div className="nx-paper nx-profile-heat">
            <div className="nx-paper-head"><h2>Активность · 12 недель</h2></div>
            <ActivityHeatmap />
          </div>
          <div className="nx-paper nx-profile-feed">
            <div className="nx-paper-head"><h2>Лента событий рейтинга</h2><span className="nx-hint">{history.length} событий</span></div>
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
            <div className="nx-profile-recent">
              <h3>Последние решённые</h3>
              <RecentSolves />
            </div>
          </div>
        </section>
      </section>
    </NxShell>
  );
}
