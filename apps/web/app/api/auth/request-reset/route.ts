import { randomBytes } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import IORedis from "ioredis";
import { requestResetSchema } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";
import { sendPasswordReset } from "@/lib/mail";

const redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });

/** 5 запросов в час с IP (отдельный водяной знак, не общий allow/60s). */
async function rateLimited(ip: string): Promise<boolean> {
  const key = `rl:reset:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 3600);
  return count > 5;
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

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  // Одинаковый ответ независимо от существования аккаунта (нет утечки email).
  const generic = NextResponse.json({ ok: true, message: "Если аккаунт существует, письмо отправлено" });
  if (!user || user.isGuest) return generic;

  const token = randomBytes(32).toString("base64url");
  await prisma.verificationToken.create({
    data: {
      identifier: user.email,
      token,
      type: "password_reset",
      expires: new Date(Date.now() + 3_600_000),
    },
  });
  await sendPasswordReset(user.email, token);
  return generic;
}
