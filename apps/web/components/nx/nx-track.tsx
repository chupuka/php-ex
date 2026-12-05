"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { pluralDays } from "@/lib/plural";
import { OFFLINE_TASKS, offlineSolved } from "@/lib/offline";
import { withBase } from "@/lib/base-path";
import { SpotlightCard } from "@/components/magic/spotlight-card";

interface ModuleView {
  slug: string;
  title: string;
  ord: number;
  total: number;
  solved: number;
  difficulty: number;
  status: "solved" | "current" | "ahead";
}

interface SideSummary {
  solved: number;
  rating: number;
  streak: number;
  place: number | null;
}

export function NxTrack({ views, summary, embedded = false }: { views: ModuleView[]; summary: SideSummary; embedded?: boolean }) {
  // В статической версии прогресс живёт в localStorage; подмешиваем его после
  // гидрации, чтобы HTML оставался одинаковым на сервере и клиенте.
  const [localSolved, setLocalSolved] = useState<Set<number>>(new Set());
  useEffect(() => {
    const refresh = () => setLocalSolved(offlineSolved());
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    return () => window.removeEventListener("php-ex:auth-changed", refresh);
  }, []);
  const localViews = views.map((view) => {
    const ids = new Set(OFFLINE_TASKS.filter((task) => task.module === view.slug).map((task) => task.id));
    const solved = [...localSolved].filter((id) => ids.has(id)).length;
    return { ...view, solved, status: solved === view.total && view.total > 0 ? "solved" as const : view.status };
  });
  const stamp = (status: string) =>
    status === "solved" ? "nx-tst-done" : status === "current" ? "nx-tst-current" : "nx-tst-ahead";

  const body = (
    <div className="nx-page-grid">
      <SpotlightCard className="nx-paper nx-track-paper">
        <div className="nx-paper-head"><h2>Маршрут разработчика</h2><span className="nx-hint">{views.length} модулей</span></div>
        <ol className="nx-track-list">
          {localViews.map((view) => {
            const pct = view.total ? Math.round((100 * view.solved) / view.total) : 0;
            return (
              <li key={view.slug} className={`nx-track-node ${view.status}`}>
                <a href={withBase(`/tasks?module=${view.slug}`)} className="nx-track-link">
                  <span className="nx-track-badge" aria-hidden="true">
                    {view.status === "solved" ? <Check /> : (
                      <span className="nx-track-badge-inner">
                        {view.status === "current" ? <span className="nx-track-dot" /> : null}
                        <span className="nx-track-num">{String(view.ord + 1).padStart(2, "0")}</span>
                      </span>
                    )}
                  </span>
                  <span className="nx-track-body">
                    <span className="nx-track-title">{view.title}</span>
                    <span className="nx-track-meter" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
                    <span className="nx-track-meta">
                      {view.solved}/{view.total} ·{view.status === "ahead" ? " не пройден" : view.status === "current" ? " текущий модуль" : " пройден"}
                    </span>
                  </span>
                  <span className={`nx-tst ${stamp(view.status)}`}>{view.status === "solved" ? "пройден" : view.status === "current" ? "в процессе" : "не пройден"}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </SpotlightCard>
      <aside className="nx-aside-card nx-card" aria-label="Сводка прогресса">
        <h2>Ваш прогресс</h2>
        <div className="nx-aside-rule"><span>Пройдено</span><b>{localSolved.size || summary.solved}</b></div>
        <div className="nx-aside-rule"><span>Рейтинг</span><b>{summary.rating > 0 ? `+${summary.rating}` : summary.rating}</b></div>
        <div className="nx-aside-rule"><span>Серия</span><b>{summary.streak} {pluralDays(summary.streak)}</b></div>
        <div className="nx-aside-rule"><span>Место</span><b>{summary.place ? `#${summary.place}` : "—"}</b></div>
      </aside>
    </div>
  );

  if (embedded) return body;

  return (
    <NxShell>
      <section className="nx-page nx-track-page" aria-label="Карта модулей">
        <header className="nx-page-head">
          <span className="nx-page-kicker">Путь M0 → M7 · 100 задач</span>
          <h1 className="nx-page-title">Карта модулей</h1>
          <p className="nx-page-lede">Все задачи доступны сразу. Статус показывает прогресс, а не запрет доступа — начинай с любого модуля.</p>
        </header>
        {body}
      </section>
    </NxShell>
  );
}
