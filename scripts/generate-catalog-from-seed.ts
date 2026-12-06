/**
 * Seed-based регенерация снимка каталога без PostgreSQL/Docker.
 * Используется generate-catalog.mjs, когда демон Docker недоступен:
 * справочные данные (задачи/модули/теория) берутся из packages/db/prisma/seed/*,
 * а статистка и лидеры сохраняются из уже существующего снимка.
 */
import { readFile, writeFile } from "node:fs/promises";
import { TASKS_0 } from "../packages/db/prisma/seed/tasks-0";
import { TASKS_1 } from "../packages/db/prisma/seed/tasks-1";
import { TASKS_2 } from "../packages/db/prisma/seed/tasks-2";
import { TASKS_3 } from "../packages/db/prisma/seed/tasks-3";
import { TASKS_4 } from "../packages/db/prisma/seed/tasks-4";
import { SEED_MODULES } from "../packages/db/prisma/seed/types";
import { THEORY_SCREENS } from "../packages/db/prisma/seed/theory";
import { THEORY_MORE } from "../packages/db/prisma/seed/theory-more";

const ALL_TASKS = [...TASKS_0, ...TASKS_1, ...TASKS_2, ...TASKS_3, ...TASKS_4];

function shortDescription(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  let depth = 0;
  for (let i = 0; i < flat.length; i += 1) {
    const ch = flat[i];
    if (ch === "`") depth = 1 - depth;
    if (ch === "." && depth === 0) return flat.slice(0, i + 1);
  }
  return flat.length > 96 ? `${flat.slice(0, 96).trimEnd()}…` : flat;
}

async function main() {
  const target = new URL("../apps/web/app/static/catalog.generated.json", import.meta.url);
  const snapshot = JSON.parse(await readFile(target, "utf8")) as {
    tasks: Array<{ id: number; startedCount?: number; solvedCount?: number }>;
    modules: Array<{ slug: string; title?: string }>;
    leaders: unknown;
    [key: string]: unknown;
  };

  const byId = new Map(snapshot.tasks.map((task) => [task.id, task]));
  snapshot.tasks = ALL_TASKS.map((task) => ({
    id: task.id,
    title: task.title,
    module: task.module,
    difficulty: task.difficulty,
    description: shortDescription(task.statement),
    startedCount: byId.get(task.id)?.startedCount ?? 0,
    solvedCount: byId.get(task.id)?.solvedCount ?? 0,
  }));

  snapshot.modules = SEED_MODULES.map((module) => ({
    slug: module.slug,
    title: module.title,
    theory: [...THEORY_SCREENS, ...THEORY_MORE]
      .filter((screen) => screen.module === module.slug)
      .sort((a, b) => a.idx - b.idx)
      .map((screen) => ({
        id: screen.idx,
        idx: screen.idx,
        title: screen.title,
        bodyMd: `${screen.body}\n\n${screen.points.map((point) => `- ${point}`).join("\n")}`,
        exampleCode: screen.code,
      })),
  }));

  snapshot.generatedAt = new Date().toISOString();

  await writeFile(target, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  console.log(`Seed snapshot: ${snapshot.tasks.length} tasks, ${snapshot.modules.length} modules → ${target.pathname}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
