/**
 * Единый клиентский слой запросов. STATIC_DEMO (GitHub Pages) вообще не делает
 * сетевых вызовов: сразу возвращает локальные данные. Иначе — безопасный JSON:
 * проверяем res.ok и content-type, пустой/битый ответ даёт fallback, а не
 * `SyntaxError: Unexpected end of JSON input`.
 */
import { OFFLINE_LEADERS, OFFLINE_TASKS, offlineProgress } from "@/lib/offline";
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
    period: "all", rows: OFFLINE_LEADERS, me: null, total: OFFLINE_LEADERS.length, totalTasks: OFFLINE_TASKS.length,
  } as T;
  if (path === "/api/me/progress") return offlineProgress() as T;
  if (path === "/api/tasks/static") return { tasks: OFFLINE_TASKS, modules: [], total: OFFLINE_TASKS.length } as T;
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
