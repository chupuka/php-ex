import { randomBytes } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import IORedis from "ioredis";
import { requestResetSchema } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";
import { sendPasswordReset } from "@/lib/mail";
import { withDbDeadline } from "@/lib/db-guard";

const redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });

/** 5 запросов в час с IP (отдельный водяной знак, не общий allow/60s). */
async function rateLimited(ip: string): Promise<boolean> {
  const key = `rl:reset:${ip}`;
  try {
    const timeout = new Promise<null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 400);
      timer.unref?.();
    });
    const count = await Promise.race([redis.incr(key), timeout]);
    if (count === null) return false; // Redis завис/недоступен — не блокируем восстановление
    if (count === 1) await redis.expire(key, 3600).catch(() => {});
    return count > 5;
  } catch {
    return false; // Redis недоступен — не блокируем восстановление доступа
  }
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const parsed = requestResetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный email" } }, { status: 400 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (await rateLimited(ip)) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много запросов" } }, { status: 429 });
  }

  const user = await withDbDeadline(
    () => prisma.user.findUnique({ where: { email: parsed.data.email } }),
    () => null,
  );
  // Одинаковый ответ независимо от существования аккаунта (нет утечки email).
  const generic = NextResponse.json({ ok: true, message: "Если аккаунт существует, письмо отправлено" });
  if (!user || user.isGuest) return generic;

  const token = randomBytes(32).toString("base64url");
  await withDbDeadline(
    () => prisma.verificationToken.create({
      data: {
        identifier: user.email,
        token,
        type: "password_reset",
        expires: new Date(Date.now() + 3_600_000),
      },
    }),
    () => null,
  );
  await sendPasswordReset(user.email, token);
  return generic;
}
