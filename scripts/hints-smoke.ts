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

async function reset(nick: string, token: string) {
  const email = `${nick}@php-ex.local`;
  const user = await prisma.user.upsert({ where: { email }, create: { nick, email }, update: { nick } });
  await prisma.session.upsert({
    where: { token },
    create: { token, userId: user.id, expiresAt: new Date(Date.UTC(2099, 0, 1)) },
    update: { userId: user.id },
  });
  await prisma.hintPurchase.deleteMany({ where: { userId: user.id } });
  await prisma.ratingEvent.deleteMany({ where: { userId: user.id, reason: "hint" } });
  await prisma.user.update({ where: { id: user.id }, data: { rating: 0 } });
  return user;
}

async function buy(taskId: number, level: number, cookie: string) {
  const response = await fetch(`${base}/api/tasks/${taskId}/hints/${level}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ confirm: true }),
  });
  return {
    status: response.status,
    body: (await response.json()) as { text?: string; delta?: number; rating?: number; already_purchased?: boolean },
  };
}

const ratingOf = async (id: number) => (await prisma.user.findUniqueOrThrow({ where: { id } })).rating;
const eventCount = (id: number) => prisma.ratingEvent.count({ where: { userId: id, reason: "hint" } });

async function main() {
  const user = await reset("hint-smoke", "dev-hint-smoke-token");
  const cookie = "php_ex_session=dev-hint-smoke-token";

  const first = await buy(20, 1, cookie);
  check("уровень 1: −5 и текст", first.body.delta === -5 && Boolean(first.body.text), `${first.body.delta}, rating ${first.body.rating}`);
  check("уровень 1: рейтинг ушёл в минус", first.body.rating === -5 && (await ratingOf(user.id)) === -5);
  check("событие reason=hint", (await eventCount(user.id)) === 1);

  const repeated = await buy(20, 1, cookie);
  check("повторное открытие бесплатно", repeated.body.delta === 0 && repeated.body.already_purchased === true);
  check("повторное списание не создано", (await eventCount(user.id)) === 1 && (await ratingOf(user.id)) === -5);

  const second = await buy(20, 2, cookie);
  check("уровень 2: −15", second.body.delta === -15 && (await ratingOf(user.id)) === -20, `rating ${second.body.rating}`);

  const weekly = await fetch(`${base}/api/rating?period=week`).then((response) => response.json() as Promise<{ rows: Array<{ nick: string; rating: number }> }>);
  const weekRow = weekly.rows.find((row) => row.nick === "hint-smoke");
  check("минусы видны в недельном рейтинге", (weekRow?.rating ?? 0) <= -20, `weekly ${weekRow?.rating}`);

  const doubleUser = await reset("hint-double", "dev-hint-double-token");
  const doubleCookie = "php_ex_session=dev-hint-double-token";
  const [a, b] = await Promise.all([buy(20, 1, doubleCookie), buy(20, 1, doubleCookie)]);
  const deltas = [a.body.delta, b.body.delta].filter((value) => value === -5);
  check("double-click: одно списание", deltas.length === 1 && (await eventCount(doubleUser.id)) === 1 && (await ratingOf(doubleUser.id)) === -5,
    `deltas ${JSON.stringify([a.body.delta, b.body.delta])}`);

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nHints smoke passed (8/8)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
