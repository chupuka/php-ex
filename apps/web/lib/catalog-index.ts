/**
 * Лёгкий справочник для роутов, которым не нужны теория/тесты/решения.
 * Полный снимок (catalog.generated.json) живёт в lib/static-store.ts и грузится
 * только на /tasks/[id] и /learn/[module].
 */
import index from "@/app/static/catalog-index.generated.json";

export interface IndexTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount: number;
  solvedCount: number;
}

export interface IndexLeader {
  nick: string;
  rating: number;
  solved: number;
}

export interface IndexModule {
  slug: string;
  title: string;
}

export const INDEX_TASKS: readonly IndexTask[] = index.tasks;
export const INDEX_LEADERS: readonly IndexLeader[] = index.leaders;
export const INDEX_MODULES: readonly IndexModule[] = index.modules;
export const INDEX_TASK_COUNT = index.tasks.length;

/* Локальный прогресс (localStorage) — тоже лёгкий, без полного снимка. */
export {
  offlineSolved, offlineTheorySolved, offlineTheoryCode,
  offlineSaveTheory, offlineSaveTask, offlineProgress,
  KEY_TASKS, KEY_THEORY, KEY_CODE,
} from "./local-progress";
