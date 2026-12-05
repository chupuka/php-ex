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

  await writeFile(target, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  console.log(`Enriched ${snapshot.tasks.length} tasks in catalog snapshot`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
