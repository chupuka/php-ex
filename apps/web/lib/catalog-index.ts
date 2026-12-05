/**
 * Лёгкий справочник для роутов, которым не нужны теория/тесты/решения.
 * Полный снимок (catalog.generated.json) остаётся в lib/offline.ts и грузится
 * только на /tasks/[id], /learn/*, /tasks, /u/*.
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

export const INDEX_TASKS: readonly IndexTask[] = index.tasks;
export const INDEX_LEADERS: readonly IndexLeader[] = index.leaders;
export const INDEX_TASK_COUNT = index.tasks.length;
