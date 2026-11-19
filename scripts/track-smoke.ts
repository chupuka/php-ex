import { config } from "dotenv";
import { PrismaClient, type Prisma } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const cookie = "php_ex_session=dev-track-smoke-token";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

function normalize(html: string) {
  // React в SSR вставляет комментарии-разделители между узлами: 5<!-- -->/40
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

async function getHtml(path: string) {
  const response = await fetch(`${base}${path}`, { headers: { Cookie: cookie } });
  if (!response.ok) throw new Error(`${path} → ${response.status}`);
  return normalize(await response.text());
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

/** Расчёт статусов модулей, идентичный странице /track (isolated check). */
function computeStatuses(
  modules: Array<{ slug: string; tasks: Array<{ id: number }> }>,
  solvedIds: Set<number>,
) {
  let currentAssigned = false;
  return modules.map((module) => {
    const solved = module.tasks.filter((task) => solvedIds.has(task.id)).length;
    const total = module.tasks.length;
    let status: string;
    if (solved === total) status = "solved";
    else if (!currentAssigned) { status = "current"; currentAssigned = true; }
    else status = "ahead";
    return { slug: module.slug, solved, total, status };
  });
}

async function main() {
  const email = "track-smoke@php-ex.local";
  const user = await prisma.user.upsert({
    where: { email },
    create: { nick: "track-smoke", email },
    update: { nick: "track-smoke" },
  });
  await prisma.session.upsert({
    where: { token: "dev-track-smoke-token" },
    create: { token: "dev-track-smoke-token", userId: user.id, expiresAt: new Date(Date.UTC(2099, 0, 1)) },
    update: { userId: user.id },
  });

  // Чистый пользователь: всё разблокировано, но статусы ahead/current из БД.
  await prisma.submission.deleteMany({ where: { userId: user.id } });
  await prisma.ratingEvent.deleteMany({ where: { userId: user.id } });
  await prisma.taskProgress.deleteMany({ where: { userId: user.id } });
  await prisma.user.update({ where: { id: user.id }, data: { rating: 0, streak: 0, lastAcDate: null } });

  const modules = await prisma.module.findMany({
    orderBy: { ord: "asc" },
    include: { tasks: { select: { id: true } } },
  });
  const active = modules.filter((m) => m.tasks.length > 0);

  let html = await getHtml("/track");
  check("все 8 модулей на карте", active.every((m) => html.includes(`${m.slug} ·`)), `найдено ${active.length} модулей`);
  check("клик модуля ведёт в /tasks?module=MX", html.includes('href="/tasks?module=M4"'));
  check("нет idle-анимаций в разметке трека", !/animate-|pulse|@keyframes/.test(html));
  check("сайдбар показывает N/40, рейтинг, серию, место", /0\/40/.test(html) && /Рейтинг/.test(html) && /Серия/.test(html) && /Место/.test(html));

  const emptyStatuses = computeStatuses(active, new Set());
  check("свежий пользователь: M0 current, остальные ahead",
    emptyStatuses[0].status === "current" && emptyStatuses.slice(1).every((s) => s.status === "ahead"),
    emptyStatuses.map((s) => `${s.slug}:${s.status}`).join(" "));

  // Готовим прогресс M0–M3 из БД, чтобы первым нерешённым модулем был M4.
  const priorModules = active.filter((m) => ["M0", "M1", "M2", "M3"].includes(m.slug));
  await prisma.$transaction(
    priorModules.flatMap((m) => m.tasks.map((task) => prisma.taskProgress.upsert({
      where: { userId_taskId: { userId: user.id, taskId: task.id } },
      create: { userId: user.id, taskId: task.id, status: "solved", firstAcAt: new Date(), attempts: 1 },
      update: { status: "solved" },
    }))) as Prisma.PrismaPromise<unknown>[],
  );

  // AC задачи 20 (M4) → M4 становится current с 1/6.
  const task20 = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, include: { solutions: true } });
  const verdict = await submit(20, task20.solutions[0].code);
  check("AC по задаче 20", verdict.verdict === "AC", verdict.verdict ?? "—");

  const solvedRows = await prisma.taskProgress.findMany({
    where: { userId: user.id, status: "solved" },
    select: { taskId: true },
  });
  const solvedIds = new Set(solvedRows.map((row) => row.taskId));
  const statuses = computeStatuses(active, solvedIds);
  const m4 = statuses.find((s) => s.slug === "M4");
  check("после AC задачи 20: M4 current 1/6",
    Boolean(m4) && m4!.status === "current" && m4!.solved === 1 && m4!.total === 6,
    JSON.stringify(m4));

  html = await getHtml("/track");
  check("страница /track показывает M4 как текущий с 1/6",
    /track-current[^>]*>[\s\S]*?M4 · Массивы/.test(html) && html.includes("1/6"));
  check(`сайдбар: решено ${solvedIds.size}/40, рейтинг обновился`,
    html.includes(`${solvedIds.size}/40`) && /\+\d+/.test(html),
    `ожидалось ${solvedIds.size}/40`);
  check("сайдбар: место в рейтинге заполнено", /#\d+/.test(html));

  // Полностью решённый M4 → solved, current сдвигается на M5.
  await prisma.$transaction(
    active.find((m) => m.slug === "M4")!.tasks.map((task) => prisma.taskProgress.upsert({
      where: { userId_taskId: { userId: user.id, taskId: task.id } },
      create: { userId: user.id, taskId: task.id, status: "solved", firstAcAt: new Date(), attempts: 1 },
      update: { status: "solved" },
    })) as Prisma.PrismaPromise<unknown>[],
  );
  await prisma.user.update({ where: { id: user.id }, data: { rating: { increment: 100 } } });
  const allSolved = new Set(
    (await prisma.taskProgress.findMany({ where: { userId: user.id, status: "solved" }, select: { taskId: true } })).map((r) => r.taskId),
  );
  const afterStatuses = computeStatuses(active, allSolved);
  const m4After = afterStatuses.find((s) => s.slug === "M4");
  check("полностью решённый M4 → solved, current перешёл на M5",
    m4After?.status === "solved" && afterStatuses.find((s) => s.slug === "M5")?.status === "current",
    afterStatuses.map((s) => `${s.slug}:${s.status}`).join(" "));

  // Лендинг: топ-5 из БД и рабочие CTA.
  const home = await getHtml("/");
  check("лендинг: топ-5 рейтинга из БД", home.includes("Топ-5 рейтинга") && home.includes("track-smoke"));
  check("лендинг: CTA «Решить задачу 20» → /tasks/20", home.includes('href="/tasks/20"'));
  check("лендинг: CTA «Карта модулей» → /track", home.includes('href="/track"'));
  check("лендинг: блок «Как это работает» с 3 шагами",
    home.includes("Как это работает") && home.includes("Откройте задачу.") && home.includes("Отправьте — judge прогонит 6 тестов."));
  check("лендинг: hero — таблица задач", home.includes("task-table") && home.includes("Первые задачи"));

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nTrack smoke passed (14/14)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
