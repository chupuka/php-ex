/**
 * Локальный прогресс из localStorage — без импорта полного снимка каталога.
 * Отдельный лёгкий модуль; lib/static-store.ts re-export'ит его как часть
 * единого стора, а лёгкие роуты могут брать его напрямую, не тянув snapshot.
 */
export const KEY_TASKS = "php-ex:offline:solved";
export const KEY_THEORY = "php-ex:offline:theory";
export const KEY_CODE = "php-ex:offline:code";

type Store = Record<string, string>;

function read(key: string): Store {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(key) ?? "{}") as Store; } catch { return {}; }
}

function write(key: string, value: Store): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватный режим */ }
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
    tasks: Object.fromEntries([...offlineSolved()].map((id) => [id, "solved"])) as Record<number, string>,
    theory: Object.fromEntries([...offlineTheorySolved()].map((id) => [id, offlineTheoryCode(id) ?? ""])) as Record<number, string>,
  };
}
