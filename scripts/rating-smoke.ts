import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const cookie = "php_ex_session=dev-rank-smoke-token";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function post(code: string) {
  const response = await fetch(`${base}/api/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ task_id: 20, code }),
  });
  return (await response.json()) as { submission_id: number; cached?: boolean };
}

async function waitDone(id: number) {
  for (let attempt = 0; attempt < 240; attempt++) {
    const response = await fetch(`${base}/api/submissions/${id}`, { headers: { Cookie: cookie } });
    const body = (await response.json()) as { status: string; verdict: string | null; rating_delta: number | null };
    if (body.status === "done") return body;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`submission ${id}: timeout`);
}

const fetchRating = () => fetch(`${base}/api/rating?period=all`, { headers: { Cookie: cookie } }).then((r) => r.json() as Promise<{ rows: Array<{ nick: string; place: number; rating: number }>; me: { place: number; rating: number } | null }>);
const fetchMe = () => fetch(`${base}/api/me`, { headers: { Cookie: cookie } }).then((r) => r.json() as Promise<{ rating: number; history: Array<{ delta: number; reason: string }> }>);

async function main() {
  const email = "rank-smoke@php-ex.local";
  const user = await prisma.user.upsert({
    where: { email },
    create: { nick: "rank-smoke", email },
    update: { nick: "rank-smoke" },
  });
  await prisma.session.upsert({
    where: { token: "dev-rank-smoke-token" },
    create: { token: "dev-rank-smoke-token", userId: user.id, expiresAt: new Date(Date.UTC(2099, 0, 1)) },
    update: { userId: user.id },
  });
  await prisma.submission.deleteMany({ where: { userId: user.id } });
  await prisma.ratingEvent.deleteMany({ where: { userId: user.id } });
  await prisma.taskProgress.deleteMany({ where: { userId: user.id, taskId: 20 } });
  await prisma.user.update({ where: { id: user.id }, data: { rating: 0, streak: 0, lastAcDate: null } });

  const task = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, include: { solutions: true } });
  const first = await waitDone((await post(task.solutions[0].code)).submission_id);
  check("первая AC ★2: +20", first.verdict === "AC" && first.rating_delta === 20, `${first.verdict}, delta ${first.rating_delta}`);

  let board = await fetchRating();
  for (let attempt = 0; attempt < 20 && board.me === null; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    board = await fetchRating();
  }
  check("место в /rating обновилось без reload", board.me !== null && board.me.rating === 20 && board.me.place > 0,
    `me ${JSON.stringify(board.me)}`);
  const me = await fetchMe();
  check("история: событие ac", me.history.some((item) => item.reason === "ac" && item.delta === 20));

  const repeat = await waitDone((await post(task.solutions[1].code)).submission_id);
  check("повторная AC: 0", repeat.verdict === "AC" && repeat.rating_delta === 0, `delta ${repeat.rating_delta}`);
  const historyAfter = await fetchMe();
  check("история: «уже решено»", historyAfter.history.some((item) => item.reason === "already_solved" && item.delta === 0));

  const dummies: number[] = [];
  for (let index = 1; index <= 51; index++) {
    const dummy = await prisma.user.upsert({
      where: { email: `rank-dummy-${index}@php-ex.local` },
      create: { nick: `rank-dummy-${index}`, email: `rank-dummy-${index}@php-ex.local`, rating: 100 },
      update: { rating: 100 },
    });
    await prisma.taskProgress.upsert({
      where: { userId_taskId: { userId: dummy.id, taskId: 1 } },
      create: { userId: dummy.id, taskId: 1, status: "solved", firstAcAt: new Date() },
      update: { status: "solved" },
    });
    dummies.push(dummy.id);
  }

  const crowded = await fetchRating();
  check("строка «вы» вне топ-50 видна", crowded.rows.length === 50 && crowded.me !== null && crowded.me.place > 50,
    `rows ${crowded.rows.length}, me ${JSON.stringify(crowded.me)}`);
  check("строка «вы» не попала в топ-50", !crowded.rows.some((row) => row.nick === "rank-smoke"));

  await prisma.taskProgress.deleteMany({ where: { userId: { in: dummies } } });
  await prisma.user.deleteMany({ where: { id: { in: dummies } } });

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nRating smoke passed (8/8)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
