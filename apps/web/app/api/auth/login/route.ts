import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, verifyPassword, sessionCookieMaxAge, GUEST_COOKIE } from "@/lib/auth-core";
import { loginSchema, toPublicUser } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";
import { migrateGuest } from "@/lib/guest-migration";

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректные данные" } }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || user.isGuest || !(await verifyPassword(user.passwordHash, parsed.data.password))) {
    return NextResponse.json(
      { error: { code: "INVALID_CREDENTIALS", message: "Неверный email или пароль" } },
      { status: 401 },
    );
  }

  let migration = { migrated: false, credited: 0, tasks: 0 };
  const guestToken = (await cookies()).get(GUEST_COOKIE)?.value;
  if (guestToken) {
    const guest = await prisma.user.findUnique({ where: { guestToken }, select: { id: true, isGuest: true } });
    if (guest?.isGuest) migration = await migrateGuest(guest.id, user.id);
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
