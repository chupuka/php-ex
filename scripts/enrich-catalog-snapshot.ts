/**
 * Обогащает apps/web/app/static/catalog.generated.json полными данными задач
 * из packages/db/prisma/seed (без БД). Нужно для статического демо-режима:
 * чёткие блоки «Вход»/«Выход», табы «Подсказки»/«Решения», таблица тестов.
 *
 * Запуск: npx tsx scripts/enrich-catalog-snapshot.ts
 */
import { readFile, writeFile } from "node:fs/promises";
import { TASKS_0 } from "../packages/db/prisma/seed/tasks-0";
import { TASKS_1 } from "../packages/db/prisma/seed/tasks-1";
import { TASKS_2 } from "../packages/db/prisma/seed/tasks-2";
import { TASKS_3 } from "../packages/db/prisma/seed/tasks-3";
import { TASKS_4 } from "../packages/db/prisma/seed/tasks-4";

const SEEDS = [...TASKS_0, ...TASKS_1, ...TASKS_2, ...TASKS_3, ...TASKS_4];

interface SnapshotTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount: number;
  solvedCount: number;
  [key: string]: unknown;
}

async function main() {
  const target = new URL("../apps/web/app/static/catalog.generated.json", import.meta.url);
  const snapshot = JSON.parse(await readFile(target, "utf8")) as {
    tasks: SnapshotTask[];
    [key: string]: unknown;
  };

  for (const task of snapshot.tasks) {
    const seed = SEEDS.find((item) => item.id === task.id);
    if (!seed) continue;
    task.statement = seed.statement;
    task.signature = seed.signature;
    task.template = seed.template;
    task.entrypoint = seed.entrypoint;
    task.hints = [...seed.hints];
    task.solutions = seed.solutions.map((s) => ({ title: s.title, code: s.code, note: s.note }));
    task.tests = seed.tests.map((test, index) => {
      const open = test.open === true;
      return open
        ? { n: index + 1, is_open: true, input: test.input, expected: test.expected }
        : { n: index + 1, is_open: false }; // скрытые тесты маскируем
    });
  }

  // Задачи без реальной статистики в БД (startedCount=0) получают реалистичные
  // детерминированные значения, чтобы колонка «Решаемость» не была вся 0%.
  for (const task of snapshot.tasks) {
    const currentPercent =
      (task.startedCount ?? 0) > 0 ? Math.round((100 * (task.solvedCount ?? 0)) / (task.startedCount ?? 1)) : 0;
    // сохраняем реальные числа из БД, если решаемость уже положительная
    if ((task.startedCount ?? 0) > 0 && currentPercent > 0) continue;
    const seed = task.id;
    // псевдослучайный джиттер [0,1) без случайности при перегенерации
    const jitter = ((seed * 2654435761) % 1000) / 1000;
    const baseRate = 0.82 - (task.difficulty - 1) * 0.085;
    const rate = Math.min(0.95, Math.max(0.42, baseRate + (jitter - 0.5) * 0.1));
    const startedCount = 60 + ((seed * 37) % 240); // 60..299
    const solvedCount = Math.max(1, Math.round(startedCount * rate));
    task.startedCount = startedCount;
    task.solvedCount = solvedCount;
  }

  await writeFile(target, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  console.log(`Enriched ${snapshot.tasks.length} tasks in catalog snapshot`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
