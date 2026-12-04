/** Проверка author-контента без БД — можно гнать в CI до поднимания инфраструктуры. */
import { TASKS_0 } from "../prisma/seed/tasks-0";
import { TASKS_1 } from "../prisma/seed/tasks-1";
import { TASKS_2 } from "../prisma/seed/tasks-2";
import { TASKS_3 } from "../prisma/seed/tasks-3";
import { TASKS_4 } from "../prisma/seed/tasks-4";

const tasks = [...TASKS_0, ...TASKS_1, ...TASKS_2, ...TASKS_3, ...TASKS_4];
const problems: string[] = [];

if (tasks.length !== 100) problems.push(`expected 100 tasks, got ${tasks.length}`);

for (const task of tasks) {
  if (task.tests.length !== 6) problems.push(`task ${task.id}: ${task.tests.length} tests`);
  if (task.tests.filter((test) => test.open).length !== 2) problems.push(`task ${task.id}: open tests != 2`);
  if (task.tests.some((test, index) => test.n === undefined && index > 5)) problems.push(`task ${task.id}: bad test`);
  if (task.hints.length !== 2) problems.push(`task ${task.id}: ${task.hints.length} hints`);
  if (task.solutions.length !== 3) problems.push(`task ${task.id}: ${task.solutions.length} solutions`);
  if (!task.template.includes("<?php")) problems.push(`task ${task.id}: no PHP tag`);
  if (task.solutions.some((solution) => !solution.code.includes("<?php"))) {
    problems.push(`task ${task.id}: solution without PHP tag`);
  }
  const ids = new Set(tasks.map((item) => item.id));
  if (ids.size !== 100) problems.push("duplicate task ids");
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Content OK: ${tasks.length} tasks, ${tasks.reduce((n, t) => n + t.tests.length, 0)} tests, ` +
      `${tasks.reduce((n, t) => n + t.hints.length, 0)} hints, ` +
      `${tasks.reduce((n, t) => n + t.solutions.length, 0)} solutions`,
  );
}
