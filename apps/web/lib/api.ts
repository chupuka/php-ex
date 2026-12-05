/**
 * Единый клиентский слой запросов. STATIC_DEMO (GitHub Pages) вообще не делает
 * сетевых вызовов: сразу возвращает локальные данные. Иначе — безопасный JSON:
 * проверяем res.ok и content-type, пустой/битый ответ даёт fallback, а не
 * `SyntaxError: Unexpected end of JSON input`.
 *
 * Сюда же влит lib/catalog-client.ts: getCatalog / getMyProgress / invalidateProgress.
 */
import { INDEX_LEADERS, INDEX_TASKS, INDEX_TASK_COUNT } from "@/lib/catalog-index";
import { offlineProgress } from "@/lib/local-progress";
import { STATIC_DEMO } from "@/lib/static-mode";

type Init = RequestInit & { signal?: AbortSignal };

/** Статические моки для эндпоинтов, которые дёргает UI в демо-режиме. */
function demoFallback<T>(url: string): T | null {
  const path = url.split("?")[0];
  if (path === "/api/me") {
    if (typeof window === "undefined") return null;
    try {
      const nick = window.localStorage.getItem("php-ex:offline:nick") || "guest";
      const solved = Object.keys(JSON.parse(window.localStorage.getItem("php-ex:offline:solved") || "{}")).length;
      return { nick, rating: 0, streak: 0, solved, history: [] } as T;
    } catch { return { nick: "guest", rating: 0, streak: 0, solved: 0, history: [] } as T; }
  }
  if (path === "/api/auth/github/enabled") return { enabled: false } as T;
  if (path === "/api/rating") return {
    period: "all", rows: INDEX_LEADERS, me: null, total: INDEX_LEADERS.length, totalTasks: INDEX_TASK_COUNT,
  } as T;
  if (path === "/api/me/progress") return offlineProgress() as T;
  if (path === "/api/tasks/static") return { tasks: INDEX_TASKS, modules: [], total: INDEX_TASK_COUNT } as T;
  return null;
}

/**
 * Безопасный JSON-запрос: fallback при STATIC_DEMO, не-ok, не-JSON или пустом
 * теле. `fallback` явный аргумент имеет приоритет над встроенным демо-моком.
 */
export async function safeFetch<T>(url: string, fallback: T | (() => T | Promise<T>), init?: Init): Promise<T> {
  if (STATIC_DEMO) {
    const demo = demoFallback<T>(url);
    return (demo ?? resolve(fallback)) as T;
  }
  try {
    const res = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" }, ...init });
    if (!res.ok) return resolve(fallback);
    if (!(res.headers.get("content-type") ?? "").includes("application/json")) return resolve(fallback);
    const text = await res.text();
    if (!text) return resolve(fallback);
    return JSON.parse(text) as T;
  } catch {
    return resolve(fallback);
  }
}

/** Как safeFetch, но сохраняет HTTP-статус — для POST-форм с ошибками валидации. */
export async function safeResponse<T>(url: string, fallback: T, init?: Init): Promise<{ data: T; ok: boolean; status: number }> {
  if (STATIC_DEMO) return { data: resolve(fallback) as T, ok: false, status: 0 };
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const type = res.headers.get("content-type") ?? "";
    const text = type.includes("application/json") ? await res.text() : "";
    const data = (text ? JSON.parse(text) : fallback) as T;
    return { data: typeof data === "function" ? (data as () => T)() : data, ok: res.ok, status: res.status };
  } catch {
    return { data: resolve(fallback) as T, ok: false, status: 0 };
  }
}

function resolve<T>(value: T | (() => T | Promise<T>)): T | Promise<T> {
  return typeof value === "function" ? (value as () => T | Promise<T>)() : value;
}

/* =====================================================================
 * Каталог + прогресс (бывший lib/catalog-client.ts)
 * Источник справочника — лёгкий lib/catalog-index, НЕ полный снимок.
 * ===================================================================*/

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

export interface CatalogPayload {
  tasks: CatalogTask[];
  modules: Array<{ slug: string; title: string; theory: Array<{ id: number; idx: number; title: string; bodyMd: string; exampleCode: string }> }>;
  total: number;
}

export interface ProgressPayload {
  tasks: Record<number, string>;
  theory: Record<number, string>;
}

/** Статический справочник: API → лёгкий индекс на GitHub Pages. */
export function getCatalog(): Promise<CatalogPayload> {
  return safeFetch<CatalogPayload>("/api/tasks/static", {
    tasks: INDEX_TASKS as CatalogTask[],
    modules: [],
    total: INDEX_TASK_COUNT,
  });
}

/** Прогресс: API → localStorage в статической версии. */
export function getMyProgress(): Promise<ProgressPayload> {
  return safeFetch<ProgressPayload>("/api/me/progress", () => offlineProgress());
}

export function invalidateProgress(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("php-ex:auth-changed"));
}
