import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

function cookieHeader(setCookies: string[]): string {
  return setCookies.map((value) => value.split(";")[0]).join("; ");
}

async function post(path: string, body: unknown, cookie?: string) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  const text = await response.text();
  let json: Record<string, unknown> = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /* redirect */ }
  return { response, json, setCookies: response.headers.getSetCookie?.() ?? [] };
}

async function waitDone(id: number, cookie: string) {
  for (let attempt = 0; attempt < 240; attempt++) {
    const response = await fetch(`${base}/api/submissions/${id}`, { headers: { Cookie: cookie } });
    const body = await response.json() as { status: string; verdict: string | null; rating_delta: number | null };
    if (body.status === "done") return body;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`submission ${id}: timeout`);
}

async function main() {
  const solutions = await prisma.task.findMany({
    where: { id: { in: [1, 2, 3, 4] } },
    include: { solutions: { take: 1 } },
    orderBy: { id: "asc" },
  });

  // Гость: 3 задачи, без рейтинга.
  let cookie = "";
  const solvedIds: number[] = [];
  for (let index = 0; index < 3; index++) {
    const task = solutions[index];
    const posted = await post("/api/submissions", { task_id: task.id, code: task.solutions[0].code }, cookie || undefined);
    if (posted.setCookies.length) cookie = cookieHeader(posted.setCookies);
    check(`гость: отправка задачи ${task.id} принята`, posted.response.status === 202, `${posted.response.status} ${JSON.stringify(posted.json).slice(0, 100)}`);
    const done = await waitDone(posted.json.submission_id as number, cookie);
    check(`гость: AC по задаче ${task.id}, delta=0`, done.verdict === "AC" && done.rating_delta === 0, `${done.verdict}, delta ${done.rating_delta}`);
    solvedIds.push(task.id);
  }

  check("гостевая cookie установлена", cookie.includes("php_ex_guest"), cookie.slice(0, 80));

  const guestToken = cookie.match(/php_ex_guest=([^;]+)/)?.[1] ?? "";
  const guest = await prisma.user.findUnique({ where: { guestToken } });
  check("гость создан в БД как is_guest", Boolean(guest?.isGuest), `${guest?.id} ${guest?.nick}`);
  check("рейтинг гостя не вырос", guest?.rating === 0, `${guest?.rating}`);
  const guestEvents = await prisma.ratingEvent.count({ where: { userId: guest!.id } });
  check("у гостя нет rating_event", guestEvents === 0, `${guestEvents}`);

  // 4-я задача заблокирована.
  const fourth = solutions[3];
  const blocked = await post("/api/submissions", { task_id: fourth.id, code: fourth.solutions[0].code }, cookie);
  check("4-я задача → GUEST_LIMIT 403", blocked.response.status === 403 && (blocked.json.error as { code?: string })?.code === "GUEST_LIMIT", `${blocked.response.status} ${JSON.stringify(blocked.json).slice(0,120)}`);
  check("модалка: сообщение о лимите", JSON.stringify(blocked.json).includes("Решено 3 задачи бесплатно"));

  // «Позже» не обходит лимит: повторная отправка снова 403.
  const retry = await post("/api/submissions", { task_id: fourth.id, code: fourth.solutions[0].code }, cookie);
  check("«Позже» не обходит лимит", retry.response.status === 403, `${retry.response.status}`);

  // Гость не покупает подсказки.
  const hint = await prisma.hint.findFirst({ where: { taskId: 1 } });
  const hintPost = await post(`/api/tasks/1/hints/${hint!.level}`, { confirm: true }, cookie);
  check("гость не покупает подсказку", hintPost.response.status === 401 || hintPost.response.status === 403, `${hintPost.response.status}`);

  // Гость не попадает в лидеры.
  const board = await fetch(`${base}/api/rating`).then((r) => r.json() as Promise<{ rows: Array<{ nick: string }> }>);
  check("гость отсутствует в лидерах", !board.rows.some((row) => row.nick === guest!.nick));

  // Регистрация: перенос гостевых AC и начисление рейтинга.
  const stamp = Date.now().toString().slice(-8);
  const email = `guest-merge-${stamp}@php-ex.local`;
  const nick = `merge_${stamp}`;
  const register = await post("/api/auth/register", { nick, email, password: "StrongPass123!" }, cookie);
  const migration = register.json.migration as { migrated: boolean; credited: number; tasks: number } | undefined;
  check("регистрация перенесла гостевые AC", register.response.status === 201 && migration?.migrated === true && migration.tasks === 3, JSON.stringify(migration));
  check("начислен рейтинг за 3 перенесённых AC", (migration?.credited ?? 0) > 0, `${migration?.credited}`);

  const user = await prisma.user.findUnique({ where: { email } });
  check("рейтинг пользователя = сумме переноса", user?.rating === migration?.credited, `${user?.rating} vs ${migration?.credited}`);
  const moved = await prisma.taskProgress.count({ where: { userId: user!.id, status: "solved" } });
  check("task_progress перенесён", moved === 3, `${moved}`);
  const events = await prisma.ratingEvent.findMany({ where: { userId: user!.id } });
  check("rating_event помечены как перенесённые", events.length === 3 && events.every((event) => event.migratedFromGuest), `${events.length}`);

  // Повторный login не дублирует перенос и очки.
  const login = await post("/api/auth/login", { email, password: "StrongPass123!" }, cookie);
  const repeatMigration = login.json.migration as { migrated: boolean; credited: number } | undefined;
  check("повторный вход не дублирует перенос", repeatMigration?.migrated === false && repeatMigration.credited === 0, JSON.stringify(repeatMigration));
  const after = await prisma.user.findUnique({ where: { email } });
  check("рейтинг не удвоился", after?.rating === migration?.credited, `${after?.rating}`);

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nGuest smoke passed (20/20)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
