"use client";

import { apiGetJson, apiGetJsonSWR } from "@/lib/api-cache";
import { OFFLINE_MODULES, OFFLINE_TASKS, offlineProgress } from "@/lib/offline";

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

export const CATALOG_TTL = 24 * 60 * 60 * 1000;
export const PROGRESS_TTL = 15_000;

/** Статический справочник: API → локальный снимок на GitHub Pages. */
export function getCatalog(): Promise<CatalogPayload> {
  return apiGetJsonSWR<CatalogPayload>("/api/tasks/static", { ttlMs: CATALOG_TTL }).catch(() => ({
    tasks: OFFLINE_TASKS as CatalogTask[],
    modules: OFFLINE_MODULES,
    total: OFFLINE_TASKS.length,
  }));
}

/** Прогресс: API → localStorage в статической версии. */
export function getMyProgress(): Promise<ProgressPayload> {
  return apiGetJson<ProgressPayload>("/api/me/progress", { ttlMs: PROGRESS_TTL }).catch(() => offlineProgress());
}

export function invalidateProgress(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("php-ex:auth-changed"));
}
