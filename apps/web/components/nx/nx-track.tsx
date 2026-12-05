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

/**
 * v2.0 (6): карта модулей M0–M7 как сетка connected-карточек `<SpotlightCard>`
 * (вместо текстового нумерованного списка): визуальная линия прогресса,
 * бейдж сложности, быстрый переход к теории `/learn/M{n}` и к первой нерешённой задаче.
 */
export function NxTrack({ views, summary, embedded = false }: { views: ModuleView[]; summary: SideSummary; embedded?: boolean }) {
  const [localSolved, setLocalSolved] = useState<Set<number>>(new Set());
  useEffect(() => {
    const refresh = () => setLocalSolved(offlineSolved());
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    return () => window.removeEventListener("php-ex:auth-changed", refresh);
  }, []);

  const localViews = views.map((view) => {
    const ids = OFFLINE_TASKS.filter((task) => task.module === view.slug);
    const idSet = new Set(ids.map((task) => task.id));
    const solved = [...localSolved].filter((id) => idSet.has(id)).length;
    const firstUnsolved = ids.find((task) => !localSolved.has(task.id));
    return {
      ...view,
      solved,
      firstTaskHref: firstUnsolved ? `/tasks/${firstUnsolved.id}` : ids.length > 0 ? `/tasks/${ids[0].id}` : `/tasks?module=${view.slug}`,
      status: solved === view.total && view.total > 0 ? "solved" as const : view.status,
    };
  });

  const grid = (
    <div className="nx-track-grid" aria-label="Модули курса M0–M7">
      {localViews.map((view) => {
        const pct = view.total ? Math.round((100 * view.solved) / view.total) : 0;
        const n = String(view.ord + 1).padStart(2, "0");
        return (
          <SpotlightCard key={view.slug} as="article" className={`nx-track-card nx-track-node ${view.status}`}>
            <div className="nx-track-rail" aria-hidden="true">
              <span className={`nx-track-dotmark ${view.status}`} />
              <span className="nx-track-connector" />
            </div>
            <div className="nx-track-card-body">
              <div className="nx-track-card-top">
                <span className="nx-track-code">M{view.ord}</span>
                <span className={`nx-difficulty-badge ${view.difficulty >= 4 ? "hard" : view.difficulty >= 3 ? "medium" : "basic"}`} title={`Сложность ${view.difficulty} из 5`}>
                  ★{view.difficulty}
                </span>
                {view.status === "solved" ? <span className="nx-tst nx-tst-done">пройден</span> : view.status === "current" ? <span className="nx-tst nx-tst-current">в процессе</span> : <span className="nx-tst nx-tst-ahead">не пройден</span>}
              </div>
              <h3 className="nx-track-title">{n}{" "}{view.title}</h3>
              <div className="nx-track-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Прогресс ${pct}%`}>
                <i style={{ width: `${pct}%` }} />
              </div>
              <span className="nx-track-meta">{view.solved}/{view.total} · {pct}%{view.status === "ahead" ? " · не пройден" : view.status === "current" ? " · текущий модуль" : " · пройден"}</span>
              <div className="nx-track-actions">
                <a href={withBase(`/learn/${view.slug}`)} className="nx-track-quick">Теория модуля →</a>
                <a href={withBase(view.firstTaskHref)} className="nx-track-quick nx-track-quick--primary">Первая нерешённая →</a>
              </div>
            </div>
          </SpotlightCard>
        );
      })}
    </div>
  );

  const aside = (
    <aside className="nx-aside-card nx-card" aria-label="Сводка прогресса">
      <h2>Ваш прогресс</h2>
      <div className="nx-aside-rule"><span>Пройдено</span><b>{localSolved.size || summary.solved}</b></div>
      <div className="nx-aside-rule"><span>Рейтинг</span><b>{summary.rating > 0 ? `+${summary.rating}` : summary.rating}</b></div>
      <div className="nx-aside-rule"><span>Серия</span><b>{summary.streak} {pluralDays(summary.streak)}</b></div>
      <div className="nx-aside-rule"><span>Место</span><b>{summary.place ? `#${summary.place}` : "—"}</b></div>
    </aside>
  );

  if (embedded) return <div className="nx-track-embedded">{grid}{aside}</div>;

  return (
    <NxShell>
      <section className="nx-page nx-track-page" aria-label="Карта модулей">
        <header className="nx-page-head"><h1 className="nx-page-title">Карта модулей</h1></header>
        {grid}{aside}
      </section>
    </NxShell>
  );
}
