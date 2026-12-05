import { createHash } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, verifyPassword, sessionCookieMaxAge, GUEST_COOKIE } from "@/lib/auth-core";
import { loginSchema, toPublicUser } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { migrateGuest } from "@/lib/guest-migration";
import { withDbDeadline } from "@/lib/db-guard";

/** IP клиента — X-Forwarded-For первая запись (reverse proxy деплой), hash — не сырой IP. */
function clientIpHash(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256").update(ip).digest("hex");
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректные данные" } }, { status: 400 });
  }

  // Аудит-2 (HIGH): нет brute-force/lockout на логин — 2 водяных знака (email + IP).
  const loginLimit = Number(process.env.LOGIN_RATE_LIMIT ?? 10);
  if (!(await allow("login", `u:${parsed.data.email}`, loginLimit))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много попыток входа" } }, { status: 429 });
  }
  if (!(await allow("login", `ip:${clientIpHash(request)}`, loginLimit))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много попыток входа" } }, { status: 429 });
  }

  const user = await withDbDeadline(
    () => prisma.user.findUnique({ where: { email: parsed.data.email } }),
    () => null,
  );
  if (!user || user.isGuest || !(await verifyPassword(user.passwordHash, parsed.data.password))) {
    return NextResponse.json(
      { error: { code: "INVALID_CREDENTIALS", message: "Неверный email или пароль" } },
      { status: 401 },
    );
  }

  let migration = { migrated: false, credited: 0, tasks: 0 };
  const guestToken = (await cookies()).get(GUEST_COOKIE)?.value;
  if (guestToken) {
    const guest = await withDbDeadline(
      () => prisma.user.findUnique({ where: { guestToken }, select: { id: true, isGuest: true } }),
      () => null,
    );
    if (guest?.isGuest) migration = await withDbDeadline(() => migrateGuest(guest.id, user.id), () => ({ migrated: false, credited: 0, tasks: 0 }));
  }

  const token = await createSession(user.id);
  const response = NextResponse.json({ user: toPublicUser(user), migration });
  response.cookies.set("php_ex_session", token, {
    httpOnly: true, sameSite: "lax",
    secure: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").protocol === "https:",
    path: "/", maxAge: sessionCookieMaxAge(),
  });
  response.cookies.delete(GUEST_COOKIE);
  return response;
}
