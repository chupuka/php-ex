import { Suspense } from "react";
import { NxCourse } from "@/components/nx/nx-course";
import "../styles/app-catalog.css";
import "../styles/tui-tasks.css";
import { INDEX_MODULES, INDEX_TASKS } from "@/lib/catalog-index";

interface ModuleView {
  slug: string;
  title: string;
  ord: number;
  total: number;
  solved: number;
  difficulty: number;
  status: "solved" | "current" | "ahead";
}

/** Единый раздел «Курс» (`/tasks`). SSG: без loading/fallback в DOM. Лёгкий индекс, без полного снимка. */
export default function TasksPage() {
  const views: ModuleView[] = INDEX_MODULES
    .map((module, ord) => {
      const items = INDEX_TASKS.filter((task) => task.module === module.slug);
      return {
        slug: module.slug,
        title: module.title,
        ord,
        total: items.length,
        solved: 0,
        difficulty: items.length > 0 ? Math.max(...items.map((task) => task.difficulty)) : 0,
        status: "ahead" as const,
      };
    })
    .filter((view) => view.total > 0);

  let currentAssigned = false;
  for (const view of views) {
    if (view.solved === view.total) view.status = "solved";
    else if (!currentAssigned) { view.status = "current"; currentAssigned = true; }
    else view.status = "ahead";
  }

  // NxCourse читает ?view=list через useSearchParams — для SSG нужен Suspense.
  return <Suspense fallback={<div className="nx-skeleton-grid" aria-hidden="true"><div /><div /><div /></div>}><NxCourse views={views} /></Suspense>;
}
