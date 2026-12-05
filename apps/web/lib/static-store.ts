/**
 * Единый структурированный статический стор (слияние lib/offline.ts,
 * lib/static-catalog.ts и lib/local-progress.ts).
 *
 * Разделы:
 *  - CATALOG SNAPSHOT (тяжёлый): полный `catalog.generated.json` — задачи,
 *    модули с текстами теории, подсказки, эталоны. Подключать только на
 *    /tasks/[id] и /learn/[module]; лёгким роутам брать lib/catalog-index.ts.
 *  - LOCAL PROGRESS (лёгкий): localStorage. Живёт в ./local-progress и
 *    re-export'ится здесь; лёгкие потребители могут брать его напрямую.
 *  - DEMO JUDGE: локальная имитация проверки (статический GitHub Pages).
 */
import snapshot from "@/app/static/catalog.generated.json";
import { renderMarkdown } from "@/lib/markdown";

/* =====================================================================
 * Раздел 1. Полный снимок каталога (catalog.generated.json)
 * ===================================================================*/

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

/** Общедоступная задача без тяжёлых полей (совместимо с lib/static-catalog). */
export interface StaticTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount: number;
  solvedCount: number;
}

export interface StaticTheoryScreen {
  id: number;
  idx: number;
  title: string;
  bodyMd: string;
  exampleCode: string;
}

export interface StaticModule {
  slug: string;
  title: string;
  theory: StaticTheoryScreen[];
}

interface Snapshot {
  generatedAt: string;
  version: number;
  tasks: OfflineTask[];
  modules: OfflineModule[];
  leaders: Array<{ nick: string; rating: number; solved: number }>;
}

const data = snapshot as unknown as Snapshot;

/* --- full-snapshot exports (offline.ts) --- */
export const OFFLINE_TASKS: readonly OfflineTask[] = data.tasks;
export const OFFLINE_MODULES: readonly OfflineModule[] = data.modules;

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

/* --- static-catalog exports --- */
export const STATIC_TASKS: readonly StaticTask[] = data.tasks;
export const STATIC_MODULES: readonly StaticModule[] = data.modules;
export const CATALOG_GENERATED_AT = data.generatedAt;
export const CATALOG_VERSION = data.version;

export function getModule(slug: string): StaticModule | undefined {
  return STATIC_MODULES.find((module) => module.slug === slug);
}

export function getTheoryScreens(slug: string): StaticTheoryScreen[] {
  return getModule(slug)?.theory ?? [];
}

/* =====================================================================
 * Раздел 2. Локальный прогресс (localStorage), без снимка каталога
 * ===================================================================*/

export {
  KEY_TASKS, KEY_THEORY, KEY_CODE,
  offlineSolved, offlineTheorySolved, offlineTheoryCode,
  offlineSaveTheory, offlineSaveTask, offlineProgress,
} from "./local-progress";

/* =====================================================================
 * Раздел 3. Демо-проверка (статический режим GitHub Pages)
 * ===================================================================*/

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
