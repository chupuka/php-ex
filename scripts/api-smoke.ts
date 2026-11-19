import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const cookieA = "php_ex_session=dev-seed-token";
const cookieB = "php_ex_session=dev-smoke-b-token";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function post(code: string, cookie: string) {
  const response = await fetch(`${base}/api/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ task_id: 20, code }),
  });
  return {
    status: response.status,
    body: (await response.json()) as { submission_id: number; cached?: boolean; error?: unknown },
  };
}

async function waitVerdict(id: number, cookie: string) {
  for (let attempt = 0; attempt < 240; attempt++) {
    const response = await fetch(`${base}/api/submissions/${id}`, { headers: { Cookie: cookie } });
    const body = (await response.json()) as {
      status: string;
      verdict: string | null;
      ms: number | null;
      msg: string | null;
      tests: Array<{ n: number; status: string; expected?: unknown; got?: unknown }>;
    };
    if (body.status === "done") return body;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`submission ${id}: timeout`);
}

const ratingOf = async (userId: number) =>
  (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).rating;

async function resetUser(nick: string, email: string, token: string) {
  const user = await prisma.user.upsert({
    where: { email },
    create: { nick, email },
    update: { nick },
  });
  await prisma.session.upsert({
    where: { token },
    create: { token, userId: user.id, expiresAt: new Date(Date.UTC(2099, 0, 1)) },
    update: { userId: user.id },
  });
  await prisma.submission.deleteMany({ where: { userId: user.id, taskId: 20 } });
  await prisma.ratingEvent.deleteMany({ where: { userId: user.id, taskId: 20 } });
  await prisma.taskProgress.deleteMany({ where: { userId: user.id, taskId: 20 } });
  await prisma.user.update({ where: { id: user.id }, data: { rating: 0, streak: 0, lastAcDate: null } });
  return user;
}

async function main() {
  const userA = await resetUser("seed", "seed@php-ex.local", "dev-seed-token");
  const userB = await resetUser("smoke-b", "smoke-b@php-ex.local", "dev-smoke-b-token");
  await prisma.task.update({ where: { id: 20 }, data: { solvedCount: 0, startedCount: 0 } });

  const task = await prisma.task.findUniqueOrThrow({ where: { id: 20 }, include: { solutions: true } });
  const correct = task.solutions[0].code;

  const first = await post(correct, cookieA);
  check("POST верного решения → 202", first.status === 202, `status ${first.status}`);
  const ac = await waitVerdict(first.body.submission_id, cookieA);
  check("вердикт AC, 6/6", ac.verdict === "AC" && ac.tests.filter((t) => t.status === "OK").length === 6,
    `${ac.verdict}, ${ac.tests.filter((t) => t.status === "OK").length}/6, ${ac.ms} мс`);
  check("первая AC даёт +20", (await ratingOf(userA.id)) === 20, `rating ${await ratingOf(userA.id)}`);
  const eventA = await prisma.ratingEvent.findFirst({ where: { userId: userA.id, taskId: 20 } });
  check("rating_event у user A", eventA?.delta === 20 && eventA.reason === "ac");

  const wrongCode = `<?php
function sumEven(array $nums): int {
    $sum = 0;
    foreach ($nums as $n) { $sum += $n; }
    return $sum;
}`;
  const second = await post(wrongCode, cookieA);
  const wa = await waitVerdict(second.body.submission_id, cookieA);
  check("«суммирует все» → WA, тест 1 diff 6 vs 10",
    wa.verdict === "WA" && wa.tests[0].status === "FAIL" && wa.tests[0].expected === 6 && wa.tests[0].got === 10,
    `${wa.verdict}, ${JSON.stringify(wa.tests[0])}`);
  check("рейтинг user A не изменился после WA", (await ratingOf(userA.id)) === 20);

  const repeated = await post(correct, cookieA);
  check("повтор того же hash → кэш", repeated.body.cached === true);
  const repeatVerdict = await waitVerdict(repeated.body.submission_id, cookieA);
  check("повтор: вердикт из кэша", repeatVerdict.verdict === "AC", repeatVerdict.verdict ?? "null");
  check("рейтинг user A не изменился после кэша", (await ratingOf(userA.id)) === 20);

  const ce = await waitVerdict((await post("<?php\nfunction sumEven(array $nums): int {\n    if (true) { return 1;\n}", cookieA)).body.submission_id, cookieA);
  check("CE через API", ce.verdict === "CE", ce.verdict ?? "null");
  const tle = await waitVerdict((await post("<?php\nfunction sumEven(array $nums): int {\n    while (true) {}\n}", cookieA)).body.submission_id, cookieA);
  check("TLE через API", tle.verdict === "TLE", tle.verdict ?? "null");

  const fromCache = await post(correct, cookieB);
  check("user B: тот же код → кэш", fromCache.body.cached === true, `status ${fromCache.status}`);
  const cachedAc = await waitVerdict(fromCache.body.submission_id, cookieB);
  check("user B: вердикт AC из кэша", cachedAc.verdict === "AC", cachedAc.verdict ?? "null");
  check("user B: первая AC даёт +20", (await ratingOf(userB.id)) === 20, `rating ${await ratingOf(userB.id)}`);
  const eventB = await prisma.ratingEvent.findFirst({ where: { userId: userB.id, taskId: 20 } });
  check("user B: rating_event записан", eventB?.delta === 20 && eventB.reason === "ac");

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nAPI smoke passed (11/11)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
