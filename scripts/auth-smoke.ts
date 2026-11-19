import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const mailpit = "http://127.0.0.1:18025";
const prisma = new PrismaClient();
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

function cookiesFrom(response: Response): string {
  return (response.headers.getSetCookie?.() ?? [])
    .map((value) => value.split(";")[0])
    .join("; ");
}

async function post(path: string, body: unknown, cookie?: string, ip?: string) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(ip ? { "x-forwarded-for": ip } : {}),
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  const text = await response.text();
  let json: Record<string, unknown> = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /*重定向*/ }
  return { response, json, cookie: cookiesFrom(response) };
}

async function main() {
  const stamp = Date.now().toString().slice(-8);
  const email = `auth-${stamp}@php-ex.local`;
  const nick = `auth_${stamp}`;
  const password = "StrongPass123!";

  // Чистые данные тестового аккаунта.
  await prisma.user.deleteMany({ where: { email } });

  // Регистрация.
  const reg = await post("/api/auth/register", { nick, email, password });
  check("регистрация 201", reg.response.status === 201, `${reg.response.status} ${JSON.stringify(reg.json).slice(0,140)}`);
  const registered = reg.json.user as { nick: string; rating: number } | undefined;
  check("публичный профиль без email", Boolean(registered?.nick) && !JSON.stringify(reg.json).includes(email), JSON.stringify(reg.json).slice(0,140));

  const stored = await prisma.user.findUnique({ where: { email } });
  check("argon2id хэш в БД, не plaintext", Boolean(stored?.passwordHash?.startsWith("$argon2id$")) && !stored?.passwordHash?.includes(password), stored?.passwordHash?.slice(0, 30) ?? "—");

  // ник/email уникальны.
  const dupe = await post("/api/auth/register", { nick, email: `other-${stamp}@php-ex.local`, password });
  check("дубликат ника → 409", dupe.response.status === 409, `${dupe.response.status}`);
  const badNick = await post("/api/auth/register", { nick: "ab", email: `x-${stamp}@php-ex.local`, password });
  check("ник короче 3 → 400", badNick.response.status === 400, `${badNick.response.status}`);

  // Вход / выход.
  const login = await post("/api/auth/login", { email, password });
  check("вход по email+паролю", login.response.status === 200 && Boolean(login.cookie.includes("php_ex_session")), `${login.response.status}`);
  const sessionCookie = login.cookie;
  const meBefore = await fetch(`${base}/api/me`, { headers: { Cookie: sessionCookie } });
  check("/api/me видит пользователя", meBefore.status === 200);
  const logout = await post("/api/auth/logout", {}, sessionCookie);
  check("выход", logout.response.status === 200);
  const meAfter = await fetch(`${base}/api/me`, { headers: { Cookie: sessionCookie } });
  check("сессия после выхода не работает", meAfter.status === 401);

  // Неверный пароль.
  const wrong = await post("/api/auth/login", { email, password: "WrongPass123!" });
  check("неверный пароль → 401", wrong.response.status === 401, `${wrong.response.status}`);

  // Восстановление пароля: письмо в mailpit.
  await fetch(`${mailpit}/api/v1/messages`, { method: "DELETE" }).catch(() => undefined);
  const smokeIp = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
  const resetReq = await post("/api/auth/request-reset", { email }, undefined, smokeIp);
  check("запрос сброса → общий ответ", resetReq.response.status === 200 && Boolean((resetReq.json.message as string)?.includes("письмо")));

  let messages: Array<{ ID: string; Subject: string; Snippet: string }> = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(`${mailpit}/api/v1/messages`).catch(() => null);
    if (response?.ok) {
      const body = await response.json() as { messages: Array<{ ID: string; Subject: string; Snippet: string }> };
      messages = body.messages ?? [];
      if (messages.length) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  check("письмо поймано mailpit", messages.length > 0, `${messages.length} писем`);
  const detail = await fetch(`${mailpit}/api/v1/message/${messages[0]?.ID}`)
    .then((r) => r.json() as Promise<{ Text: string }>)
    .catch(() => ({ Text: "" }));
  const match = detail.Text.match(/token=([A-Za-z0-9_-]+)/) ?? messages[0]?.Snippet?.match(/token=([A-Za-z0-9_-]+)/);
  const token = match?.[1] ?? "";
  check("ссылка содержит токен", token.length >= 40, `длина ${token.length}`);

  const savedToken = await prisma.verificationToken.findFirst({ where: { identifier: email } });
  check("TTL токена 1 час", Boolean(savedToken) && savedToken!.expires.getTime() > Date.now() && savedToken!.expires.getTime() - Date.now() <= 3_600_000, savedToken?.expires.toISOString() ?? "—");

  const newPassword = "NewStrongPass456!";
  const reset = await post("/api/auth/reset-password", { token, password: newPassword });
  check("сброс пароля", reset.response.status === 200, `${reset.response.status}`);
  const reused = await post("/api/auth/reset-password", { token, password: "AnotherPass789!" });
  check("токен одноразовый", reused.response.status === 400, `${reused.response.status}`);
  const loginNew = await post("/api/auth/login", { email, password: newPassword });
  check("вход с новым паролем", loginNew.response.status === 200);

  // Rate limit 5/час по IP.
  let rateLimited = false;
  for (let index = 0; index < 7; index++) {
    const result = await post("/api/auth/request-reset", { email: `nonexistent-${stamp}-${index}@php-ex.local` }, undefined, smokeIp);
    if (result.response.status === 429) rateLimited = true;
  }
  check("rate limit восстановления 5/час", rateLimited);

  // GitHub env-gated: без ключей кнопка скрыта и endpoint недоступен.
  const ghEnabled = await fetch(`${base}/api/auth/github/enabled`).then((r) => r.json() as Promise<{ enabled: boolean }>);
  check("GitHub скрыт без ключей", ghEnabled.enabled === false);
  const ghStart = await fetch(`${base}/api/auth/github`, { redirect: "manual" });
  check("OAuth-старт без ключей → 404", ghStart.status === 404, `${ghStart.status}`);

  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nAuth smoke passed (18/18)");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
