import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const prisma = new PrismaClient();
const failures: string[] = [];
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function waitReady(url: string, attempts = 90) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch { /* стартует */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

/** Сначала прод-конфиг: next start требует production build, который dev-режим перезаписывает. */
async function checkProductionGate(port: number) {
  const prod = spawn("npm.cmd", ["run", "start", "-w", "@php-ex/web"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      ENABLE_DEV_LOGIN: "1",
      GITHUB_ID: "test-client-id",
      GITHUB_SECRET: "test-client-secret",
      GITHUB_API_URL: `http://127.0.0.1:${port + 1}`,
      DATABASE_URL: process.env.DATABASE_URL!,
      REDIS_URL: process.env.REDIS_URL!,
      NEXT_PUBLIC_APP_URL: `http://localhost:${port}`,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
    },
    shell: true,
    stdio: "ignore",
  });
  try {
    const base = `http://localhost:${port}`;
    const ready = await waitReady(`${base}/api/auth/github/enabled`);
    if (!ready) {
      check("dev-login отключён при NODE_ENV=production", false, "сервер не стартовал");
      check("прод-конфиг с GITHUB_API_URL → реальный github.com", false, "сервер не стартовал");
      return;
    }
    const dev = await fetch(`${base}/api/auth/dev-login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nick: "x" }),
    });
    check("dev-login отключён при NODE_ENV=production", dev.status === 404, `${dev.status}`);
    const start = await fetch(`${base}/api/auth/github`, { redirect: "manual" });
    const location = start.headers.get("location") ?? "";
    check("прод-конфиг с GITHUB_API_URL → реальный github.com",
      start.status === 307 && location.startsWith("https://github.com/login/oauth/authorize"), location.slice(0, 70));
  } finally {
    prod.kill("SIGTERM");
  }
}

async function main() {
  await checkProductionGate(3102);

  const port = 45999;
  const mock = createServer((request, response) => {
    if (request.url?.startsWith("/login/oauth/access_token")) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ access_token: "mock-token" }));
      return;
    }
    if (request.url === "/user") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ id: 99123456, login: "mock-gh-user", email: `mock-gh-${Date.now()}@php-ex.local` }));
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => mock.listen(port, "127.0.0.1", resolve));

  // Dev-сервер с ключами и mock API (только в dev GITHUB_API_URL учитывается).
  const base = "http://localhost:3101";
  const child = spawn("npm.cmd", ["run", "dev", "-w", "@php-ex/web"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: "3101",
      DATABASE_URL: process.env.DATABASE_URL!,
      REDIS_URL: process.env.REDIS_URL!,
      NEXT_PUBLIC_APP_URL: base,
      GITHUB_ID: "test-client-id",
      GITHUB_SECRET: "test-client-secret",
      GITHUB_API_URL: `http://127.0.0.1:${port}`,
      ENABLE_DEV_LOGIN: "0",
      NODE_ENV: "development",
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
    },
    shell: true,
    stdio: "ignore",
  });

  try {
    const ready = await waitReady(`${base}/api/auth/github/enabled`);
    check("с ключами GitHub endpoint доступен", ready);
    if (!ready) return;

    const enabled = await fetch(`${base}/api/auth/github/enabled`).then((r) => r.json() as Promise<{ enabled: boolean }>);
    check("кнопка GitHub включается", enabled.enabled === true);

    const start = await fetch(`${base}/api/auth/github`, { redirect: "manual" });
    const location = start.headers.get("location") ?? "";
    const state = (start.headers.getSetCookie?.() ?? []).find((c) => c.includes("php_ex_github_state"))?.split(";")[0]?.split("=")[1] ?? "";
    check("OAuth-старт редиректит и ставит state", start.status === 307 && location.includes("client_id=test-client-id") && state.length > 10, `${start.status} ${location.slice(0, 70)}`);

    const callback = await fetch(`${base}/api/auth/github/callback?code=mock-code&state=${encodeURIComponent(state)}`, {
      redirect: "manual",
      headers: { Cookie: `php_ex_github_state=${state}` },
    });
    check("OAuth callback создаёт сессию", callback.status === 307 && (callback.headers.getSetCookie?.() ?? []).some((c) => c.includes("php_ex_session")), `${callback.status}`);

    const sessionCookie = (callback.headers.getSetCookie?.() ?? []).find((c) => c.includes("php_ex_session"))?.split(";")[0] ?? "";
    const me = await fetch(`${base}/api/me`, { headers: { Cookie: sessionCookie } });
    const profile = await me.json() as { nick: string };
    check("GitHub-пользователь вошёл под никнеймом", me.status === 200 && profile.nick === "mock-gh-user", JSON.stringify(profile));
    check("email не утекает в /api/me", !JSON.stringify(profile).includes("@"));
  } finally {
    child.kill("SIGTERM");
    await new Promise<void>((resolve) => mock.close(() => resolve()));
  }

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nOAuth smoke passed (8/8)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
