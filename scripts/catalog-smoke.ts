import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const cookie = "php_ex_session=dev-catalog-smoke-token";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

interface Item {
  id: number;
  module: string;
  difficulty: number;
  solved_percent: number;
  status: string;
}

async function catalog(query: string) {
  const response = await fetch(`${base}/api/tasks?${query}`, { headers: { Cookie: cookie } });
  return (await response.json()) as { items: Item[]; total: number };
}

async function submit(taskId: number, code: string) {
  const posted = await fetch(`${base}/api/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ task_id: taskId, code }),
  }).then((r) => r.json() as Promise<{ submission_id: number }>);
  for (let attempt = 0; attempt < 240; attempt++) {
    const body = await fetch(`${base}/api/submissions/${posted.submission_id}`, { headers: { Cookie: cookie } })
      .then((r) => r.json() as Promise<{ status: string; verdict: string }>);
    if (body.status === "done") return body;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`submission ${posted.submission_id}: timeout`);
}

async function main() {
  const email = "catalog-smoke@php-ex.local";
  const user = await prisma.user.upsert({ where: { email }, create: { nick: "catalog-smoke", email }, update: {} });
  await prisma.session.upsert({
    where: { token: "dev-catalog-smoke-token" },
    create: { token: "dev-catalog-smoke-token", userId: user.id, expiresAt: new Date(Date.UTC(2099, 0, 1)) },
    update: { userId: user.id },
  });
  await prisma.submission.deleteMany({ where: { userId: user.id, taskId: { in: [1, 2, 20] } } });
  await prisma.taskProgress.deleteMany({ where: { userId: user.id, taskId: { in: [1, 2, 20] } } });
  await prisma.ratingEvent.deleteMany({ where: { userId: user.id } });
  await prisma.user.update({ where: { id: user.id }, data: { rating: 0 } });

  const filtered = await catalog("module=M4&difficulty=2&status=new&sort=solved_percent&order=desc");
  check("фильтр module + difficulty + status", filtered.items.every((item) => item.module === "M4" && item.difficulty === 2 && item.status === "new"));
  const percents = filtered.items.map((item) => item.solved_percent);
  check("сортировка solved_percent desc", percents.every((value, index) => index === 0 || percents[index - 1] >= value), JSON.stringify(percents));

  const empty = await catalog("module=M0&difficulty=5");
  check("пустое состояние каталога", empty.total === 0 && empty.items.length === 0);

  const before = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, select: { startedCount: true, solvedCount: true } });
  const wrong = `<?php\nfunction hello(): string { return "WRONG"; }`;
  const task1 = await submit(1, wrong);
  check("WA по задаче 1 → in_progress", task1.verdict === "WA");
  const task1Row = (await catalog("status=in_progress")).items.find((item) => item.id === 1);
  check("статус in_progress в каталоге", Boolean(task1Row), JSON.stringify(task1Row));

  const good = `<?php\nfunction add(int $a, int $b): int { return $a + $b; }`;
  const task2 = await submit(2, good);
  check("AC по задаче 2 → solved", task2.verdict === "AC");
  const solvedRows = (await catalog("status=solved")).items;
  check("статус solved в каталоге", solvedRows.some((item) => item.id === 2));
  const newRows = (await catalog("status=new")).items;
  check("задача 3 осталась new", newRows.some((item) => item.id === 3));

  const task20 = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, include: { solutions: true } });
  await submit(20, task20.solutions[0].code);
  const after = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, select: { startedCount: true, solvedCount: true } });
  check("started_count и solved_count выросли на 1", after.startedCount === before.startedCount + 1 && after.solvedCount === before.solvedCount + 1,
    `${before.startedCount}/${before.solvedCount} → ${after.startedCount}/${after.solvedCount}`);
  const row20 = (await catalog("module=M4&status=solved")).items.find((item) => item.id === 20);
  check("solved_percent пересчитан после AC", Boolean(row20) && (row20?.solved_percent ?? 0) > 0, `${row20?.solved_percent}%`);

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nCatalog smoke passed (9/9)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
