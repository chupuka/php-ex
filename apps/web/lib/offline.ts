import snapshot from "@/app/static/catalog.generated.json";
import { renderMarkdown } from "@/lib/markdown";

/**
 * Автономный режим GitHub Pages: бэкенда нет, все данные берём из локального
 * снимка, а проверку кода имитируем в браузере. Работает поверх тех же API-
 * путей — вызывающий код не знает, ответ пришёл от сервера или из fallback.
 */

export interface OfflineTest {
  n: number;
  is_open: boolean;
  input?: unknown[];
  expected?: unknown;
}

export interface OfflineSolution {
  title: string;
  code: string;
  note: string;
}

export interface OfflineTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount: number;
  solvedCount: number;
  /** Полные данные из статического снимка (демо-режим). */
  statement?: string;
  signature?: string;
  template?: string;
  entrypoint?: string;
  hints?: string[];
  solutions?: OfflineSolution[];
  tests?: OfflineTest[];
}

export interface OfflineModule {
  slug: string;
  title: string;
  theory: Array<{ id: number; idx: number; title: string; bodyMd: string; exampleCode: string }>;
}

const data = snapshot as unknown as {
  tasks: OfflineTask[];
  modules: OfflineModule[];
  leaders: Array<{ nick: string; rating: number; solved: number }>;
};

export const OFFLINE_TASKS = data.tasks;
export const OFFLINE_MODULES = data.modules;

/** Реальные ники/рейтинг из локального снимка — ничего не выдумываем. */
export const OFFLINE_LEADERS = data.leaders.map((row, index) => ({
  ...row,
  place: index + 1,
  lastAc: null,
}));

export function offlineTask(id: number): OfflineTask | undefined {
  return OFFLINE_TASKS.find((task) => task.id === id);
}

export function offlineModule(slug: string): OfflineModule | undefined {
  return OFFLINE_MODULES.find((module) => module.slug === slug);
}

export function offlineTheoryHtml(slug: string, screenId: number): string | null {
  const screen = offlineModule(slug)?.theory.find((item) => item.id === screenId);
  return screen ? renderMarkdown(screen.bodyMd) : null;
}

/** Локальный прогресс вынесен без JSON-снимка — см. lib/local-progress.ts. */
export {
  offlineSolved, offlineTheorySolved, offlineTheoryCode,
  offlineSaveTheory, offlineSaveTask, offlineProgress,
  KEY_TASKS, KEY_THEORY, KEY_CODE,
} from "./local-progress";

export interface OfflineVerdict {
  verdict: "AC" | "WA" | "RE";
  stdout: string;
  stderr: string;
  ms: number;
  expected?: string;
  saved: boolean;
}

/**
 * Минимальная «проверка»: 300 мс задержки и AC, если введён непустой PHP-код.
 * Никакого выполнения пользовательского кода в браузере — это демо-режим.
 */
export async function mockJudge(code: string): Promise<OfflineVerdict> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  const trimmed = code.trim();
  if (!trimmed) {
    return { verdict: "RE", stdout: "", stderr: "Введите код", ms: 300, saved: false };
  }
  return { verdict: "AC", stdout: "", stderr: "", ms: 300, saved: false };
}
