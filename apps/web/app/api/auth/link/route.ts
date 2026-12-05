import { createHmac } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { constantTimeEqual, verifyPassword } from "@/lib/auth-core";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { withDbDeadline } from "@/lib/db-guard";

/**
 * Подтверждение привязки GitHub к текущему аккаунту. Приглашение выдаёт только
 * callback после реального OAuth-обмена — оно живёт в подписанной HttpOnly cookie
 * (формат и ключ совпадают с apps/web/app/api/auth/github/callback/route.ts).
 * Секреты и provider id в URL не попадают, токены провайдера не хранятся.
 */
const LINK_COOKIE = "php_ex_link_pending";
const LINK_TTL_SECONDS = 600;

const linkSchema = z.object({ password: z.string().min(1).max(128) });

function linkHmac(payload: string): string {
  return createHmac("sha256", `php-ex:link:${process.env.GITHUB_SECRET ?? ""}`).update(payload).digest("base64url");
}

/** Проверка подписи и срока приглашения; возвращает provider id/email или null. */
function verifyPendingLink(raw: string): { pid: string; email: string } | null {
  if (!process.env.GITHUB_SECRET) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  if (!constantTimeEqual(raw.slice(dot + 1), linkHmac(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      pid?: unknown;
      email?: unknown;
      exp?: unknown;
    };
    if (typeof data.pid !== "string" || !/^\d+$/.test(data.pid) || typeof data.email !== "string") return null;
    if (typeof data.exp !== "number" || data.exp * 1000 < Date.now()) return null;
    return { pid: data.pid, email: data.email };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });
  }

  // Привязка меняет способ входа — лимит на пользователя.
  if (!(await allow("link", String(user.id), 10))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много попыток" } }, { status: 429 });
  }

  const store = await cookies();
  const raw = store.get(LINK_COOKIE)?.value;
  const pending = raw ? verifyPendingLink(raw) : null;
  if (!pending) {
    return NextResponse.json(
      { error: { code: "LINK_EXPIRED", message: "Приглашение не найдено или истекло — войдите через GitHub заново" } },
      { status: 400 },
    );
  }

  // Re-auth: сессию можно угнать, пароль — нет. Привязка требует свежего пароля.
  const parsed = linkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректные данные" } }, { status: 400 });
  }
  if (!(await verifyPassword(user.passwordHash, parsed.data.password))) {
    return NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: "Неверный пароль" } }, { status: 401 });
  }

  // Приглашение выдано аккаунту с email из GitHub-профиля — другой аккаунт не подходит.
  if (pending.email.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json(
      { error: { code: "LINK_MISMATCH", message: "Приглашение выдано для другого аккаунта" } },
      { status: 409 },
    );
  }

  const linked = await withDbDeadline(
    () => prisma.user.findUnique({ where: { oauthGithubId: pending.pid }, select: { id: true } }),
    () => null,
  );
  if (linked && linked.id !== user.id) {
    return NextResponse.json(
      { error: { code: "LINK_CONFLICT", message: "GitHub-аккаунт уже привязан к другому профилю" } },
      { status: 409 },
    );
  }

  const linkedOk = await withDbDeadline(
    async () => {
      await prisma.user.update({ where: { id: user.id }, data: { oauthGithubId: pending.pid } });
      return true;
    },
    () => false, // гонка P2002 или недоступная БД
  );
  if (!linkedOk) {
    return NextResponse.json(
      { error: { code: "LINK_CONFLICT", message: "GitHub-аккаунт уже привязан к другому профилю" } },
      { status: 409 },
    );
  }

  const response = NextResponse.json({ linked: true });
  response.cookies.delete(LINK_COOKIE);
  return response;
}
