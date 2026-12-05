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

/** Ключи localStorage, чтобы режим не пересекался с реальным прогрессом. */
const KEY_TASKS = "php-ex:offline:solved";
const KEY_THEORY = "php-ex:offline:theory";
const KEY_CODE = "php-ex:offline:code";

type Store = Record<string, string>;

function read(key: string): Store {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "{}") as Store;
  } catch {
    return {};
  }
}

function write(key: string, value: Store): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* приватный режим — прогресс просто не сохранится */
  }
}

export function offlineSolved(): Set<number> {
  return new Set(Object.keys(read(KEY_TASKS)).map(Number));
}

export function offlineTheorySolved(): Set<number> {
  return new Set(Object.keys(read(KEY_THEORY)).map(Number));
}

export function offlineTheoryCode(screenId: number): string | undefined {
  return read(KEY_CODE)[String(screenId)];
}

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

export function offlineSaveTheory(screenId: number, code: string): void {
  const codes = read(KEY_CODE);
  const solved = read(KEY_THEORY);
  codes[String(screenId)] = code;
  solved[String(screenId)] = new Date().toISOString();
  write(KEY_CODE, codes);
  write(KEY_THEORY, solved);
}

export function offlineSaveTask(taskId: number): void {
  const solved = read(KEY_TASKS);
  solved[String(taskId)] = new Date().toISOString();
  write(KEY_TASKS, solved);
}

export function offlineProgress() {
  return {
    tasks: Object.fromEntries([...offlineSolved()].map((id) => [id, "solved"])),
    theory: Object.fromEntries(
      [...offlineTheorySolved()].map((id) => [id, offlineTheoryCode(id) ?? ""]),
    ),
  };
}
