import { NxCourse } from "@/components/nx/nx-course";
import { OFFLINE_MODULES, OFFLINE_TASKS } from "@/lib/offline";

interface ModuleView {
  slug: string;
  title: string;
  ord: number;
  total: number;
  solved: number;
  difficulty: number;
  status: "solved" | "current" | "ahead";
}

/** Единый раздел «Курс» (`/tasks`). SSG: без loading/fallback в DOM. */
export default function TasksPage() {
  const views: ModuleView[] = OFFLINE_MODULES
    .map((module, ord) => {
      const items = OFFLINE_TASKS.filter((task) => task.module === module.slug);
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

  return <NxCourse views={views} />;
}
