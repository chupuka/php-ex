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
  verdict: "AC" | "WA" | "CE" | "RE";
  stdout: string;
  stderr: string;
  ms: number;
  expected?: string;
  /** Результаты по каждому из 6 тестов задачи (каскад в UI). */
  tests: Array<{
    n: number;
    is_open: boolean;
    input?: unknown[];
    expected?: unknown;
    actual?: unknown;
    got?: unknown;
    status: "OK" | "FAIL";
    timeMs: number;
    ms: number;
  }>;
  /** Номер теста, на котором упало решение (для WA). */
  failedTest?: number;
  saved: boolean;
}

/**
 * Эвристическая имитация проверки для статического демо-режима (GitHub Pages).
 * Мы НЕ исполняем пользовательский PHP в браузере: вместо этого проверяем
 * базовую валидность, сигнатуру и наличие ключевых конструкций из эталонов,
 * а результат показываем как каскад из 6 тестов.
 */
export async function mockJudge(task: OfflineTask | null, code: string): Promise<OfflineVerdict> {
  await new Promise((resolve) => setTimeout(resolve, 300));

  const trimmed = code.trim();
  const tests = task?.tests ?? [];
  const ms = 300;

  const makeTests = (status: "OK" | "FAIL", failedAt = 0, actual?: unknown): OfflineVerdict["tests"] =>
    tests.map((test, index) => {
      const failed = status === "FAIL" && (failedAt === 0 ? index === 0 : index === failedAt);
      return {
        n: test.n,
        is_open: test.is_open,
        input: test.input,
        expected: test.expected,
        actual: failed ? actual : test.expected,
        got: failed ? actual : test.expected,
        status: failed ? "FAIL" as const : "OK" as const,
        timeMs: 2 + index,
        ms: 2 + index,
      };
    });

  const fail = (verdict: "CE" | "WA" | "RE", stderr: string, failedAt = 0, actual?: unknown): OfflineVerdict => ({
    verdict,
    stdout: "",
    stderr,
    ms,
    expected: tests[0]?.expected === undefined ? undefined : JSON.stringify(tests[0].expected),
    tests: verdict === "CE" || verdict === "RE" ? makeTests("OK") : makeTests("FAIL", failedAt, actual),
    failedTest: verdict === "WA" ? (failedAt || 1) : undefined,
    saved: false,
  });

  if (!trimmed) return fail("RE", "Введите код");
  if (!trimmed.startsWith("<?php")) return fail("CE", "Ошибка синтаксиса: файл должен начинаться с <?php");
  if ((trimmed.match(/\{/g) ?? []).length !== (trimmed.match(/\}/g) ?? []).length) {
    return fail("CE", "Ошибка синтаксиса: несбалансированные фигурные скобки {}");
  }
  if ((trimmed.match(/\(/g) ?? []).length !== (trimmed.match(/\)/g) ?? []).length) {
    return fail("CE", "Ошибка синтаксиса: несбалансированные круглые скобки ()");
  }
  // Заглушка без реализации — самая частая «отправка ради проверки».
  // Проверяем ДО `;`: шаблон с закомментированным return не содержит ; и
  // должен давать понятное WA, а не «Ошибка синтаксиса».
  if (trimmed.includes("// допишите решение") && !/return\s|echo\s|yield\s|=>/.test(trimmed)) {
    return fail("WA", "Заглушка не заменена: допишите решение вместо комментария «// допишите решение»", 0, null);
  }
  if (!trimmed.includes(";")) {
    return fail("CE", "Ошибка синтаксиса: инструкция должна заканчиваться ;");
  }

  // Сигнатура: извлекаем имя функции/класса/enum из task.signature.
  const signature = task?.signature ?? "";
  const declared = signature.match(/\b(?:function|enum|class)\s+([A-Za-z_][A-Za-z0-9_]*)/);
  const declaredName = declared?.[1];
  if (declaredName && !new RegExp(`\\b(?:function|enum|class)\\s+${declaredName}\\b`).test(trimmed)) {
    return fail("WA", `Сигнатура не совпадает: ожидалось объявление «${declaredName}» из условия`, 0, null);
  }
  // Параметры функции из сигнатуры должны присутствовать в коде.
  const params = [...signature.matchAll(/\$([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]);
  const missingParams = params.filter((name) => !trimmed.includes(`$${name}`));
  if (missingParams.length > 0) {
    return fail("WA", `В сигнатуре отсутствуют параметры: ${missingParams.map((p) => `$${p}`).join(", ")}`, 0, null);
  }

  // Ключевые конструкции из эталонных решений. Имя функции и параметры
  // исключаем: они есть и в шаблоне, поэтому не доказывают реализацию.
  const solutions = task?.solutions ?? [];
  const ignored = new Set<string>([
    "php", "declare", "strict", "types", "function", "return", "class", "enum", "case",
    "public", "string", "int", "float", "bool", "array", "mixed", "void",
    ...(declaredName ? [declaredName.toLowerCase()] : []),
    ...params.map((name) => name.toLowerCase()),
  ]);
  const referenceTokens = new Set<string>();
  for (const solution of solutions) {
    const body = solution.code.replace(/\?\s*>\s*$/, "");
    for (const token of body.match(/[A-Za-z_][A-Za-z0-9_]{3,}/g) ?? []) {
      const lower = token.toLowerCase();
      if (!ignored.has(lower)) referenceTokens.add(lower);
    }
  }
  const codeTokens = new Set((trimmed.toLowerCase().match(/[a-z_][a-z0-9_]{3,}/g) ?? []));
  // Операции/функции из эталонов. `return` сюда НЕ входит: любой возврат
  // константы не должен считаться решением.
  const operators = ["array_sum", "implode", "match", "str_replace", "htmlspecialchars", "sprintf", "strlen", "count", "sort", "filter", "map", "reduce", "trim", "explode", "preg_match", "array_map", "array_filter", "number_format", "round", "abs", "intdiv"];
  const expectedLiterals = tests
    .filter((test) => test.expected !== undefined && (typeof test.expected === "string" || typeof test.expected === "number" || typeof test.expected === "boolean"))
    .map((test) => String(test.expected));
  const hasExpectedValue = expectedLiterals.some((literal) => trimmed.includes(literal));
  const hasOperation = operators.some((op) => trimmed.includes(op)) || /[+\-*/.]/.test(trimmed.replace(/function\s+\w+\s*\([^)]*\)\s*:\s*\w+/, ""));
  const hasReferenceSignal = [...referenceTokens].some((token) => codeTokens.has(token)) || hasOperation || hasExpectedValue;
  if (!hasReferenceSignal) {
    return fail("WA", "Решение не похоже на эталон: верните ожидаемое значение или используйте конструкции из условия", 0, actualFor(task, 0));
  }

  // Успех: все 6 тестов зелёные.
  return {
    verdict: "AC",
    stdout: "",
    stderr: "",
    ms,
    tests: makeTests("OK"),
    saved: false,
  };
}

/** değer для колонки «Получено» на первом тесте при заведомо неверном коде. */
function actualFor(task: OfflineTask | null, index: number): unknown {
  const expected = task?.tests?.[index]?.expected;
  if (typeof expected === "string") return "";
  if (typeof expected === "number") return 0;
  if (typeof expected === "boolean") return !expected;
  return null;
}
