"use client";

import { useState } from "react";
import { NxTrack } from "@/components/nx/nx-track";
import { NxTasks } from "@/components/nx/nx-tasks";
import { NxShell } from "@/components/nx/nx-shell";
import { useSlidingIndicator } from "@/hooks/use-sliding-indicator";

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

/** Единый раздел «Курс» (`/tasks`): Граф модулей (по умолчанию) | Список всех задач. */
export function NxCourse({ views }: { views: ModuleView[] }) {
  const [view, setView] = useState<View>("modules");
  const { listRef, indicator } = useSlidingIndicator<HTMLDivElement>(view);

  return (
    <NxShell shellVariant="wide">
      <section className="nx-page nx-course-page" aria-label="Курс PHP">
        <header className="nx-page-head">
          <h1 className="nx-page-title">Курс</h1>
          <p className="nx-page-lede">Карта модулей M0–M7 и список всех 100 задач.</p>
        </header>

        <div ref={listRef} className="nx-view-toggle nx-tablist--sliding" role="tablist" aria-label="Представление курса">
          <span className="nx-sliding-pill" aria-hidden="true" style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }} />
          <button type="button" role="tab" aria-selected={view === "modules"} className={`nx-view-tab${view === "modules" ? " active" : ""}`} onClick={() => setView("modules")}>Граф модулей</button>
          <button type="button" role="tab" aria-selected={view === "list"} className={`nx-view-tab${view === "list" ? " active" : ""}`} onClick={() => setView("list")}>Список всех задач</button>
        </div>

        {view === "modules" ? <NxTrack views={views} embedded /> : <NxTasks embedded />}
      </section>
    </NxShell>
  );
}
