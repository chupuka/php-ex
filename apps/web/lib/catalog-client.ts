"use client";

import { safeFetch } from "@/lib/api";
import { OFFLINE_MODULES, OFFLINE_TASKS } from "@/lib/offline";
import { offlineProgress } from "@/lib/local-progress";

export interface CatalogTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount?: number;
  solvedCount?: number;
  solved_percent?: number;
  status?: "new" | "in_progress" | "solved";
}

interface CatalogPayload {
  tasks: CatalogTask[];
  modules: Array<{ slug: string; title: string; theory: Array<{ id: number; idx: number; title: string; bodyMd: string; exampleCode: string }> }>;
  total: number;
}

interface ProgressPayload {
  tasks: Record<number, string>;
  theory: Record<number, string>;
}

/** Статический справочник: API → локальный снимок на GitHub Pages. */
export function getCatalog(): Promise<CatalogPayload> {
  return safeFetch<CatalogPayload>("/api/tasks/static", {
    tasks: OFFLINE_TASKS as CatalogTask[],
    modules: OFFLINE_MODULES,
    total: OFFLINE_TASKS.length,
  });
}

/** Прогресс: API → localStorage в статической версии. */
export function getMyProgress(): Promise<ProgressPayload> {
  return safeFetch<ProgressPayload>("/api/me/progress", () => offlineProgress());
}

export function invalidateProgress(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("php-ex:auth-changed"));
}
