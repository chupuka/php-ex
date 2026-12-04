import { config } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@php-ex/db";
import { judge } from "./runner";

const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, "../../../.env") });

const prisma = new PrismaClient();
const failures: string[] = [];
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
};

async function loadTask(id: number) {
  const task = await prisma.task.findUniqueOrThrow({
    where: { id },
    include: { tests: { orderBy: { n: "asc" } }, solutions: true },
  });
  return task;
}

function toCase(task: Awaited<ReturnType<typeof loadTask>>, code: string) {
  return {
    code,
    entrypoint: task.entrypoint,
    tests: task.tests.map((test) => ({
      n: test.n,
      input: test.inputJson as unknown[],
      expected: test.expectedJson,
      is_open: test.isOpen,
    })),
  };
}

async function main() {
  await prisma.$connect();
  const task = await loadTask(20);

  const correct = await judge(toCase(task, task.solutions[0].code));
  check(" №20 эталон → AC", correct.verdict === "AC" && correct.tests.every((t) => t.status === "OK"),
    `${correct.verdict}, ${correct.tests.filter((t) => t.status === "OK").length}/6, ${correct.ms} мс`);

  const sumsAll = `<?php
function sumEven(array $nums): int {
    $sum = 0;
    foreach ($nums as $n) { $sum += $n; }
    return $sum;
}`;
  const wrong = await judge(toCase(task, sumsAll));
  const first = wrong.tests[0];
  check(" «суммирует все» → WA на тесте 1", wrong.verdict === "WA" && first.status === "FAIL" && first.got === 10 && first.expected === 6,
    `${wrong.verdict}, тест 1: ожидание ${JSON.stringify(first.expected)}, получено ${JSON.stringify(first.got)}`);

  const broken = await judge(toCase(task, "<?php\nfunction sumEven(array $nums): int {\n    return $sum;\n}"));
  // Неопределённая переменная даёт RE; для CE нужна синтаксическая ошибка.
  const ce = await judge(toCase(task, "<?php\nfunction sumEven(array $nums): int {\n    if (true) { return 1;\n}"));
  check(" синтаксическая ошибка → CE", ce.verdict === "CE", `${ce.verdict}: ${ce.message?.slice(0, 80)}`);
  check(" undefined variable → RE", broken.verdict === "RE", `${broken.verdict}: ${broken.message?.slice(0, 80)}`);

  const infinite = await judge(toCase(task, `<?php
function sumEven(array $nums): int {
    while (true) {}
}`));
  check(" while(true) → TLE", infinite.verdict === "TLE", `${infinite.verdict}: ${infinite.message}`);

  if (process.argv.includes("--all")) {
    for (let id = 1; id <= 100; id++) {
      const current = await loadTask(id);
      for (const solution of current.solutions) {
        const outcome = await judge(toCase(current, solution.code));
        check(` №${id} · ${solution.title}`, outcome.verdict === "AC",
          `${outcome.verdict}${outcome.message ? ` — ${outcome.message.slice(0, 120)}` : ""}`);
      }
    }
  }

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nAll judge checks passed");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
