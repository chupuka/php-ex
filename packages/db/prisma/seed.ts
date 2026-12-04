import { config } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "../src/index";
import { SEED_MODULES, type SeedTask } from "./seed/types";
import { TASKS_0 } from "./seed/tasks-0";
import { TASKS_1 } from "./seed/tasks-1";
import { TASKS_2 } from "./seed/tasks-2";
import { TASKS_3 } from "./seed/tasks-3";
import { TASKS_4 } from "./seed/tasks-4";
import { THEORY_SCREENS, theorySketch } from "./seed/theory";
import { THEORY_MORE } from "./seed/theory-more";

const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, "../../../.env") });

const prisma = new PrismaClient();
const ALL_TASKS: SeedTask[] = [...TASKS_0, ...TASKS_1, ...TASKS_2, ...TASKS_3, ...TASKS_4];

function validate(tasks: SeedTask[]): void {
  if (tasks.length !== 100) throw new Error(`expected 100 tasks, got ${tasks.length}`);
  const ids = tasks.map((task) => task.id);
  for (let id = 1; id <= 100; id++) {
    if (!ids.includes(id)) throw new Error(`missing task id ${id}`);
  }
  for (const task of tasks) {
    if (task.tests.length !== 6) throw new Error(`task ${task.id}: expected 6 tests, got ${task.tests.length}`);
    if (task.tests.filter((test) => test.open).length !== 2) {
      throw new Error(`task ${task.id}: expected 2 open tests`);
    }
    if (task.hints.length !== 2) throw new Error(`task ${task.id}: expected 2 hints`);
    if (task.solutions.length !== 3) throw new Error(`task ${task.id}: expected 3 solutions`);
    if (!task.template.includes("<?php")) throw new Error(`task ${task.id}: template has no PHP open tag`);
    if (!task.statement || !task.signature || !task.entrypoint) {
      throw new Error(`task ${task.id}: incomplete content`);
    }
  }
}

async function main() {
  validate(ALL_TASKS);

  for (const module of SEED_MODULES) {
    await prisma.module.upsert({
      where: { slug: module.slug },
      create: { id: module.id, slug: module.slug, title: module.title, ord: module.ord },
      update: { title: module.title, ord: module.ord },
    });
  }

  const moduleBySlug = new Map(
    (await prisma.module.findMany()).map((module) => [module.slug, module.id]),
  );

  for (const task of ALL_TASKS) {
    const moduleId = moduleBySlug.get(task.module);
    if (!moduleId) throw new Error(`unknown module ${task.module}`);

    await prisma.task.upsert({
      where: { id: task.id },
      create: {
        id: task.id,
        moduleId,
        title: task.title,
        difficulty: task.difficulty,
        statementMd: task.statement,
        signature: task.signature,
        template: task.template,
        entrypoint: task.entrypoint,
      },
      update: {
        moduleId,
        title: task.title,
        difficulty: task.difficulty,
        statementMd: task.statement,
        signature: task.signature,
        template: task.template,
        entrypoint: task.entrypoint,
      },
    });

    // Контент полностью пересоздаётся: seed идемпотентен и отражает правки author-контента.
    await prisma.$transaction([
      prisma.test.deleteMany({ where: { taskId: task.id } }),
      prisma.hint.deleteMany({ where: { taskId: task.id } }),
      prisma.solution.deleteMany({ where: { taskId: task.id } }),
    ]);

    await prisma.test.createMany({
      data: task.tests.map((test, index) => ({
        taskId: task.id,
        n: index + 1,
        inputJson: test.input as never,
        expectedJson: test.expected as never,
        isOpen: test.open === true,
      })),
    });

    await prisma.hint.createMany({
      data: task.hints.map((text, index) => ({
        taskId: task.id,
        level: index + 1,
        cost: index === 0 ? 5 : 15,
        text,
      })),
    });

    await prisma.solution.createMany({
      data: task.solutions.map((solution) => ({
        taskId: task.id,
        title: solution.title,
        code: solution.code,
        note: solution.note,
      })),
    });
  }

  for (const screen of [...THEORY_SCREENS, ...THEORY_MORE]) {
    const moduleId = moduleBySlug.get(screen.module);
    if (!moduleId) throw new Error(`unknown theory module ${screen.module}`);
    const bodyMd = `${screen.body}\n\n${screen.points.map((point) => `- ${point}`).join("\n")}`;
    const data = {
      moduleId,
      title: screen.title,
      bodyMd,
      exampleCode: screen.code,
      sketchSvg: theorySketch(screen.module),
    };
    await prisma.theoryScreen.upsert({
      where: { moduleId_idx: { moduleId, idx: screen.idx } },
      create: { idx: screen.idx, ...data },
      update: data,
    });
  }

  // Стабильный seed-аккаунт и сессия для API-сценария §15 (T04).
  const seedUser = await prisma.user.upsert({
    where: { email: "seed@php-ex.local" },
    create: { nick: "seed", email: "seed@php-ex.local", role: "user" },
    update: { nick: "seed" },
  });

  await prisma.session.upsert({
    where: { token: "dev-seed-token" },
    create: {
      token: "dev-seed-token",
      userId: seedUser.id,
      expiresAt: new Date(Date.UTC(2099, 0, 1)),
    },
    update: { userId: seedUser.id },
  });

  const counts = {
    modules: await prisma.module.count(),
    tasks: await prisma.task.count(),
    tests: await prisma.test.count(),
    hints: await prisma.hint.count(),
    solutions: await prisma.solution.count(),
    theoryScreens: await prisma.theoryScreen.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
