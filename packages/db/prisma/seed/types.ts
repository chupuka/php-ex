export interface SeedTest {
  input: unknown[];
  expected: unknown;
  open?: boolean;
}

export interface SeedSolution {
  title: string;
  code: string;
  note: string;
}

export interface SeedTask {
  id: number;
  module: string;
  title: string;
  difficulty: number;
  statement: string;
  signature: string;
  template: string;
  entrypoint: string;
  tests: SeedTest[];
  hints: [string, string];
  solutions: SeedSolution[];
}

export const t = (input: unknown[], expected: unknown, open = false): SeedTest => ({
  input,
  expected,
  open,
});

export const sol = (title: string, code: string, note: string): SeedSolution => ({ title, code, note });

/** Стандартный шаблон для функций: пользователь дописывает тело. */
export const fnTemplate = (signature: string) =>
  `<?php\n${signature} {\n    // допишите решение\n}\n`;

/** Шаблон для классов: сигнатура уже содержит объявление класса. */
export const classTemplate = (code: string) => `<?php\n${code}\n`;

export const SEED_MODULES = [
  { id: 1, slug: "M0", title: "Первый скрипт", ord: 0 },
  { id: 2, slug: "M1", title: "Типы и операторы", ord: 1 },
  { id: 3, slug: "M2", title: "Условия и циклы", ord: 2 },
  { id: 4, slug: "M3", title: "Функции и match", ord: 3 },
  { id: 5, slug: "M4", title: "Массивы (ядро)", ord: 4 },
  { id: 6, slug: "M5", title: "Строки и regex", ord: 5 },
  { id: 7, slug: "M6", title: "ООП: классы, enum, hooks", ord: 6 },
  { id: 8, slug: "M7", title: "Данные: JSON, CSV, PDO", ord: 7 },
] as const;
