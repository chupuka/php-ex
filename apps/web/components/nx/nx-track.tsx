"use client";

import { useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { INDEX_TASKS } from "@/lib/catalog-index";
import { offlineSolved } from "@/lib/local-progress";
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

/** Ключевые темы модулей — короткие подписи под заголовком карточки. */
const MODULE_DESCRIPTIONS: Record<string, string> = {
  M0: "Синтаксис <?php, переменные, типы, вывод",
  M1: "Скалярные типы, строгое сравнение, ?:, побитовые операции",
  M2: "if / else, циклы for / foreach / while, break и continue",
  M3: "Функции, match, pipe-оператор |>, clamp",
  M4: "Массивы: array_map / filter, свёртка, сортировка, unpack",
  M5: "Строки, mb_*, регулярные выражения и preg_split",
  M6: "Классы, enum, property hooks, readonly и clone with",
  M7: "JSON, CSV, query-строка, PDO и подготовленные запросы",
};

/** Компактная сетка модулей M0–M7 в стиле Linear/Vercel/Raycast. */
export function NxTrack({ views, embedded = false }: { views: ModuleView[]; embedded?: boolean }) {
  const [localSolved, setLocalSolved] = useState<Set<number>>(new Set());
  useEffect(() => {
    const refresh = () => setLocalSolved(offlineSolved());
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    return () => window.removeEventListener("php-ex:auth-changed", refresh);
  }, []);

  const cards = views.map((view) => {
    const ids = INDEX_TASKS.filter((task) => task.module === view.slug);
    const idSet = new Set(ids.map((task) => task.id));
    const solved = [...localSolved].filter((id) => idSet.has(id)).length;
    const firstUnsolved = ids.find((task) => !localSolved.has(task.id));
    const firstHref = firstUnsolved ? `/tasks/${firstUnsolved.id}` : ids.length > 0 ? `/tasks/${ids[0].id}` : `/tasks?module=${view.slug}`;
    const pct = view.total ? Math.round((100 * solved) / view.total) : 0;
    const isDone = solved === view.total && view.total > 0;
    const isCurrent = !isDone && (view.status === "current" || solved > 0);
    const dots = Math.max(1, Math.min(4, Math.round(view.difficulty * 4 / 5)));

    const cardNo = String(view.ord + 1).padStart(2, "0");

    return (
      <SpotlightCard key={view.slug} as="article" className={`nx-module-card${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`}>
        <span className="nx-module-card__ghost" aria-hidden="true">{cardNo}</span>
        <div className="nx-module-card__top">
          <span className="nx-module-card__code">M{view.ord}</span>
          <span className="nx-module-card__top-right">
            <span className="nx-module-card__diff" role="img" aria-label={`Сложность ${view.difficulty} из 5`}>
              {Array.from({ length: 4 }, (_, i) => <i key={i} className={i < dots ? "on" : ""} />)}
            </span>
            <span className="nx-module-card__stat">
              {isCurrent ? <span className="nx-module-card__pulse" aria-hidden="true" /> : null}
              {isCurrent ? "В процессе" : isDone ? "Пройден" : `${solved}/${view.total}`}
            </span>
          </span>
        </div>

        <h3 className="nx-module-card__title">{cardNo} · {view.title}</h3>
        <p className="nx-module-card__desc">{MODULE_DESCRIPTIONS[view.slug] ?? ""}</p>
        <div className="nx-module-card__meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Прогресс модуля ${view.slug}: ${pct}%`}>
          <i style={{ width: `${pct}%` }} />
        </div>

        <div className="nx-module-card__actions">
          <a className="nx-module-card__theory" href={withBase(`/learn/${view.slug}`)}>Теория</a>
          <a className={`nx-module-card__solve${isCurrent ? " is-primary" : ""}`} href={withBase(firstHref)}>Решать <span aria-hidden="true">→</span></a>
        </div>
      </SpotlightCard>
    );
  });

  if (embedded) return <div className="nx-module-grid">{cards}</div>;

  return (
    <NxShell shellVariant="wide">
      <section className="nx-page nx-track-page" aria-label="Карта модулей">
        <div className="nx-module-grid">{cards}</div>
      </section>
    </NxShell>
  );
}
