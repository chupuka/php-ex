"use client";

import { useState } from "react";
import { NxTrack } from "@/components/nx/nx-track";
import { NxTasks } from "@/components/nx/nx-tasks";
import { NxShell } from "@/components/nx/nx-shell";

type View = "modules" | "list";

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
 * v2.0: единый раздел «Курс» (`/tasks`).
 * Переключатель представления: `Граф модулей` (по умолчанию) | `Список всех задач`.
 */
export function NxCourse({ views, summary }: { views: ModuleView[]; summary: SideSummary }) {
  const [view, setView] = useState<View>("modules");

  return (
    <NxShell>
      <section className="nx-page nx-course-page" aria-label="Курс PHP">
        <header className="nx-page-head">
          <h1 className="nx-page-title">Курс</h1>
          <p className="nx-page-lede">Единый раздел: карта модулей M0–M7 и список всех 100 задач.</p>
        </header>

        <div className="nx-view-toggle" role="tablist" aria-label="Представление курса">
          <button
            type="button"
            role="tab"
            aria-selected={view === "modules"}
            className={`nx-view-tab${view === "modules" ? " active" : ""}`}
            onClick={() => setView("modules")}
          >
            Граф модулей
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "list"}
            className={`nx-view-tab${view === "list" ? " active" : ""}`}
            onClick={() => setView("list")}
          >
            Список всех задач
          </button>
        </div>

        {view === "modules" ? (
          <NxTrack views={views} summary={summary} embedded />
        ) : (
          <NxTasks embedded />
        )}
      </section>
    </NxShell>
  );
}
